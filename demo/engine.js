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
};
export const TIERS = [
    { tier: 1, name: 'Quality first', team: 'Quality', rule: 'R3', scopes: ['integrity'] },
    { tier: 2, name: 'Product quality', team: 'Buying + Quality', rule: 'R4', scopes: ['quality'] },
    { tier: 3, name: 'Expectations', team: 'Buying', rule: 'R5', scopes: ['experience'] },
    { tier: 4, name: 'Routed out', team: 'Logistics / Warehouse', rule: 'R6', scopes: ['delivery', 'fulfilment'] },
];
const ACTION = {
    integrity: ['Quality', 'check a sample, the material and the batch'],
    quality: ['Buying + Quality', 'compare specs and instructions with the reports'],
    experience: ['Buying', 'compare the description with what customers expected'],
    delivery: ['Logistics', 'check carrier, route and dispatch dates'],
    fulfilment: ['Warehouse', 'compare ordered and packed item, barcode and pick'],
};
const realDate = (d) => { const t = Date.parse(d); return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };
export function validate(records, cat) {
    const skus = new Set(cat.products.map(p => p.sku)), codes = new Set(cat.reasons.map(r => r.code)), seen = new Set();
    const valid = [], rejected = [];
    for (const r of records) {
        const missing = ['id', 'order', 'sku', 'date', 'reason'].filter(k => !String(r[k] ?? '').trim());
        const problem = missing.length ? `missing ${missing.join(', ')}`
            : seen.has(r.id) ? `duplicate report ID ${r.id}`
                : !skus.has(r.sku) ? `unknown SKU ${r.sku}: check the catalog`
                    : !codes.has(r.reason) ? `unknown reason ${r.reason}`
                        : !realDate(r.date) ? `invalid date ${r.date}` : '';
        if (r.id)
            seen.add(r.id);
        if (problem)
            rejected.push({ record: r, problem });
        else
            valid.push(r);
    }
    return { valid, rejected };
}
const SCOPES = ['integrity', 'quality', 'experience', 'delivery', 'fulfilment', 'question'];
export function aggregate(valid, cat) {
    const reason = new Map(cat.reasons.map(r => [r.code, r]));
    return cat.products.map(p => {
        const mine = valid.filter(r => r.sku === p.sku);
        const of = (s) => { const rs = mine.filter(r => s.includes(reason.get(r.reason).scope)); return { reports: rs.length, orders: new Set(rs.map(r => r.order)).size }; };
        const scope = Object.fromEntries(SCOPES.map(s => [s, of([s])]));
        const all = of(SCOPES.filter(s => s !== 'question'));
        const t = TIERS.find(t => t.scopes.some(s => scope[s].reports > 0)) ?? TIERS[3];
        const reasons = cat.reasons.map(r => { const rs = mine.filter(x => x.reason === r.code); return { code: r.code, label: r.label, scope: r.scope, reports: rs.length, orders: new Set(rs.map(x => x.order)).size }; })
            .filter(r => r.reports > 0).sort((a, b) => b.orders - a.orders || b.reports - a.reports || a.code.localeCompare(b.code));
        return { sku: p.sku, name: p.name, ...all, scope, reasons, tier: t.tier, tierOrders: of([...t.scopes]).orders };
    });
}
export const mostReported = (rows) => rows.filter(r => r.reports > 0)
    .sort((a, b) => b.orders - a.orders || b.reports - a.reports || a.sku.localeCompare(b.sku));
export const reviewFirst = (rows) => rows.filter(r => r.reports > 0)
    .sort((a, b) => a.tier - b.tier || b.tierOrders - a.tierOrders || b.orders - a.orders || b.reports - a.reports || a.sku.localeCompare(b.sku));
export function analyse(records, cat) {
    const { valid, rejected } = validate(records, cat), rows = aggregate(valid, cat);
    return { rows, rejected, questions: rows.reduce((n, r) => n + r.scope.question.reports, 0), volume: mostReported(rows), review: reviewFirst(rows) };
}
const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
export function explain(row) {
    const labels = (s) => row.reasons.filter(r => r.scope === s).map(r => `${r.label.toLowerCase()} ${r.reports}`).join(', ');
    const lines = [];
    for (const s of ['integrity', 'quality', 'experience', 'delivery', 'fulfilment']) {
        const c = row.scope[s];
        if (!c.reports)
            continue;
        const [team, action] = ACTION[s], what = `${n(c.reports, 'report')} across ${n(c.orders, 'order')} (${labels(s)})`;
        const rule = s === 'integrity' ? 'R3' : s === 'quality' ? 'R4' : s === 'experience' ? 'R5' : 'R6';
        const tail = s === 'integrity' ? ' Signals to verify, not confirmed defects; they go ahead of volume.'
            : s === 'experience' ? ' No fault described, so no defect is implied.'
                : s === 'delivery' || s === 'fulfilment' ? ' Not a product fault: this does not raise the Quality priority.' : '';
        lines.push({ rule, team, text: `${what}. ${team}: ${action}.${tail}` });
    }
    return lines;
}
const rank = (list, sku) => list.findIndex(r => r.sku === sku) + 1;
export function compare(before, after, sku) {
    const a = before.rows.find(r => r.sku === sku), b = after.rows.find(r => r.sku === sku);
    const tn = (t) => TIERS[t - 1].name, rv = [rank(before.review, sku), rank(after.review, sku)];
    let rule, because;
    if (b.tier < a.tier) {
        rule = TIERS[b.tier - 1].rule;
        because = `Moves from ${tn(a.tier)} to ${tn(b.tier)}: ${RULES[rule].text.split('. ')[0].replace(/^An? /, 'an ')}.`;
    }
    else if (b.tier === a.tier) {
        rule = TIERS[a.tier - 1].rule;
        because = a.tier === 4 ? `The count rises but the tier stays ${tn(a.tier)}: delivery and fulfilment reports never raise the Quality priority.`
            : `Already in ${tn(a.tier)}: the count rises inside the same tier.`;
    }
    else {
        rule = TIERS[b.tier - 1].rule;
        because = `Moves down to ${tn(b.tier)}.`;
    }
    return { sku, name: b.name, reports: [a.reports, b.reports], orders: [a.orders, b.orders], volumeRank: [rank(before.volume, sku), rank(after.volume, sku)], reviewRank: rv, tier: [a.tier, b.tier], rule, because };
}
