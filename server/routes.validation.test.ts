import { test } from "node:test";
import assert from "node:assert/strict";

import {
  insertCashAccountSchema,
  insertDebtSchema,
  insertMonthlyEntrySchema,
} from "../shared/schema";

// The PUT routes parse bodies with these schemas in partial mode so clients can
// send partial updates while unknown/id fields cannot be injected.

test("partial update schemas strip unknown and id keys", () => {
  const parsed = insertMonthlyEntrySchema.partial().parse({
    id: 999,
    amount: 10,
    year: 2026,
    month: 1,
    unexpected: "x",
  });

  assert.equal("id" in parsed, false);
  assert.equal("unexpected" in parsed, false);
  assert.equal(parsed.amount, 10);
});

test("partial update schemas reject invalid values", () => {
  assert.throws(() => insertDebtSchema.partial().parse({ balance: "not-a-number" }));
  assert.throws(() => insertCashAccountSchema.partial().parse({ balance: Number.NaN }));
});

test("partial update schemas accept valid partial and full objects", () => {
  const partial = insertDebtSchema.partial().parse({ balance: 100, isPaidOff: true });
  assert.equal(partial.balance, 100);
  assert.equal(partial.isPaidOff, true);

  const full = insertCashAccountSchema.partial().parse({
    name: "Checking",
    accountType: "checking",
    owner: "household",
    balance: 500,
    lastUpdated: "2026-12-26",
  });
  assert.equal(full.name, "Checking");
  assert.equal(full.balance, 500);
});