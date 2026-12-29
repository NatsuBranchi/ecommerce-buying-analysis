# E-commerce Buying Analysis

Which product should the Buying team check first? Customer reports say "late parcel", "leaking lid", "cracked glass". Counting them puts the noisiest product on top. This program also weighs how urgent each problem is, so two cracked carafes come before nine late parcels.

![Seven products ranked by number of reports and by urgency](media/two-orders.jpg)

**[Try it in your browser](https://natsubranchi.github.io/ecommerce-buying-analysis/demo/)**. Add a report and watch the order change.

## Why it is useful

A product manager gets a clear order of checks, and each problem reaches the team that can solve it: quality, buying, logistics or the warehouse.

**Rules first, count second.** Every report falls into one of four levels: someone could get hurt, the product fails, the page promised something else, it was the parcel. A late delivery never makes a product more urgent.

## Run it

Node 22.18 or later runs the TypeScript directly. Nothing to install.

```sh
node --test
```

Expected: 13 tests, 13 pass. The last one checks that the web page and the tested code give the same answer.

## Files

| File | What it is |
|---|---|
| `engine.ts` | The rules (R1–R9) and the functions that count, rank and explain |
| `data.ts` | An invented homeware shop: products, reasons and 34 reports, one incomplete on purpose |
| `engine.test.ts` | 12 tests that hold the rules in place |
| `demo/` | The page you can try, in English and Italian |

## What it leaves to a person

- **A report is a clue, not proof.** The program says what to check and why; someone who knows the product decides.
- **No rates.** Units sold are not in the data, so it gives counts and never a defect rate.
- **Reasons arrive already filled in.** It does not read free text.

All products, orders and reports are invented. I set the rules, worked out the method with ChatGPT and built it with Claude Code.

Code: [MIT](LICENSE). Pictures, texts and fonts have different terms: see [ASSETS.md](ASSETS.md).
