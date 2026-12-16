import assert from "node:assert/strict";
import test from "node:test";
import { getOfflineAssistantReply, offlineAssistantGreeting } from "./offline-preview.ts";

test("offline greeting is present and does not claim to be a live model", () => {
  assert.match(offlineAssistantGreeting, /while the live assistant is being set up/i);
});

test("transaction-like messages clearly remain unsaved in preview", () => {
  const reply = getOfflineAssistantReply("I spent 3500 on lunch");
  assert.match(reply, /no transaction is created/i);
  assert.match(reply, /not saved/i);
});

test("financial questions do not pretend to inspect account data", () => {
  const reply = getOfflineAssistantReply("How much did I spend this month?");
  assert.match(reply, /does not read your financial data/i);
  assert.doesNotMatch(reply, /₦|NGN|\b\d{2,}\b/);
});

test("general preview guidance does not claim to change the account", () => {
  assert.match(getOfflineAssistantReply("Where do I set a budget?"), /does not change your account/i);
});

test("empty input has a safe generic response", () => {
  assert.match(getOfflineAssistantReply(""), /does not send your message to Claude/i);
});
