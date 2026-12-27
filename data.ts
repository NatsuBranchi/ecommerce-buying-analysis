// Synthetic data: an invented homeware shop. Every product, SKU, order, date and report here is made up for this demo.
import type { Catalog, Report } from './engine.ts';

export const CATALOG: Catalog = {
  products: [
    { sku: 'HN-ORG-114', name: 'Stackable drawer organiser' },
    { sku: 'HN-CAR-207', name: 'Glass water carafe 1.2 L' },
    { sku: 'HN-JAR-031', name: 'Glass pantry jar set, 3 pcs' },
    { sku: 'HN-BOT-058', name: 'Insulated bottle 750 ml' },
    { sku: 'HN-DSP-075', name: 'Ceramic soap dispenser' },
    { sku: 'HN-RSR-090', name: 'Bamboo shelf riser' },
    { sku: 'HN-TWL-012', name: 'Linen tea towels, set of 2' },
    { sku: 'HN-BOX-140', name: 'Lunch box with dividers' },
  ],
  reasons: [
    { code: 'glass-crack', label: 'Hairline crack in the glass', scope: 'integrity' },
    { code: 'rim-chip', label: 'Chip on the rim', scope: 'integrity' },
    { code: 'seal-loose', label: 'Lid seal does not hold', scope: 'quality' },
    { code: 'pump-stops', label: 'Pump stops dispensing', scope: 'quality' },
    { code: 'heat-short', label: 'Keeps drinks hot for less than stated', scope: 'quality' },
    { code: 'cap-leak', label: 'Leaks at the cap', scope: 'quality' },
    { code: 'not-expected', label: 'Not as expected, no fault described', scope: 'experience' },
    { code: 'late', label: 'Delivered later than promised', scope: 'delivery' },
    { code: 'tracking', label: 'Tracking not updating', scope: 'delivery' },
    { code: 'wrong-variant', label: 'Wrong size or colour sent', scope: 'fulfilment' },
    { code: 'question', label: 'Question about use, no problem reported', scope: 'question' },
  ],
};

const r = (id: number, order: number, sku: string, date: string, reason: string): Report => ({ id: `R-${id}`, order: `O-${order}`, sku: `HN-${sku}`, date: `2026-03-${date}`, reason });

// Two weeks of reports. O-5003 and O-5011 wrote twice about the same late parcel: 9 organiser reports, 7 orders.
export const REPORTS: Partial<Report>[] = [
  r(1001, 5001, 'ORG-114', '02', 'late'), r(1002, 5003, 'ORG-114', '02', 'late'), r(1003, 5003, 'ORG-114', '04', 'late'),
  r(1004, 5007, 'ORG-114', '05', 'late'), r(1005, 5011, 'ORG-114', '06', 'late'), r(1006, 5011, 'ORG-114', '09', 'late'),
  r(1007, 5014, 'ORG-114', '10', 'late'), r(1008, 5018, 'ORG-114', '11', 'tracking'), r(1009, 5022, 'ORG-114', '13', 'tracking'),
  r(1010, 5024, 'ORG-114', '07', 'question'),
  r(1011, 5002, 'CAR-207', '03', 'glass-crack'), r(1012, 5019, 'CAR-207', '12', 'glass-crack'),
  r(1013, 5004, 'JAR-031', '02', 'seal-loose'), r(1014, 5008, 'JAR-031', '05', 'seal-loose'), r(1015, 5012, 'JAR-031', '07', 'seal-loose'),
  r(1016, 5016, 'JAR-031', '09', 'seal-loose'), r(1017, 5021, 'JAR-031', '12', 'seal-loose'), r(1018, 5025, 'JAR-031', '14', 'not-expected'),
  r(1019, 5005, 'BOT-058', '03', 'heat-short'), r(1020, 5013, 'BOT-058', '08', 'heat-short'), r(1021, 5020, 'BOT-058', '12', 'heat-short'),
  r(1022, 5009, 'BOT-058', '06', 'cap-leak'), r(1023, 5023, 'BOT-058', '13', 'cap-leak'),
  r(1024, 5006, 'DSP-075', '04', 'pump-stops'), r(1025, 5015, 'DSP-075', '09', 'pump-stops'), r(1026, 5026, 'DSP-075', '14', 'pump-stops'),
  r(1027, 5010, 'RSR-090', '06', 'not-expected'), r(1028, 5017, 'RSR-090', '10', 'not-expected'), r(1029, 5027, 'RSR-090', '15', 'wrong-variant'),
  r(1030, 5028, 'TWL-012', '08', 'not-expected'), r(1031, 5029, 'TWL-012', '11', 'not-expected'),
  r(1032, 5030, 'BOX-140', '05', 'question'), r(1033, 5031, 'BOX-140', '13', 'question'),
  { id: 'R-1034', order: '', sku: 'HN-BOT-058', date: '2026-03-15', reason: 'cap-leak' },   // malformed: no order number (R1)
];

// The two edits the page offers. Each adds one invented report.
export const SCENARIOS = {
  delay: { label: 'Add a delivery delay', sku: 'HN-ORG-114', record: r(1035, 5032, 'ORG-114', '15', 'late') },
  integrity: { label: 'Add an integrity report', sku: 'HN-DSP-075', record: r(1036, 5033, 'DSP-075', '15', 'rim-chip') },
} as const;

// The small case on the page and in the tests: six records, one of them malformed, with the result they must give.
export const SMALL: Partial<Report>[] = [
  r(2001, 6001, 'ORG-114', '02', 'late'), r(2002, 6001, 'ORG-114', '03', 'late'), r(2003, 6002, 'ORG-114', '05', 'late'),
  r(2004, 6003, 'ORG-114', '06', 'late'), r(2005, 6004, 'CAR-207', '06', 'glass-crack'),
  { id: 'R-2006', order: 'O-6005', sku: 'HN-CAR-207', date: '2026-03-32', reason: 'glass-crack' },
];
export const SMALL_EXPECTED = {
  volume: [['HN-ORG-114', 4, 3], ['HN-CAR-207', 1, 1]],          // [sku, reports, distinct orders]
  review: ['HN-CAR-207', 'HN-ORG-114'],
  rejected: [['R-2006', 'invalid date 2026-03-32']],
};
