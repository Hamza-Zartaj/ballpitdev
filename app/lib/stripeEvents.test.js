import assert from "node:assert/strict";
import test from "node:test";
import { handleOnce } from "./stripeEvents.js";

const fakeDb = () => {
  const docs = new Map();
  return {
    collection: () => ({
      doc: (id) => ({
        get: async () => ({ exists: docs.has(id) }),
        set: async (data) => docs.set(id, data),
      }),
    }),
  };
};

test("a repeated event runs once", async () => {
  const db = fakeDb();
  let runs = 0;
  const handle = async () => runs++;

  assert.equal(await handleOnce(db, "evt_1", handle), true);
  assert.equal(await handleOnce(db, "evt_1", handle), false);
  assert.equal(await handleOnce(db, "evt_2", handle), true);
  assert.equal(runs, 2);
});

test("a failed event can be retried", async () => {
  const db = fakeDb();
  await assert.rejects(handleOnce(db, "evt_1", async () => { throw new Error("down"); }));

  let ran = false;
  await handleOnce(db, "evt_1", async () => { ran = true; });
  assert.equal(ran, true);
});
