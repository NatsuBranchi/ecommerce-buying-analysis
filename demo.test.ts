import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyse } from './engine.ts';
import { CATALOG, REPORTS } from './data.ts';
// @ts-ignore: plain JavaScript copies used by the page
import * as page from './demo/engine.js';
// @ts-ignore
import * as pageData from './demo/data.js';

test('the web page and the tested code give the same answer', () => {
  assert.deepEqual(page.analyse(pageData.REPORTS, pageData.CATALOG), analyse(REPORTS, CATALOG));
});
