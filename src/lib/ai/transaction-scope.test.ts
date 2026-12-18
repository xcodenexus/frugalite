import assert from "node:assert/strict";
import test from "node:test";
import { getScopeClarification, inferFinanceScope, resolveFinanceScope } from "./transaction-scope.ts";

test("clear Pidgin and English clues resolve finance scope", () => {
  assert.equal(inferFinanceScope("I buy stock for my shop"), "business");
  assert.equal(inferFinanceScope("I spent 5k for my family at home"), "personal");
  assert.equal(inferFinanceScope("I spent 5k on lunch"), null);
});

test("an ambiguous expense asks one concise scope question", () => {
  assert.equal(getScopeClarification("I just spend 5k for food now"), "Was this personal, or for a business?");
});

test("a short scope answer applies to the user's prior transaction", () => {
  const history = ["I just spend 5k for food now"];
  assert.equal(getScopeClarification("business", history), null);
  assert.equal(resolveFinanceScope("business", history, "personal"), "business");
  assert.equal(resolveFinanceScope("personal", history, "business"), "personal");
});
