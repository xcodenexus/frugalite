import assert from "node:assert/strict";
import test from "node:test";
import { getScopeClarification, inferFinanceScope, resolveFinanceScope } from "./transaction-scope.ts";

test("clear Pidgin and English clues resolve finance scope", () => {
  assert.equal(inferFinanceScope("I buy stock for my shop"), "business");
  assert.equal(inferFinanceScope("I spent 5k for my family at home"), "personal");
  assert.equal(inferFinanceScope("I spent 5k on lunch"), "personal");
  assert.equal(inferFinanceScope("bought printer ink"), null);
});

test("everyday purchases default to personal without asking", () => {
  assert.equal(getScopeClarification("I just spend 5k for food now"), null);
  assert.equal(getScopeClarification("bought fuel for 15k"), null);
  assert.equal(getScopeClarification("paid 3k for airtime"), null);
  assert.equal(inferFinanceScope("I bought food of 2k from alata"), "personal");
});

test("ambiguous items still ask for scope clarification", () => {
  assert.equal(getScopeClarification("I bought a laptop for 500k"), "Was this personal, or for a business?");
});

test("a short scope answer applies to the user's prior transaction", () => {
  const history = ["I just spend 5k for food now"];
  assert.equal(getScopeClarification("business", history), null);
  assert.equal(resolveFinanceScope("business", history, "personal"), "business");
  assert.equal(resolveFinanceScope("personal", history, "business"), "personal");
});

test("mixed-scope messages trust AI per-transaction scope (no override, no clarification)", () => {
  const mixed = "I paid 3400 for domain for business and also 1k for transport";
  assert.equal(inferFinanceScope(mixed), null, "should not pick a single scope for mixed messages");
  assert.equal(getScopeClarification(mixed), null, "should not ask for clarification on mixed-scope");
  assert.equal(resolveFinanceScope(mixed, [], "business"), "business", "should trust AI fallback for business item");
  assert.equal(resolveFinanceScope(mixed, [], "personal"), "personal", "should trust AI fallback for personal item");
});
