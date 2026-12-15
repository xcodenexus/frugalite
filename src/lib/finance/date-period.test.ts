import assert from "node:assert/strict";
import test from "node:test";
import { resolveReportingPeriod, resolveTransactionDate } from "./date-period.ts";

test("date periods resolve local week and month boundaries", () => {
  assert.deepEqual(resolveReportingPeriod("How much did I spend last month?", "2026-01-15"), {
    start: "2025-12-01", end: "2025-12-31", label: "last month",
  });
  assert.deepEqual(resolveReportingPeriod("This week", "2026-03-03"), {
    start: "2026-03-02", end: "2026-03-03", label: "this week",
  });
  assert.deepEqual(resolveReportingPeriod("Last week", "2026-03-03"), {
    start: "2026-02-23", end: "2026-03-01", label: "last week",
  });
});

test("transaction references use the Lagos date and clarify vague periods", () => {
  assert.equal(resolveTransactionDate("I paid yesterday", null, "2026-12-16"), "2026-12-15");
  assert.equal(resolveTransactionDate("I paid last Friday", null, "2026-12-16"), "2026-12-11");
  assert.equal(resolveTransactionDate("I spent 4k last week", "2026-12-10", "2026-12-16"), null);
  assert.equal(resolveTransactionDate("I spent 4k on 2026-12-10", "2026-12-10", "2026-12-16"), "2026-12-10");
});
