import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvite } from "../convex/inviteForm.ts";

const CODES = "FAMTEST1234, OTHERCODE99";
const good = { access: "famtest1234", child: " Asha ", parent: "Mom", bp: "yes", diabetes: "check", lang: "ta" };

test("the Add your parent form: a good form becomes an invitation; 'check' leaves the question for the parent", () => {
  const r = checkInvite(good, CODES);
  assert.deepEqual(r, { ok: true, form: { child: "Asha", parent: "Mom", told: { bp: "yes" }, lang: "ta" } });
  const none = checkInvite({ ...good, bp: "check" }, CODES);
  assert.ok(none.ok && Object.keys(none.form.told).length === 0);
});
test("the form is closed without a right access code", () => {
  assert.equal((checkInvite(good, undefined) as { field: string }).field, "access", "no codes set: closed");
  assert.equal((checkInvite(good, "") as { field: string }).field, "access");
  assert.equal((checkInvite({ ...good, access: "WRONG" }, CODES) as { field: string }).field, "access");
  assert.equal((checkInvite({ ...good, access: "" }, "SHORT,") as { field: string }).field, "access", "an empty or too-short code never opens it");
});
test("each missing or odd answer is named", () => {
  for (const [k, v] of [["child", ""], ["parent", "x".repeat(61)], ["bp", "maybe"], ["diabetes", undefined], ["lang", "hi"]] as const)
    assert.equal((checkInvite({ ...good, [k]: v }, CODES) as { field: string }).field, k);
  assert.equal(checkInvite(null, CODES).ok, false);
});
