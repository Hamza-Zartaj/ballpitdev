import assert from "node:assert/strict";
import test from "node:test";
import { findContact } from "./contact.js";

test("finds email addresses and phone numbers", () => {
  assert.deepEqual(findContact(["Sure, it's Sara.K+shop@mail.example.com."]), { email: "Sara.K+shop@mail.example.com" });
  for (const phone of ["(555) 123-4567", "+92 300 1234567", "0300-1234567", "98765 43210", "5551234567"]) {
    assert.deepEqual(findContact([`call me on ${phone}, thanks`]), { phone }, phone);
  }
});

test("collects them from several messages, the latest one wins", () => {
  assert.deepEqual(findContact(["old@x.com", "hello", "sorry, new@x.com", "or 0300 1234567"]), {
    email: "new@x.com",
    phone: "0300 1234567",
  });
});

test("budgets, dates, hours and links are not phone numbers", () => {
  for (const text of ["$3000-5000", "10000 - 15000", "2026-12-23", "0900-1700", "about 3,000", "me @ home",
    "https://x.com/1234567890123", "order 12345678901234567890"]) {
    assert.equal(findContact([text]), null, text);
  }
});
