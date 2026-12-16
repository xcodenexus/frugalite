import assert from "node:assert/strict";
import test from "node:test";
import { getSaleClarification, needsSaleClarification } from "./sale-clarification.ts";

test("sale proceeds are held for clarification when profit or cost is missing", () => {
  assert.equal(needsSaleClarification("I sold a laptop for 500k", [{ kind: "income" }]), true);
});

test("non-sale income does not trigger sale clarification", () => {
  assert.equal(needsSaleClarification("I received 500k from my client", [{ kind: "income" }]), false);
});

test("a sale with explicit profit or cost does not trigger the missing-detail guard", () => {
  assert.equal(needsSaleClarification("I sold a laptop for 500k and made 120k profit", [{ kind: "income" }, { kind: "expense" }]), false);
  assert.equal(needsSaleClarification("I sold a laptop for 500k; it cost me 380k", [{ kind: "income" }, { kind: "expense" }]), false);
});

test("a sale with stated profit but no matching expense stays blocked", () => {
  assert.equal(needsSaleClarification("I sold a laptop for 500k and made 120k profit", [{ kind: "income" }]), true);
});

test("sale questions without an extracted income do not trigger", () => {
  assert.equal(needsSaleClarification("Could a sale affect my spending?", [{ kind: "expense" }]), false);
});

test("a direct first-person sale statement is caught even when the model omits an income draft", () => {
  assert.equal(needsSaleClarification("I sold a laptop for 500k", []), true);
});

test("sale clarification includes the proceeds and asks for profit or cost immediately", () => {
  const clarification = getSaleClarification("I sold a laptop for 500k", [{ kind: "income", amount: "500000" }]);
  assert.match(clarification ?? "", /500,000/);
  assert.match(clarification ?? "", /what profit did you make, or what did the item cost you/i);
});
