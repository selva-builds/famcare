import { test } from "node:test";
import assert from "node:assert/strict";
import { handle, newChat, parsePastDate, type Chat, type Saved } from "../src/conversation.ts";
import { say } from "../src/messages.ts";

const now = new Date("2026-12-19T10:00:00Z");
function talk(lines: string[], chat: Chat = newChat("Amma", "Arun")) {
  const saved: Saved[] = []; let last = "";  let all = "";
  for (const text of lines) {
    const r = handle(chat, { text, now }); chat = r.chat; saved.push(...r.save);
    last = r.replies.map(o => o.text).join("\n"); all += last + "\n";
  }
  return { chat, saved, last, all, readings: saved.map(s => s.reading) };
}
const agreed = () => talk(["hi", "I agree", "I agree"]).chat;
const bp = (top: number, bottom: number) => ({ type: "bp", top, bottom });
const sugar = (value: number, food: string, unit = "mg/dL") => ({ type: "sugar", value, unit, food });

test("nothing is saved before both consents", () => {
  for (const lines of [["152/94", "yes"], ["hi", "152/94", "152/94"], ["hi", "I agree", "152/94"], ["hi", "I do not agree", "152/94", "yes"], ["hi", "I agree", "no", "152/94", "yes"]]) {
    assert.deepEqual(talk(lines).saved, [], lines.join(" > "));
  }
});
test("BP is saved only after yes", () => {
  const before = talk(["152/94"], agreed());
  assert.deepEqual(before.saved, []);
  assert.match(before.last, /152\/94/);
  assert.deepEqual(talk(["Yes"], before.chat).readings, [bp(152, 94)]);
});
test("a second yes does not save twice", () => assert.equal(talk(["152/94", "yes", "yes"], agreed()).saved.length, 1));
test("wrong number, then corrected", () => {
  const r = talk(["152/94", "Wrong number", "142/94", "yes"], agreed());
  assert.deepEqual(r.readings, [bp(142, 94)]);
});
test("a correction typed straight away replaces the old number", () =>
  assert.deepEqual(talk(["152/94", "no 142/94", "yes"], agreed()).readings, [bp(142, 94)]));
test("yes with a different number is checked again", () => {
  const r = talk(["152/94", "yes 142/94"], agreed());
  assert.deepEqual(r.saved, []); assert.match(r.last, /142\/94/);
});
test("sugar asks about food, then confirms", () => {
  const r = talk(["sugar 140", "Before food"], agreed());
  assert.deepEqual(r.saved, []); assert.match(r.last, /before food/);
  assert.deepEqual(talk(["yes"], r.chat).readings, [sugar(140, "before")]);
});
test("food not sure is saved as unknown, not guessed", () =>
  assert.deepEqual(talk(["sugar 140", "Not sure", "yes"], agreed()).readings, [sugar(140, "unknown")]));
test("140 alone: BP path and sugar path", () => {
  assert.deepEqual(talk(["140", "BP", "90", "yes"], agreed()).readings, [bp(140, 90)]);
  assert.deepEqual(talk(["140", "Sugar", "After food", "yes"], agreed()).readings, [sugar(140, "after")]);
});
test("18.0 asks for the unit and rejects an unlikely one", () => {
  assert.deepEqual(talk(["sugar 18.0", "mmol/L", "after food", "yes"], agreed()).readings, [sugar(18, "after", "mmol/L")]);
  const r = talk(["sugar 18.0", "mg/dL", "yes"], agreed());
  assert.deepEqual(r.saved, []);
});
test("unit not sure saves nothing", () => assert.deepEqual(talk(["sugar 7.8", "Not sure", "yes"], agreed()).saved, []));
test("BP and sugar in one message are confirmed one by one", () => {
  const r = talk(["bp 120/80 sugar 140 before food", "yes"], agreed());
  assert.deepEqual(r.readings, [bp(120, 80)]); assert.match(r.last, /sugar 140/);
  assert.deepEqual(talk(["yes"], r.chat).readings, [sugar(140, "before")]);
});
test("taken earlier keeps its own date", () => {
  const [s] = talk(["152/94", "Taken earlier", "12 Dec"], agreed()).saved;
  assert.equal(s.takenOn, "2026-12-12"); assert.equal(s.takenJustNow, false);
  assert.equal(talk(["152/94", "Taken earlier", "Yesterday"], agreed()).saved[0].takenOn, "2026-12-18");
});
test("a future or impossible date is not accepted", () => {
  for (const d of ["20 Dec 2026", "31 Feb", "soon"]) assert.deepEqual(talk(["152/94", "Taken earlier", d], agreed()).saved, [], d);
  assert.equal(parsePastDate("28 Dec", now), "2025-12-28");
});
test("India's date is used near midnight", () => {
  const r = handle(talk(["152/94"], agreed()).chat, { text: "yes", now: new Date("2026-12-19T19:00:00Z") });
  assert.equal(r.save[0].takenOn, "2026-12-20");
});
test("STOP works at any step and drops the unconfirmed reading", () => {
  const r = talk(["152/94", "STOP", "yes", "152/94", "yes"], agreed());
  assert.deepEqual(r.saved, []); assert.deepEqual(r.chat.queue, []);
});
test("START after STOP asks for consent again", () => {
  const r = talk(["stop", "start", "152/94", "yes"], agreed());
  assert.deepEqual(r.saved, []);
});
test("warning signs show 108 at any step, even before consent, and keep the reading", () => {
  assert.match(talk(["I have chest pain"]).last, /108/);
  const r = talk(["152/94 and chest pain"], agreed());
  assert.match(r.last, /108/); assert.match(r.last, /152\/94/);
  assert.match(talk(["stop", "chest pain"], agreed()).last, /108/);
});
test("an unclear message repeats the open question", () => {
  const r = talk(["152/94", "what?"], agreed());
  assert.match(r.last, /152\/94/); assert.deepEqual(talk(["yes"], r.chat).readings, [bp(152, 94)]);
});
test("an unlikely value is never offered for saving", () => assert.deepEqual(talk(["94/152", "yes"], agreed()).saved, []));
test("after an unlikely value, yes cannot save the older pending reading", () =>
  assert.deepEqual(talk(["152/94", "1420/94", "yes"], agreed()).saved, []));
test("messages fit WhatsApp and avoid banned words", () => {
  const all = [say.agreeSave("A"), say.agreeShare("B"), say.ready(), say.declined(), say.stopped(), say.emergency(), say.confirm("BP 1/1"), say.whichType(1),
    say.bottomMissing(1), say.food(), say.unit(), say.unitNotSure(), say.unlikely("x"), say.retype(), say.when(), say.whenUnclear(), say.saved("x"), say.hba1cLater(), say.photoLater(), say.help()];
  for (const m of all) {
    assert.ok((m.buttons ?? []).length <= 3); for (const b of m.buttons ?? []) assert.ok(b.length <= 20, b);
    assert.doesNotMatch(m.text, /\b(danger|dangerous|crisis|healthy|normal|safe)\b/i);
  }
});
