import assert from "node:assert/strict";
import test from "node:test";
import { buildSaleTransactions, resolveSaleFromConversation } from "./sale-resolution.ts";

const income = { description: "Sold eSIM", amount: "25000", transaction_date: null, kind: "income" as const, scope: "business" as const, category: null, merchant_or_recipient: null, income_source: null, item_name: "eSIM" };

test("profit given in a follow-up turns the sale into revenue plus a derived cost", () => {
  const sale = resolveSaleFromConversation(["I sold eSIM for 25k", "I made 10k out of it as profit not the whole 25k is mine"], [income]);
  assert.equal(sale?.gross, "25000.00");
  assert.equal(sale?.cost, "15000.00");
});

test("'got paid 25k my profit is 10k' resolves without asking again", () => {
  const sale = resolveSaleFromConversation(["I got paid 25k my profit is 10k"], []);
  assert.equal(sale?.gross, "25000.00");
  assert.equal(sale?.cost, "15000.00");
});

test("a clarification answer that repeats 'I sold eSIM' resolves using earlier amounts", () => {
  const sale = resolveSaleFromConversation(["I got paid 25k my profit is 10k", "10k is my profit after expense I sold eSIM"], [income]);
  assert.equal(sale?.gross, "25000.00");
  assert.equal(sale?.cost, "15000.00");
  assert.equal(sale?.item?.toLowerCase(), "esim");
});

test("an explicit cost price is used directly", () => {
  const sale = resolveSaleFromConversation(["I sold a laptop for 500k, it cost me 380k"], []);
  assert.equal(sale?.gross, "500000.00");
  assert.equal(sale?.cost, "380000.00");
});

test("no profit or cost means nothing is invented", () => {
  assert.equal(resolveSaleFromConversation(["I sold a laptop for 500k"], [income]), null);
});

test("personal secondhand sales are not split", () => {
  assert.equal(resolveSaleFromConversation(["I sold my old phone for 80k, profit 5k"], []), null);
});

test("built transactions are a business income and a business cost expense", () => {
  const sale = resolveSaleFromConversation(["I sold eSIM for 25k, profit 10k"], [income]);
  assert.ok(sale);
  const built = buildSaleTransactions(sale, [income], [{ name: "Sales", kind: "income" }, { name: "Stock", kind: "expense" }]);
  assert.deepEqual(built.map((item) => [item.kind, item.amount, item.scope, item.category]), [
    ["income", "25000.00", "business", "Sales"],
    ["expense", "15000.00", "business", "Stock"],
  ]);
});
