import assert from "node:assert/strict";
import test from "node:test";
import { codeId, codeProblem } from "./verificationCode.js";

test("different addresses and purposes never share a code", () => {
  const ids = [
    codeId("signup", "a.b@x.com"),
    codeId("signup", "a_b@x.com"),
    codeId("reset", "a.b@x.com"),
    codeId("signup", "reset-a.b@x.com"),
    codeId("signup", "a/b@x.com"),
  ];
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => !id.includes("/")));
  assert.equal(codeId("signup", " A.B@x.com "), ids[0]);
});

test("a code works only while it is fresh, right and not guessed at", () => {
  const record = { code: "123456", expiresAt: 1000, attempts: 0 };
  assert.equal(codeProblem(record, "123456", 999), null);
  assert.match(codeProblem(record, "000000", 999), /Incorrect/);
  assert.match(codeProblem(record, "123456", 1001), /expired/);
  assert.match(codeProblem({ ...record, attempts: 5 }, "123456", 999), /Too many/);
  assert.match(codeProblem(undefined, "123456"), /No verification code/);
});
