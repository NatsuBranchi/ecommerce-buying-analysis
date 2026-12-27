// Buying analysis engine. Pure functions: no I/O, no UI, no AI. The case page and the tests call these same exports.
// Every explanation the page shows is built here from the rule that fired and the counts behind it.

export type Scope = 'integrity' | 'quality' | 'experience' | 'delivery' | 'fulfilment' | 'question';
export type Report = { id: string; order: string; sku: string; date: string; reason: string };
export type Product = { sku: string; name: string };
export type Reason = { code: string; label: string; scope: Scope };
export type Catalog = { products: Product[]; reasons: Reason[] };

// R1–R9: every decision the ranking makes, in words.
export const RULES = {
  R1: { text: 'Each record needs a unique ID, an order, a known SKU, a known reason and a real date. A bad record is set aside and listed, and the rest is still ranked.' },
  R2: { text: 'Reports (tickets) and distinct orders are counted separately and ranked by distinct orders, then reports, then SKU, so a customer who writes twice about one order counts once.' },
  R3: { text: 'An integrity signal (crack, chip, broken part) goes to Quality first, whatever the count. It is a signal to verify, not a confirmed defect.' },
  R4: { text: 'Product-quality reports go to Buying and Quality, ranked by distinct orders.' },
  R5: { text: '“Not as expected” with no fault described goes to Buying as an expectations check. It does not show a defect.' },
  R6: { text: 'Delivery reports go to Logistics and fulfilment errors to the Warehouse. They never raise a product’s Quality priority.' },
  R7: { text: 'A question with no problem reported is not a complaint and is not counted.' },
  R8: { text: 'There are no units sold in the data, so the output is counts. No defect or complaint rate.' },
  R9: { text: 'Two views of the same data. All support reports also counts delivery and fulfilment reports. What to review first is one list ordered by tier (R3, R4, R5, R6), then by distinct orders on the signal that set the tier.' },
} as const;
export type RuleId = keyof typeof RULES;

export const TIERS = [
  { tier: 1, name: 'Quality first', team: 'Quality', rule: 'R3', scopes: ['integrity'] },
  { tier: 2, name: 'Product quality', team: 'Buying + Quality', rule: 'R4', scopes: ['quality'] },
  { tier: 3, name: 'Expectations', team: 'Buying', rule: 'R5', scopes: ['experience'] },
  { tier: 4, name: 'Routed out', team: 'Logistics / Warehouse', rule: 'R6', scopes: ['delivery', 'fulfilment'] },
] as const;
export type Tier = 1 | 2 | 3 | 4;
const ACTION: Record<Exclude<Scope, 'question'>, [string, string]> = {
  integrity: ['Quality', 'check a sample, the material and the batch'],
  quality: ['Buying + Quality', 'compare specs and instructions with the reports'],
  experience: ['Buying', 'compare the description with what customers expected'],
  delivery: ['Logistics', 'check carrier, route and dispatch dates'],
  fulfilment: ['Warehouse', 'compare ordered and packed item, barcode and pick'],
};

// Date.parse rolls 2026-04-31 over to 1 May, so the parsed day must match the text.
const realDate = (d: string) => { const t = Date.parse(d); return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };

export type Rejected = { record: Partial<Report>; problem: string };
export function validate(records: Partial<Report>[], cat: Catalog): { valid: Report[]; rejected: Rejected[] } {
  const skus = new Set(cat.products.map(p => p.sku)), codes = new Set(cat.reasons.map(r => r.code)), seen = new Set<string>();
  const valid: Report[] = [], rejected: Rejected[] = [];
  for (const r of records) {
    const missing = (['id', 'order', 'sku', 'date', 'reason'] as const).filter(k => !String(r[k] ?? '').trim());
    const problem = missing.length ? `missing ${missing.join(', ')}`
      : seen.has(r.id!) ? `duplicate report ID ${r.id}`
      : !skus.has(r.sku!) ? `unknown SKU ${r.sku}: check the catalog`
      : !codes.has(r.reason!) ? `unknown reason ${r.reason}`
      : !realDate(r.date!) ? `invalid date ${r.date}` : '';
    if (r.id) seen.add(r.id);
    if (problem) rejected.push({ record: r, problem }); else valid.push(r as Report);
  }
  return { valid, rejected };
}

export type ReasonCount = { code: string; label: string; scope: Scope; reports: number; orders: number };
export type Row = {
  sku: string; name: string;
  reports: number; orders: number;                 // complaints only: questions excluded (R7)
  scope: Record<Scope, { reports: number; orders: number }>;
  reasons: ReasonCount[];
  tier: Tier; tierOrders: number;                  // distinct orders on the signal that set the tier (R9)
};
const SCOPES: Scope[] = ['integrity', 'quality', 'experience', 'delivery', 'fulfilment', 'question'];

