import { test } from "node:test";
import assert from "node:assert/strict";
import { Practice as Phone } from "../src/practice.ts";
import { dueReminder } from "../src/reminders.ts";

const DAY = 1440, start = Date.parse("2026-12-19T04:00:00Z");
const setUp = () => new Phone().say("Hi", "I agree", "I agree", "Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64");
const lastOn = (p: Phone) => p.saved.map(s => s.takenOn).sort().at(-1);
const check = (p: Phone) => { const due = dueReminder(p.chat, lastOn(p), new Date(p.t)); if (due) p.chat = due.chat; return due?.reply.text; };

test("a gentle nudge after 3 quiet days, not before, and not every day", () => {
  const p = setUp().say("BP 128/78", "Yes", "Not booked yet");
  p.wait(2 * DAY); assert.equal(check(p), undefined);
  p.wait(DAY); assert.match(check(p) ?? "", /Good morning, Meena\. Whenever you check your BP or sugar today, please send the numbers here\. Arun likes to see them/);
  assert.equal(check(p), undefined, "once a day at most");
  p.wait(DAY); assert.equal(check(p), undefined, "not again the next day");
  p.wait(2 * DAY); assert.match(check(p) ?? "", /Good morning/);
  p.say("BP 126/78", "Yes"); p.wait(DAY); assert.equal(check(p), undefined, "a new reading resets the count");
});
test("no reminder words about 108 or danger, and only what applies to this parent", () => {
  const p = setUp(); p.wait(3 * DAY); const text = check(p) ?? "";
  assert.doesNotMatch(text, /108|danger|unwell|normal|healthy/i);
  const bpOnly = new Phone().say("Hi", "I agree", "I agree", "Yes", "Hypertension", "No", "No", "64"); bpOnly.wait(3 * DAY); assert.match(check(bpOnly) ?? "", /check your BP today/);
});
test("the day before a doctor visit", () => {
  const p = setUp().say("BP 128/78", "Yes", "23 Dec", "Yes");
  assert.equal(check(p), undefined);
  p.wait(3 * DAY - 60); assert.match(check(p) ?? "", /Your doctor visit is tomorrow, 23 Dec/);
  p.wait(DAY); assert.doesNotMatch(check(p) ?? "", /doctor visit/, "only once");
});
test("never during setup, a question, after STOP, or when turned off", () => {
  const mid = new Phone().say("Hi", "I agree", "I agree"); mid.wait(5 * DAY); assert.equal(check(mid), undefined);
  const asking = setUp().say("BP 128/78"); asking.wait(5 * DAY); assert.equal(check(asking), undefined);
  const stopped = setUp().say("STOP"); stopped.wait(5 * DAY); assert.equal(check(stopped), undefined);
  const off = setUp().say("No reminders"); assert.match(off.last, /We will not send reminders/); off.wait(5 * DAY); assert.equal(check(off), undefined);
  off.say("Reminders on"); assert.match(off.last, /gentle reminder/); off.wait(3 * DAY); assert.match(check(off) ?? "", /Good morning/);
  assert.equal(setUp().say("No reminders").chat.step.at, "ready", "turning them off does not stop FamCare");
});
