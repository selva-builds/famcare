import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvite, indianPhone } from "../convex/inviteForm.ts";

const good = { access: "famtest1234", child: " Asha ", parent: "Mom", bp: "yes", diabetes: "check", lang: "ta" };

test("the Add your parent form: a good form becomes an invitation; 'check' leaves the question for the parent", () => {
  const r = checkInvite(good);
  assert.deepEqual(r, { ok: true, form: { child: "Asha", parents: [{ parent: "Mom", told: { bp: "yes" }, lang: "ta" }] } });
  const none = checkInvite({ ...good, bp: "check" });
  assert.ok(none.ok && Object.keys(none.form.parents[0].told).length === 0);
});
test("the form is open: no access code needed, an old access field is ignored", () => {
  assert.equal(checkInvite({ ...good, access: undefined }).ok, true);
  assert.equal(checkInvite({ ...good, access: "WRONG" }).ok, true);
});
test("each missing or odd answer is named", () => {
  for (const [k, v] of [["child", ""], ["parent", "x".repeat(61)], ["bp", "maybe"], ["diabetes", undefined], ["lang", "hi"]] as const)
    assert.equal((checkInvite({ ...good, [k]: v }) as { field: string }).field, k);
  assert.equal(checkInvite(null).ok, false);
});

const mom = { parent: "Mom", phone: "98400 12345", age: "64", bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", kidneyHeart: "check", lang: "en" };
const dad = { parent: "Dad", bp: "no", diabetes: "check", lang: "ta" };
test("two parents at once: each keeps their own answers; 'Not sure' and empty fields are left for the chat", () => {
  const r = checkInvite({ access: "FAMTEST1234", child: "Asha", parents: [mom, dad] });
  assert.deepEqual(r, { ok: true, form: { child: "Asha", parents: [
    { parent: "Mom", phone: "+919840012345", told: { bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 }, lang: "en" },
    { parent: "Dad", told: { bp: "no" }, lang: "ta" },
  ] } });
});
test("one parent only, in the new shape", () => {
  const r = checkInvite({ access: "FAMTEST1234", child: "Asha", parents: [dad] });
  assert.ok(r.ok && r.form.parents.length === 1 && r.form.parents[0].parent === "Dad");
});
test("type and insulin are ignored unless the child said Yes to diabetes", () => {
  const r = checkInvite({ access: "FAMTEST1234", child: "Asha", parents: [{ ...dad, diabetes: "no", diabetesType: "1", insulin: "yes" }] });
  assert.ok(r.ok); assert.deepEqual(r.form.parents[0].told, { bp: "no", diabetes: "no" });
});
test("problems name the field and which parent", () => {
  const bad = (parents: object[]) => checkInvite({ access: "FAMTEST1234", child: "Asha", parents }) as { field: string; index?: number };
  assert.deepEqual([bad([mom, { ...dad, phone: "12345" }]).field, bad([mom, { ...dad, phone: "12345" }]).index], ["phone", 1]);
  assert.equal(bad([{ ...mom, age: "6" }]).field, "age");
  assert.equal(bad([{ ...mom, age: "sixty" }]).field, "age");
  assert.equal(bad([{ ...mom, diabetesType: "3" }]).field, "diabetesType");
  assert.equal(bad([]).field, "parents");
  assert.equal(bad([mom, dad, mom]).field, "parents");
  assert.deepEqual([bad([mom, { ...dad, parent: "mom" }]).field, bad([mom, { ...dad, parent: "mom" }]).index], ["parent", 1], "two parents can't have the same name");
});
test("Indian mobile numbers", () => {
  for (const ok of ["9840012345", "+91 98400 12345", "098400-12345", "919840012345"]) assert.equal(indianPhone(ok), "+919840012345", ok);
  for (const no of ["12345", "5840012345", "+1 415 555 0100", ""]) assert.equal(indianPhone(no), undefined, no);
});

test("the child must type their own name, not what they call the parent", () => {
  const form = (child: string) => checkInvite({ child, parents: [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }] });
  for (const c of ["Mom", "mom", "Amma", "Dad", "Mother"]) { const r = form(c); assert.equal(r.ok, false, c); if (!r.ok) assert.equal(r.field, "child"); }
  assert.equal(form("Asha").ok, true);
});
test("the own-name check also catches 'Mom.', 'My mom', 'Amma ji', Mama, Mumma and Tamil, and names the right parent", () => {
  const form = (child: string, parents = [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }]) => checkInvite({ child, parents });
  for (const c of ["Mom.", "My mom", "Amma ji", "Mama", "Mumma", "அம்மா"]) assert.equal(form(c).ok, false, c);
  const both = form("Dad", [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }, { parent: "Dad", bp: "no", diabetes: "no", lang: "en" }]);
  assert.equal(both.ok, false); if (!both.ok) assert.match(both.message, /Mom and Dad will see it/);
  assert.equal(form("Kiran").ok, true); assert.equal(form("Mohan").ok, true);
});
test("the own-name check catches 'Mummyji', 'Mom and Dad', 'Mother-in-law', Son and Hindi words, but lets real names through", () => {
  const form = (child: string) => checkInvite({ child, parents: [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }] });
  for (const c of ["Mummyji", "Ammaji", "Appaji", "Mamma", "Mammi", "Son", "Daughter", "Mom and Dad", "Mom & Dad", "Mother-in-law", "माँ", "पिताजी"]) assert.equal(form(c).ok, false, c);
  for (const c of ["Ma Li", "Maya", "Mamta", "Momin", "Pappu", "Sonia", "Jason"]) assert.equal(form(c).ok, true, c);
});