export function aggregate(valid: Report[], cat: Catalog): Row[] {
  const reason = new Map(cat.reasons.map(r => [r.code, r]));
  return cat.products.map(p => {
    const mine = valid.filter(r => r.sku === p.sku);
    const of = (s: Scope[]) => { const rs = mine.filter(r => s.includes(reason.get(r.reason)!.scope)); return { reports: rs.length, orders: new Set(rs.map(r => r.order)).size }; };
    const scope = Object.fromEntries(SCOPES.map(s => [s, of([s])])) as Row['scope'];
    const all = of(SCOPES.filter(s => s !== 'question'));
    const t = TIERS.find(t => t.scopes.some(s => scope[s].reports > 0)) ?? TIERS[3];
    const reasons = cat.reasons.map(r => { const rs = mine.filter(x => x.reason === r.code); return { code: r.code, label: r.label, scope: r.scope, reports: rs.length, orders: new Set(rs.map(x => x.order)).size }; })
      .filter(r => r.reports > 0).sort((a, b) => b.orders - a.orders || b.reports - a.reports || a.code.localeCompare(b.code));
    return { sku: p.sku, name: p.name, ...all, scope, reasons, tier: t.tier as Tier, tierOrders: of([...t.scopes]).orders };
  });
}

// R2: volume. Products with no complaint are left out.
export const mostReported = (rows: Row[]) => rows.filter(r => r.reports > 0)
  .sort((a, b) => b.orders - a.orders || b.reports - a.reports || a.sku.localeCompare(b.sku));
// R9: tier, then distinct orders on the tier's signal, then the R2 order.
export const reviewFirst = (rows: Row[]) => rows.filter(r => r.reports > 0)
  .sort((a, b) => a.tier - b.tier || b.tierOrders - a.tierOrders || b.orders - a.orders || b.reports - a.reports || a.sku.localeCompare(b.sku));

export type Analysis = { rows: Row[]; rejected: Rejected[]; questions: number; volume: Row[]; review: Row[] };
export function analyse(records: Partial<Report>[], cat: Catalog): Analysis {
  const { valid, rejected } = validate(records, cat), rows = aggregate(valid, cat);
  return { rows, rejected, questions: rows.reduce((n, r) => n + r.scope.question.reports, 0), volume: mostReported(rows), review: reviewFirst(rows) };
}

const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
export type Line = { rule: RuleId; team: string; text: string };
// Who checks what, and why: one line per scope present, in tier order. Built from the rule and the counts only.
export function explain(row: Row): Line[] {
  const labels = (s: Scope) => row.reasons.filter(r => r.scope === s).map(r => `${r.label.toLowerCase()} ${r.reports}`).join(', ');
  const lines: Line[] = [];
  for (const s of ['integrity', 'quality', 'experience', 'delivery', 'fulfilment'] as const) {
    const c = row.scope[s]; if (!c.reports) continue;
    const [team, action] = ACTION[s], what = `${n(c.reports, 'report')} across ${n(c.orders, 'order')} (${labels(s)})`;
    const rule: RuleId = s === 'integrity' ? 'R3' : s === 'quality' ? 'R4' : s === 'experience' ? 'R5' : 'R6';
    const tail = s === 'integrity' ? ' Signals to verify, not confirmed defects; they go ahead of volume.'
      : s === 'experience' ? ' No fault described, so no defect is implied.'
      : s === 'delivery' || s === 'fulfilment' ? ' Not a product fault: this does not raise the Quality priority.' : '';
    lines.push({ rule, team, text: `${what}. ${team}: ${action}.${tail}` });
  }
  return lines;
}

const rank = (list: Row[], sku: string) => list.findIndex(r => r.sku === sku) + 1;
export type Change = { sku: string; name: string; reports: [number, number]; orders: [number, number]; volumeRank: [number, number]; reviewRank: [number, number]; tier: [Tier, Tier]; rule: RuleId; because: string };
// What one edit changed for one product, and the rule that decides whether its priority moves.
export function compare(before: Analysis, after: Analysis, sku: string): Change {
  const a = before.rows.find(r => r.sku === sku)!, b = after.rows.find(r => r.sku === sku)!;
  const tn = (t: Tier) => TIERS[t - 1].name, rv: [number, number] = [rank(before.review, sku), rank(after.review, sku)];
  let rule: RuleId, because: string;
  if (b.tier < a.tier) {
    rule = TIERS[b.tier - 1].rule; because = `Moves from ${tn(a.tier)} to ${tn(b.tier)}: ${RULES[rule].text.split('. ')[0].replace(/^An? /, 'an ')}.`;
  } else if (b.tier === a.tier) {
    rule = TIERS[a.tier - 1].rule;
    because = a.tier === 4 ? `The count rises but the tier stays ${tn(a.tier)}: delivery and fulfilment reports never raise the Quality priority.`
      : `Already in ${tn(a.tier)}: the count rises inside the same tier.`;
  } else { rule = TIERS[b.tier - 1].rule; because = `Moves down to ${tn(b.tier)}.`; }
  return { sku, name: b.name, reports: [a.reports, b.reports], orders: [a.orders, b.orders], volumeRank: [rank(before.volume, sku), rank(after.volume, sku)], reviewRank: rv, tier: [a.tier, b.tier], rule, because };
}
