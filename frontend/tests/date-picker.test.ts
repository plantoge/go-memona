import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, formatISO, parseISO, parseTyped, weekStart } from '../src/lib/date-picker.ts';

test('typed dates become local ISO dates without accepting invalid days or rollover', () => {
  assert.equal(formatISO(parseTyped('29/2/2028')!), '2028-02-29');
  assert.equal(formatISO(parseTyped('1-12-2026')!), '2026-12-01');
  for (const value of ['29/02/2026', '31/04/2026', '01/00/2026', '1a2b2026', '1/2-2026', '01/01/0026']) {
    assert.equal(parseTyped(value), null);
  }
});

test('month and year navigation clamp the day of month', () => {
  assert.equal(formatISO(addMonths(parseISO('2028-01-31')!, 1)), '2028-02-29');
  assert.equal(formatISO(addMonths(parseISO('2028-02-29')!, 12)), '2029-02-28');
  assert.equal(formatISO(addMonths(parseISO('2026-01-01')!, -1)), '2025-12-01');
  assert(weekStart('id') >= 0 && weekStart('id') < 7);
});
