import assert from "node:assert/strict";
import test from "node:test";
import { matchCategory } from "./category-match.ts";

const categories = [
  { id: "1", name: "Food & Groceries", kind: "expense" as const },
  { id: "2", name: "Transport", kind: "expense" as const },
  { id: "3", name: "Salary", kind: "income" as const },
  { id: "4", name: "Other", kind: "both" as const },
  { id: "5", name: "Business Sales", kind: "income" as const },
];

test("exact name matches ignoring case and punctuation", () => {
  assert.equal(matchCategory("food and groceries", categories, "expense")?.id, "1");
});

test("a shorter model name matches the longer user category", () => {
  assert.equal(matchCategory("Food", categories, "expense")?.id, "1");
  assert.equal(matchCategory("Groceries", categories, "expense")?.id, "1");
});

test("an unknown category falls back to the user's Other category", () => {
  assert.equal(matchCategory("Domain registration", categories, "expense")?.id, "4");
});

test("an expense never lands in an income category", () => {
  assert.equal(matchCategory("Salary", categories, "expense")?.id, "4");
  assert.equal(matchCategory("Sales", categories, "income")?.id, "5");
});

test("no fitting category and no fallback returns undefined", () => {
  const strict = categories.filter((item) => item.id !== "4");
  assert.equal(matchCategory("Domain registration", strict, "expense"), undefined);
});

test("ambiguous partial matches are not guessed", () => {
  const twins = [{ id: "a", name: "Food Home", kind: "expense" as const }, { id: "b", name: "Food Outside", kind: "expense" as const }];
  assert.equal(matchCategory("Food", twins, "expense"), undefined);
});
