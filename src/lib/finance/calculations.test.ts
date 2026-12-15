import assert from "node:assert/strict";
import test from "node:test";
import { summarizeTransactions } from "./calculations.ts";
import { formatCurrency, normalizeAmount, toMinorUnits } from "./money.ts";

test("money parsing keeps precision beyond JavaScript's safe integer range", () => {
  assert.equal(toMinorUnits("9007199254740993.01"), 900719925474099301n);
  assert.equal(normalizeAmount("0.1"), "0.10");
  assert.equal(normalizeAmount("3k"), null);
  assert.equal(normalizeAmount("0"), null);
  assert.equal(normalizeAmount("1.001"), null);
  assert.match(formatCurrency("125000.50"), /125,000\.50/);
});

test("summaries keep transfers out of income, spending and cash flow", () => {
  const summary = summarizeTransactions([
    { id: "1", kind: "income", scope: "personal", amount: "100.00", transaction_date: "2026-12-01", description: "Salary", category_id: null, category_name: null, income_source: "Employer", item_name: null },
    { id: "2", kind: "expense", scope: "personal", amount: "30.10", transaction_date: "2026-12-02", description: "Food", category_id: "food", category_name: "Food", income_source: null, item_name: "Rice" },
    { id: "3", kind: "refund", scope: "personal", amount: "5.00", transaction_date: "2026-12-03", description: "Refund", category_id: "food", category_name: "Food", income_source: null, item_name: "Rice" },
    { id: "4", kind: "transfer", scope: "personal", amount: "200.00", transaction_date: "2026-12-04", description: "Own account", category_id: null, category_name: null, income_source: null, item_name: null },
    { id: "5", kind: "savings_contribution", scope: "personal", amount: "10.00", transaction_date: "2026-12-05", description: "Savings", category_id: null, category_name: null, income_source: null, item_name: null },
    { id: "6", kind: "income", scope: "business", amount: "50.00", transaction_date: "2026-12-06", description: "Service revenue", category_id: null, category_name: null, income_source: "Website work", item_name: null },
    { id: "7", kind: "expense", scope: "business", amount: "20.00", transaction_date: "2026-12-07", description: "Hosting", category_id: "business", category_name: "Business costs", income_source: null, item_name: "Hosting" },
  ]);

  assert.equal(summary.income, "150.00");
  assert.equal(summary.expenses, "45.10");
  assert.equal(summary.refunds, "5.00");
  assert.equal(summary.transfers, "200.00");
  assert.equal(summary.savingsContributions, "10.00");
  assert.equal(summary.netCashFlow, "94.90");
  assert.equal(summary.businessRevenue, "50.00");
  assert.equal(summary.businessExpenses, "20.00");
  assert.equal(summary.businessGrossProfit, "30.00");
  assert.equal(summary.expensesByCategory[0]?.amount, "25.10");
  assert.equal(summary.incomeBySource[0]?.source, "Employer");
  assert.deepEqual(summary.mostFrequentItems, [{ item: "Rice", count: 1 }, { item: "Hosting", count: 1 }]);
});
