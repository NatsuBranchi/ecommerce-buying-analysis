// node --test engine.test.ts   (Node 22.18+ or 24: runs the TypeScript directly, nothing to install)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyse, compare, explain, validate, type Report } from './engine.ts';
import { CATALOG, REPORTS, SCENARIOS, SMALL, SMALL_EXPECTED } from './data.ts';

const rec = (id: string, order: string, sku: string, reason: string, date = '2026-03-10'): Partial<Report> => ({ id, order, sku, reason, date });
const order = (list: { sku: string }[]) => list.map(r => r.sku);

test('small case gives the documented result', () => {
  const a = analyse(SMALL, CATALOG);
  assert.deepEqual(a.volume.map(r => [r.sku, r.reports, r.orders]), SMALL_EXPECTED.volume);
  assert.deepEqual(order(a.review), SMALL_EXPECTED.review);
  assert.deepEqual(a.rejected.map(x => [x.record.id, x.problem]), SMALL_EXPECTED.rejected);
});

test('high volume with only delivery delays is most reported but routed to Logistics', () => {
  const a = analyse([...[1, 2, 3, 4, 5, 6].map(i => rec(`D${i}`, `O${i}`, 'HN-ORG-114', 'late')), rec('C1', 'O9', 'HN-CAR-207', 'glass-crack')], CATALOG);
  assert.equal(a.volume[0].sku, 'HN-ORG-114');
  assert.deepEqual(order(a.review), ['HN-CAR-207', 'HN-ORG-114']);
  const org = a.rows.find(r => r.sku === 'HN-ORG-114')!;
  assert.equal(org.tier, 4);
  assert.deepEqual(explain(org).map(l => [l.rule, l.team]), [['R6', 'Logistics']]);
});

test('low volume with one integrity signal goes to Quality first, as a signal to verify', () => {
  const a = analyse([rec('Q1', 'O1', 'HN-JAR-031', 'seal-loose'), rec('Q2', 'O2', 'HN-JAR-031', 'seal-loose'), rec('Q3', 'O3', 'HN-JAR-031', 'seal-loose'), rec('I1', 'O4', 'HN-CAR-207', 'glass-crack')], CATALOG);
  assert.deepEqual(order(a.review), ['HN-CAR-207', 'HN-JAR-031']);
  const line = explain(a.rows.find(r => r.sku === 'HN-CAR-207')!)[0];
  assert.equal(line.rule, 'R3'); assert.equal(line.team, 'Quality');
  assert.match(line.text, /not confirmed defects/);
});

test('malformed records are set aside with the reason, the rest still counts', () => {
  const { valid, rejected } = validate([
    rec('A', 'O1', 'HN-JAR-031', 'seal-loose'), rec('B', '', 'HN-JAR-031', 'seal-loose'), rec('C', 'O3', 'HN-XXX-000', 'seal-loose'),
    rec('D', 'O4', 'HN-JAR-031', 'broken-promise'), rec('E', 'O5', 'HN-JAR-031', 'seal-loose', '2026-13-01'), rec('A', 'O6', 'HN-JAR-031', 'seal-loose'),
  ], CATALOG);
  assert.deepEqual(valid.map(r => r.id), ['A']);
  assert.deepEqual(rejected.map(x => x.problem), ['missing order', 'unknown SKU HN-XXX-000: check the catalog', 'unknown reason broken-promise', 'invalid date 2026-13-01', 'duplicate report ID A']);
});

test('two reports on one order: two reports, one order; volume ranks by orders', () => {
  const a = analyse([rec('1', 'O1', 'HN-BOT-058', 'cap-leak'), rec('2', 'O1', 'HN-BOT-058', 'cap-leak'), rec('3', 'O2', 'HN-DSP-075', 'pump-stops'), rec('4', 'O3', 'HN-DSP-075', 'pump-stops')], CATALOG);
  const bot = a.rows.find(r => r.sku === 'HN-BOT-058')!;
  assert.deepEqual([bot.reports, bot.orders], [2, 1]);
  assert.deepEqual(order(a.volume), ['HN-DSP-075', 'HN-BOT-058']);
});

test('questions are not counted as complaints', () => {
  const a = analyse(REPORTS, CATALOG);
  assert.equal(a.questions, 3);
  assert.ok(!a.volume.some(r => r.sku === 'HN-BOX-140'));
  assert.deepEqual([a.rows[0].reports, a.rows[0].orders], [9, 7]);
});

test('counts only: no rate is computed or written', () => {
  const a = analyse(REPORTS, CATALOG);
  for (const r of a.rows) { assert.ok(!Object.keys(r).some(k => /rate|pct|percent/i.test(k))); for (const l of explain(r)) assert.doesNotMatch(l.text, /%|rate|defective/i); }
});

test('example: the two views disagree on purpose', () => {
  const a = analyse(REPORTS, CATALOG);
  assert.deepEqual(order(a.volume), ['HN-ORG-114', 'HN-JAR-031', 'HN-BOT-058', 'HN-DSP-075', 'HN-RSR-090', 'HN-CAR-207', 'HN-TWL-012']);
  assert.deepEqual(order(a.review), ['HN-CAR-207', 'HN-JAR-031', 'HN-BOT-058', 'HN-DSP-075', 'HN-RSR-090', 'HN-TWL-012', 'HN-ORG-114']);
  assert.deepEqual(a.rejected.map(x => x.problem), ['missing order']);
});

test('edit 1: one more delivery delay raises the count, not the priority', () => {
  const before = analyse(REPORTS, CATALOG), after = analyse([...REPORTS, SCENARIOS.delay.record], CATALOG);
  const c = compare(before, after, SCENARIOS.delay.sku);
  assert.deepEqual([c.reports, c.orders, c.reviewRank, c.tier], [[9, 10], [7, 8], [7, 7], [4, 4]]);
  assert.equal(c.rule, 'R6'); assert.match(c.because, /never raise the Quality priority/);
});

test('edit 2: one integrity report moves another product up, and says why', () => {
  const before = analyse(REPORTS, CATALOG), after = analyse([...REPORTS, SCENARIOS.integrity.record], CATALOG);
  const c = compare(before, after, SCENARIOS.integrity.sku);
  assert.deepEqual([c.reports, c.volumeRank, c.reviewRank, c.tier], [[3, 4], [4, 4], [4, 2], [2, 1]]);
  assert.equal(c.rule, 'R3'); assert.match(c.because, /Product quality to Quality first/);
});

test('input order does not change the result', () => {
  const a = analyse(REPORTS, CATALOG), b = analyse([...REPORTS].reverse(), CATALOG);
  assert.deepEqual([order(a.volume), order(a.review)], [order(b.volume), order(b.review)]);
});

test('a date that does not exist is set aside, a leap day is kept', () => {
  const day = (date: string) => validate([{ id: 'R-1', order: 'O-1', sku: 'HN-CAR-207', date, reason: 'glass-crack' }], CATALOG).rejected.map(x => x.problem);
  assert.deepEqual(day('2026-04-31'), ['invalid date 2026-04-31']);
  assert.deepEqual(day('2026-02-29'), ['invalid date 2026-02-29']);
  assert.deepEqual(day('2028-02-29'), []);
});
