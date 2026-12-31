import { test } from "node:test";
import assert from "node:assert/strict";
import { handle, newChat, parsePastDate, type Chat, type Saved } from "../src/conversation.ts";
import { say } from "../src/messages.ts";

const now = new Date("2026-12-19T10:00:00Z");
function talk(lines: string[], chat: Chat = newChat("Meena", "Arun")) {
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
  assert.deepEqual(talk(["sugar 7.8", "mmol/L", "after food", "yes"], agreed()).readings, [sugar(7.8, "after", "mmol/L")]);
  assert.match(talk(["sugar 18.0", "mmol/L"], agreed()).last, /Go to hospital now if/); // 324 mg/dL: help comes before the food question
  const r = talk(["sugar 18.0", "mg/dL", "yes"], agreed());
  assert.deepEqual(r.saved, []);
});
test("unit not sure saves nothing", () => assert.deepEqual(talk(["sugar 7.8", "Not sure", "yes"], agreed()).saved, []));
test("BP and sugar in one message are confirmed one by one", () => {
  const r = talk(["bp 120/80 sugar 140 before food", "yes"], agreed());
  assert.deepEqual(r.readings, [bp(120, 80)]); assert.match(r.last, /sugar 140/i);
  assert.deepEqual(talk(["yes"], r.chat).readings, [sugar(140, "before")]);
});
test("taken earlier keeps its own date", () => {
  const [s] = talk(["152/94", "Taken earlier", "12 Dec"], agreed()).saved;
  assert.equal(s.takenOn, "2026-12-12"); assert.equal(s.takenJustNow, false);
  assert.equal(talk(["152/94", "Taken earlier", "Yesterday"], agreed()).saved[0].takenOn, "2026-12-18");
});
test("a reading with a date that has not come yet asks when, and is not saved as just now", () => {
  const r = talk(["BP 128/78 on 28 Dec"], agreed()); assert.match(r.last, /When was it taken/); assert.equal(r.chat.step.at, "when");
  const s = talk(["BP 128/78 on 28 Dec", "Yesterday", "Yes"], agreed()); assert.equal(s.saved.length, 1); assert.notEqual(s.saved[0].takenOn, undefined);
});
test("a future or impossible date is not accepted", () => {
  for (const d of ["20 Dec 2026", "31 Feb", "soon"]) assert.deepEqual(talk(["152/94", "Taken earlier", d], agreed()).saved, [], d);
  assert.equal(parsePastDate("28 Dec", now), undefined); // a few days ahead: a typo, so we ask again
  assert.equal(parsePastDate("28 Mar", now), "2026-03-28");
});
test("India's date is used near midnight", () => {
  const late = new Date("2026-12-19T19:00:00Z"); // 12:30 am on 20 Dec in India
  const r = handle(handle(agreed(), { text: "152/94", now: late }).chat, { text: "yes", now: late });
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
  assert.match(r.last, /108/); assert.match(talk(["hello"], r.chat).last, /152\/94/);
  assert.match(talk(["stop", "chest pain"], agreed()).last, /108/);
});
test("an unclear message repeats the open question", () => {
  const r = talk(["152/94", "what?"], agreed());
  assert.match(r.last, /152\/94/); assert.deepEqual(talk(["yes"], r.chat).readings, [bp(152, 94)]);
});
test("an unlikely value is never offered for saving", () => assert.deepEqual(talk(["94/152", "yes"], agreed()).saved, []));
test("after an unlikely value, yes cannot save the older pending reading", () =>
  assert.deepEqual(talk(["152/94", "1420/94", "yes"], agreed()).saved, []));

