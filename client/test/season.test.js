import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthsAway } from '../src/api.js';
test('seasonal events are ordered by what comes next', () => {
  assert.equal(monthsAway('December to February', 0), 0); assert.equal(monthsAway('March to April', 11), 3);
  assert.equal(monthsAway('May', 5), 11); assert.equal(monthsAway('All year', 6), 0);
});
