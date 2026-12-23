import assert from "node:assert/strict";
import test from "node:test";
import { isOutdated, subscriptionFields } from "./subscription.js";

test("only trialing and active subscriptions unlock paid features", () => {
  const paid = (status) => subscriptionFields({ id: "sub_1", status }).hasSubscription;
  assert.deepEqual(["trialing", "active"].map(paid), [true, true]);
  assert.deepEqual(["past_due", "unpaid", "incomplete", "canceled", "paused", "other"].map(paid), Array(6).fill(false));
});

test("an old subscription ending does not touch the current one", () => {
  const user = { subscriptionId: "sub_new", hasSubscription: true };
  const fields = (id, status) => subscriptionFields({ id, status });
  assert.equal(isOutdated(user, fields("sub_old", "canceled")), true);
  assert.equal(isOutdated(user, fields("sub_new", "canceled")), false);
  assert.equal(isOutdated(user, fields("sub_newer", "active")), false);
  assert.equal(isOutdated({ subscriptionId: null }, fields("sub_1", "past_due")), false);
});