// Feedback #3, #4, #5: BP / Sugar / Report buttons, "sugar" typed alone, and no getting stuck after "Wrong number".
const ready = () => talk(["Yes", "Hypertension", "No", "Not sure", "64"], agreed()).chat; // set up, so the buttons are showing
test("tapping Sugar, then a bare number, is read as sugar", () => {
  const r = talk(["🩸 Sugar"], ready());
  assert.equal(r.chat.step.at, "expect"); assert.match(r.last, /type your sugar number/);
  const s = talk(["140", "After food", "yes"], r.chat);
  assert.deepEqual(s.readings, [sugar(140, "after")]);
});
test("tapping BP, then a bare number, is read as BP", () => {
  assert.deepEqual(talk(["🩺 BP", "132/84", "yes"], ready()).readings, [bp(132, 84)]);
  assert.match(talk(["🩺 BP", "132"], ready()).last, /bottom number/);
});
test("tapping Report asks for a photo of the report", () => assert.match(talk(["📄 Report"], ready()).last, /photo of your blood test report/));
test("'sugar' or 'I want to send sugar' typed alone asks for the number, never 'did not understand'", () => {
  for (const t of ["sugar", "Sugar", "I want to send sugar", "send my sugar reading", "BP", "blood pressure"]) {
    const r = talk([t], ready()); assert.equal(r.chat.step.at, "expect", t); assert.doesNotMatch(r.last, /did not understand/, t);
  }
});
test("switching to sugar after a wrong BP drops the BP and takes the sugar", () => {
  const r = talk(["152/94", "Wrong number", "🩸 Sugar", "140", "Before food", "yes"], ready());
  assert.deepEqual(r.readings, [sugar(140, "before")]);
});
test("hi after Wrong number greets and lets go, instead of asking again", () => {
  const r = talk(["152/94", "Wrong number", "hi"], ready());
  assert.match(r.last, /^Hi Meena 👋 We have not saved the last number/); assert.equal(r.chat.step.at, "ready"); assert.deepEqual(r.chat.queue, []);
  assert.deepEqual(talk(["yes"], r.chat).saved, []); // a late yes cannot save the wrong number
});
test("after Wrong number, one unclear reply asks again; a second lets go", () => {
  const once = talk(["152/94", "Wrong number", "hmm"], ready());
  assert.match(once.last, /type the number again/); assert.equal(once.chat.step.at, "retype");
  const twice = talk(["what"], once.chat);
  assert.match(twice.last, /we have not saved that reading/); assert.equal(twice.chat.step.at, "ready"); assert.deepEqual(twice.chat.queue, []);
});
test("after an urgent number was wrong, the bot keeps asking firmly", () => {
  const r = talk(["BP 190/125", "Wrong number", "hi", "what"], ready());
  assert.match(r.last, /Please type the correct number now/); assert.equal(r.chat.step.at, "retype");
});
test("a greeting gets hello and the buttons; HELP always shows how to send sugar", () => {
  const h = handle(ready(), { text: "hi", now });
  assert.match(h.replies[0].text, /^Hi Meena 👋 What would you like to send/); assert.equal(h.replies[0].menu, true);
  const bpOnly = ready();
  assert.match(talk(["HELP"], bpOnly).last, /sugar 110 before food/);
});
test("a thumbs-up is still a thank-you, not lost", () => assert.doesNotMatch(talk(["👍"], ready()).last, /did not understand/));

test("Start after clearing the chat greets with the menu, also mid-reading", () => {
  const r = talk(["start"], ready());
  assert.match(r.last, /Hi Meena/); assert.equal(r.chat.step.at, "ready");
  const mid = talk(["152/94", "Wrong number", "start"], ready());
  assert.match(mid.last, /Hi Meena/);
});
test("a sugar with a day-number date, sent while the bot asks when, is not lost", () => {
  const r = talk(["BP 128/78 on 28 Dec", "sugar 110 fasting on 12 Dec", "Yesterday", "Yes", "Yes", "Yes"], agreed());
  assert.ok(r.saved.some(x => x.reading.type === "sugar"), "sugar saved");
  assert.ok(r.saved.some(x => x.reading.type === "bp"), "BP saved");
});
test("'this morning' or 'just now' answers 'When was it taken?' as today; 'not sure' saves nothing and says so", () => {
  for (const a of ["this morning", "Just now", "tonight"]) { const r = talk(["BP 128/78 on 28 Dec", a, "Yes"], agreed()); assert.equal(r.saved.length, 1, a); assert.equal(r.saved[0].takenOn, "2026-12-19", a); }
  const n = talk(["BP 128/78 on 28 Dec", "not sure"], agreed()); assert.deepEqual(n.saved, []); assert.match(n.last, /not saved that reading/); assert.notEqual(n.chat.step.at, "when");
});
test("a dot date after 'on' or with a year is a date; sugar and HbA1c decimals stay numbers", () => {
  const r = talk(["BP 140/90 on 2.11", "Yes"], agreed()); assert.equal(r.saved.length, 1); assert.equal(r.saved[0].takenOn, "2026-11-02");
  const y = talk(["BP 140/90 2.11.2026", "Yes"], agreed()); assert.equal(y.saved[0]?.takenOn, "2026-11-02");
  assert.equal(parsePastDate("sugar 5.6 mmol", now), undefined); assert.equal(parsePastDate("HbA1c 7.2", now), undefined);
  assert.equal(parsePastDate("on 2/11", now), "2026-11-02");
});
