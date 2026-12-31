// Problems found by the research review on 20 Dec 2026. Each one was seen in the real chat before it was fixed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Practice } from "../src/practice.ts";
import { parsePastDate, parseComingDate } from "../src/conversation.ts";

const SETUP = ["Hi", "I agree", "I agree", "Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64"];
const ready = () => { const p = new Practice(); p.say(...SETUP); return p; };
const after = (...texts: string[]) => { const p = ready(), from = p.notes.length; p.say(...texts); return { p, last: p.last, at: p.chat.step.at, notes: p.notes.slice(from) }; };

test("a low sugar is caught however it is typed", () => {
  for (const t of ["sugar lo", "sugar low", "LO", "lo", "meter shows low", "sugar is LO", "sugar 62 and 180", "fasting 62 pp 180", "sugar 62 BP 128 78", "sugar 62 took 2 tablets", "sugar 62 mg took tablet"]) {
    const r = after(t);
    assert.equal(r.at, "urgent", t); assert.match(r.last, /take 3 teaspoons of sugar now/, t); assert.equal(r.notes[0]?.level, "now", t);
  }
});
test("other words and numbers are not taken for a low sugar", () => {
  for (const t of ["BP low", "my sugar is not low", "what if my sugar is low?", "sugar 140 BP 128 64", "sugar 140 insulin 20 units", "sugar 110 and I am 64 years", "Hi", "hi"]) assert.notEqual(after(t).at, "urgent", t);
});
test("a bare number that could be a low sugar gets help with the question", () => {
  const r = after("62"); assert.match(r.last, /3 teaspoons of sugar/); assert.match(r.last, /Is 62 your sugar or your BP/);
  r.p.wait(6); assert.equal(r.p.notes.at(-1)?.level, "now", "no reply");
  assert.doesNotMatch(after("92").last, /teaspoons/);
  const s = after("62", "Sugar"); assert.equal(s.at, "urgent");
});
test("warning signs in everyday words get 108, alone, and the child is told", () => {
  for (const t of ["pain in chest", "chest is paining", "heart attack", "I can’t breathe", "cant breathe", "breathing problem", "he is having a stroke", "collapsed", "she is not responding", "unconcious", "BP 128/78 and chest pain", "sugar 62 and fainted", "weakness in left arm", "no chest pain but cannot breathe", "face drooping"]) {
    const p = ready(), n = p.lines.length; p.say(t);
    const replies = p.lines.slice(n).filter(l => l.from !== "parent"); assert.equal(replies.length, 1, t);
    assert.match(p.last, /^Call 108 now/, t); assert.doesNotMatch(p.last, /teaspoons/, t); assert.equal(p.notes.at(-1)?.level, "now", t);
  }
});
test("saying a sign is absent, or long past, is not an emergency", () => {
  for (const t of ["no chest pain", "I don't have chest pain", "heart attack 2 years ago", "stroke in 2019"]) assert.doesNotMatch(after(t).last, /^Call 108 now/, t);
});
test("a reading sent with a warning sign is held, then checked", () => {
  const r = after("BP 128/78 and chest pain"); assert.equal(r.p.saved.length, 0);
  r.p.say("Sent by mistake"); assert.match(r.p.notes.at(-1)!.text, /check on/); r.p.say("hello"); assert.match(r.p.last, /BP 128\/78/);
});
test("unclear symptoms get one question", () => {
  for (const t of ["very weak", "feeling giddy", "sweating and shaking", "not feeling well"]) { const r = after(t); assert.match(r.last, /Do you have any of these now\?/, t); }
  assert.match(after("very weak", "Yes").last, /^Call 108 now/); assert.match(after("very weak", "No").last, /call your doctor today/);
  assert.match(after("BP 128/78 feeling dizzy", "No").last, /Thank you\. BP 128\/78/);
  assert.match(after("BP 190/120", "I feel dizzy").last, /Call 108 now\. Say/);
  assert.match(after("sugar 62", "I took sugar", "Yes", "still shaking").last, /Do you have|teaspoons/);
});
test("someone in great distress is pointed to people who can help", () => { const r = after("I want to die"); assert.match(r.last, /14416/); assert.equal(r.notes[0].level, "now"); });
test("help works before the parent has agreed, and keeps nothing", () => {
  const p = new Practice(); p.say("Hi", "I need help"); assert.match(p.last, /Call 108/); assert.equal(p.notes.length, 0); assert.equal(p.chat.step.at, "agree-save");
});
test("'ok' is not 'I took sugar', and is not agreement", () => {
  assert.equal(after("sugar 62", "ok").at, "urgent"); assert.equal(after("sugar 62", "I took insulin").at, "urgent"); assert.equal(after("sugar 62", "I took sugar").at, "confirm");
  const p = new Practice(); p.say("Hi", "ok"); assert.equal(p.chat.step.at, "agree-save");
});
test("doses are not readings", () => {
  for (const t of ["insulin 10 units", "took 2 tablets", "took metformin 500", "should I take 2 pills"]) assert.match(after(t).last, /ask your doctor/i, t);
  assert.match(after("sugar 140 before food insulin 10 units").last, /Thank you\. Sugar 140/);
});
test("a second reading does not silently replace a different first one", () => {
  const p = ready(); p.say("BP 128/78", "sugar 110 before food", "Yes"); assert.match(p.last, /Thank you\. BP 128\/78/); p.say("Yes"); assert.equal(p.saved.length, 2);
  const q = ready(); q.say("BP 128/78", "BP 138/88", "Yes"); assert.equal(q.saved.length, 1);
});
test("a date a few weeks ahead is a typo, not last year; far ahead is last year", () => {
  const jan = new Date("2027-01-05T04:00:00Z");
  assert.equal(parsePastDate("28 Dec", jan), "2026-12-28"); assert.equal(parsePastDate("20 Jan", jan), undefined); assert.equal(parsePastDate("10 Mar", jan), "2026-03-10");
});
test("dates without a year around New Year", () => {
  const dec27 = new Date("2026-12-27T04:00:00Z"), jan3 = new Date("2027-01-03T04:00:00Z");
  assert.equal(parsePastDate("5 Jan", dec27), undefined); assert.equal(parsePastDate("5/1", dec27), undefined); assert.equal(parsePastDate("28 Dec", jan3), "2026-12-28");
  assert.equal(parseComingDate("5 Jan", dec27), "2027-01-05"); assert.equal(parseComingDate("28 Dec", jan3), undefined); assert.equal(parseComingDate("1 Jan", new Date("2026-12-31T04:00:00Z")), "2027-01-01");
});
test("dates people really type", () => {
  const now = new Date("2026-12-20T04:00:00Z");
  for (const [t, d] of [["last night", "2026-12-19"], ["2 days ago", "2026-12-18"], ["12/12", "2026-12-12"], ["12/12/2026", "2026-12-12"], ["25/12", undefined], ["21 Dec", undefined], ["31/2", undefined], ["128/78", undefined]] as const) assert.equal(parsePastDate(t, now), d, t);
});
test("an old reading that was very low or high is saved with advice", () => {
  const p = ready(); p.say("sugar 62 last night", "Before food"); assert.match(p.last, /taken on/); p.say("Yes"); assert.match(p.last, /check again now/); assert.equal(p.notes.at(-1)?.level, "today"); assert.equal(p.saved.length, 1);
});
test("another person's reading is not saved as the parent's", () => {
  const r = after("my husband's BP 150/90"); assert.match(r.last, /Whose reading/); r.p.say("Someone else's"); assert.equal(r.p.saved.length, 0); assert.match(r.p.last, /not saved/);
  assert.match(after("my husband's BP 150/90", "Mine").last, /Thank you\. BP 150\/90/);
  assert.equal(after("husband sugar 62").at, "urgent", "help first");
});
test("the visit question names the weekday", () => { assert.match(after("visit 28 Dec").last, /[A-Z][a-z]+day, 28 Dec/); });
test("a parent who says they are well is not told to call 108", () => {
  for (const t of ["I am doing well", "I'm fine", "My readings are normal", "my readings are normal and I am doing well", "all good", "feeling good", "I’m good, thanks", "👍", "Yes, I am fine."]) {
    const r = after(t); assert.doesNotMatch(r.last, /108|unwell|not understand/, t); assert.equal(r.at, "ready", t);
    const v = after("BP 128/78", "Yes", t); assert.match(v.last, /next doctor visit/, t); assert.doesNotMatch(v.last, /could not read/, t);
  }
});
test("anything less than plainly well still gets help", () => {
  for (const t of ["I am not fine", "not feeling good", "fine but dizzy", "I was fine yesterday", "I am well but my heart feels strange", "not well", "good night tablets finished", "I am fine, my leg is swollen"]) assert.match(after(t).last, /108|doctor/, t);
  for (const t of ["fine but chest pain", "good, cannot breathe"]) assert.match(after(t).last, /^Call 108 now/, t);
  assert.match(after("HELP").last, /please call your doctor or visit a clinic\. In an emergency, call 108\.$/);
  assert.match(after("BP 128/78", "Yes", "I feel dizzy").last, /Do you have any of these now/, "feeling ill is never mistaken for a visit date");
});

test("'fit' meaning well is not read as fits (seizures); real fits still are", async () => {
  const { signsIn, saysFine } = await import("../src/words.ts");
  for (const t of ["I am fit and fine", "I am fit", "fit and healthy", "keeping fit", "Fit"]) assert.notEqual(signsIn(t), "hard", t);
  for (const t of ["I am fit and fine", "I am fit", "fit"]) assert.ok(saysFine(t), t);
  for (const t of ["she had a fit", "having fits", "fits", "he is fitting", "Mom had fits"]) assert.equal(signsIn(t), "hard", t);
  assert.doesNotMatch(after("I am fit and fine").last, /108/);
});
