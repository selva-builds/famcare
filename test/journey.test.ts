import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseComingDate } from "../src/conversation.ts";
import { Practice as Phone } from "../src/practice.ts";
import { childView } from "../src/childView.ts";
import { say, tell } from "../src/messages.ts";

const start = Date.parse("2026-12-19T04:00:00Z"); // 9:30 am in India
const agree = () => new Phone().say("Hi", "I agree", "I agree");
const setUp = (...answers: string[]) => agree().say(...(answers.length ? answers : ["Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64"]));

test("the whole setup ends with instructions made for this parent", () => {
  const p = setUp(); assert.match(p.last, /Thank you, Meena\. You are all set/); assert.match(p.last, /BP 128\/78/); assert.match(p.last, /sugar 110 before food/); assert.match(p.last, /HELP/); assert.match(p.last, /call your doctor or visit a clinic/); assert.doesNotMatch(p.last, /108/);
  const bpOnly = setUp("Yes", "Hypertension", "No", "No", "64"); assert.match(bpOnly.last, /BP 128\/78/); assert.doesNotMatch(bpOnly.last, /sugar/);
  const sugarOnly = setUp("No", "Yes", "Type 2", "No", "No", "64"); assert.doesNotMatch(sugarOnly.last, /128\/78/); assert.match(sugarOnly.last, /sugar 110/);
  const unsure = setUp("Not sure", "Not sure", "Not sure", "Not sure"); assert.match(unsure.last, /BP 128\/78/); assert.match(unsure.last, /sugar 110/);
});
test("a reading sent during setup is taken, then the questions carry on", () => {
  const p = agree().say("BP 128/78", "Yes"); assert.equal(p.saved.length, 1); assert.match(p.last, /Has a doctor told you that you have hypertension/);
});
test("the visit date is asked once, checked, and saved", () => {
  const p = setUp().say("BP 124/76", "Yes"); assert.match(p.last, /within your target \(under 130\/80\)/); assert.match(p.last, /next doctor visit/);
  p.say("28 Dec"); assert.match(p.last, /28 Dec\. Is this correct/); assert.equal(p.chat.visit, undefined);
  p.say("Yes"); assert.equal(p.chat.visit, "2026-12-28"); p.say("BP 124/76", "Yes"); assert.doesNotMatch(p.last, /doctor visit/);
  p.say("VISIT", "5 Jan", "Wrong date", "6/1", "yes"); assert.equal(p.chat.visit, "2027-01-06"); p.say("My next visit is on 9 Jan", "yes"); assert.equal(p.chat.visit, "2027-01-09");
  assert.match(setUp().say("BP 124/76", "Yes", "Not booked yet").last, /type VISIT/);
});
test("coming dates", () => {
  const now = new Date(start), is = (t: string, want?: string) => assert.equal(parseComingDate(t, now), want, t);
  is("tomorrow", "2026-12-20"); is("1 Jan", "2027-01-01"); is("28/12", "2026-12-28"); is("18 Dec 2026"); is("31 Feb"); is("128/78"); is("12/13"); is("soon");
  is("10 Dec"); is("18/12"); is("10 Nov", "2027-11-10"); // a few weeks back is a typo; long ago means next year
});

test("low sugar: help comes first, before the number is confirmed, and the child is told", () => {
  const p = setUp().say("sugar 62"); assert.match(p.last, /^If you can swallow, take 3 teaspoons of sugar now/); assert.deepEqual(p.saved, []);
  assert.equal(p.notes[0].level, "now"); assert.equal(p.notes[0].confirmed, false);
  p.say("I took sugar"); assert.match(p.last, /15 minutes/); assert.match(p.last, /Thank you\. Sugar 62/); p.say("Yes"); assert.equal(p.saved.length, 1); assert.doesNotMatch(p.last, /target/);
  p.wait(15); assert.match(p.last, /check your sugar again now/);
  p.say("sugar 96", "Yes"); assert.match(p.last, /no longer low/); assert.equal(p.chat.low, undefined); assert.match(p.notes.at(-1)!.text, /no longer low/);
});
test("62 alone, LO, and 3.2 without a unit also get help", () => {
  for (const lines of [["62", "Sugar"], ["sugar LO"], ["sugar 3.2"], ["sugar 62 before food"], ["BP 128/78 sugar 62"]]) assert.match(setUp().say(...lines).last, /3 teaspoons/, lines.join(" > "));
});
test("still low after taking sugar twice: hospital", () => {
  const p = setUp().say("sugar 62", "I took sugar", "Yes").wait(15).say("sugar 64"); assert.match(p.last, /again now/);
  p.say("I took sugar", "Yes").wait(15).say("sugar 63"); assert.match(p.last, /hospital or health centre now/); assert.match(p.notes.at(-1)!.text, /still low/);
});
test("the same low sent twice in a row does not jump ahead", () => assert.doesNotMatch(setUp().say("sugar 62", "sugar 62", "sugar 62").last, /hospital or health centre now/));
test("nobody who may not be able to swallow is told to take sugar", () => {
  for (const t of ["sugar 62 and cannot swallow", "sugar 60 she is unconscious", "sugar 55, having fits", "sugar 62, not waking"]) { const p = setUp().say(t); assert.match(p.last, /^Call 108 now[^]*give nothing by mouth/, t); assert.doesNotMatch(p.last, /teaspoons/, t); assert.equal(p.notes[0].level, "now"); }
});
test("no reply to a low: the message is repeated and the child is told", () => {
  const p = setUp().say("sugar 62"), n = p.notes.length; p.wait(5); assert.match(p.last, /3 teaspoons/); assert.match(p.notes[n].text, /have not replied/);
});
test("no reply to the recheck: the child is told", () => {
  const p = setUp().say("sugar 62", "I took sugar", "Yes").wait(21); assert.match(p.notes.at(-1)!.text, /have not sent a new reading/);
  assert.match(setUp().say("sugar 62", "I took sugar", "Yes").wait(15).say("I cannot check").last, /Do you still feel shaky/);
  assert.match(setUp().say("sugar 62", "I took sugar", "Yes").wait(15).say("I cannot check", "Not sure").last, /3 teaspoons of sugar again/);
});
test("very high BP asks about signs first", () => {
  const yes = setUp().say("BP 186/112"); assert.match(yes.last, /^Call 108 now if/); assert.deepEqual(yes.saved, []); yes.say("Yes"); assert.match(yes.last, /^Call 108 now\. Say: "My BP is 186\/112/); assert.doesNotMatch(yes.last, /Is this correct/); assert.equal(yes.notes.at(-1)!.level, "now");
  yes.say("I called 108"); assert.match(yes.last, /keep your phone near/);
  const no = setUp().say("BP 186/112", "No"); assert.match(no.last, /Call your doctor today/); assert.match(no.last, /Is that right/); no.say("Yes"); assert.equal(no.saved.length, 1); assert.equal(no.notes.at(-1)!.level, "today");
  const quiet = setUp().say("BP 186/112").wait(6); assert.match(quiet.notes.at(-1)!.text, /have not replied/);
});
test("low BP and very high sugar follow the same path", () => {
  assert.match(setUp().say("BP 86/54", "Yes").last, /call your doctor now/); assert.match(setUp().say("BP 86/54", "No").last, /Stand up slowly/);
  assert.match(setUp().say("sugar 312", "Yes").last, /^Go to hospital now/); assert.match(setUp().say("sugar HI", "No").last, /Call your doctor today/);
});
test("a wrong urgent number can be corrected, and silence is still followed up", () => {
  const p = setUp().say("sugar 62").wait(1).say("Wrong number"); assert.match(p.last, /correct number now/); assert.match(p.notes.at(-1)!.text, /last number was wrong/);
  const fixed = setUp().say("sugar 62", "Wrong number", "sugar 162 after food", "yes"); assert.deepEqual(fixed.saved.map(s => (s.reading as any).value), [162]); assert.match(fixed.last, /within your target/);
  const n = p.notes.length; p.wait(6); assert.equal(p.notes.length, n + 1);
});
test("an old reading is saved with its date and is never treated as an emergency now", () => {
  const p = setUp().say("BP 190/122 yesterday"); assert.match(p.last, /taken on 18 Dec/); assert.deepEqual(p.notes, []); p.say("Yes"); assert.equal(p.saved[0].takenOn, "2026-12-18"); assert.equal(p.saved[0].takenJustNow, false);
  assert.equal(setUp().say("sugar 62 12 Dec", "Before food", "yes").saved[0].takenOn, "2026-12-12");
  assert.match(setUp().say("BP 190/122 yesterday, chest pain now").last, /^Call 108 now/);
  const late = setUp().say("sugar 62", "Taken earlier", "Yesterday"); assert.match(late.last, /taken on 18 Dec/);
});
test("warning signs at any reading reach the child, but only after the parent agreed to share", () => {
  assert.equal(setUp().say("I have chest pain").notes[0].rule, "R0"); assert.deepEqual(new Phone().say("chest pain").notes, []); assert.deepEqual(setUp().say("STOP", "chest pain").notes, []);
});
test("high readings: doctor this week, or today or tomorrow", () => {
  assert.match(setUp().say("BP 168/96", "Yes").last, /^Please see your doctor this week/); assert.match(setUp().say("BP 158/112", "Yes").last, /^Please see your doctor today or tomorrow/);
  assert.deepEqual(setUp().say("BP 136/84", "Yes").notes, [], "one slightly high reading does not alert the child");
});
test("after an important message, yes is not taken as an answer to a question nobody saw", () => {
  const p = agree().say("BP 168/96", "Yes"); assert.doesNotMatch(p.last, /Has a doctor told you/); p.say("Yes"); assert.equal(p.chat.profile.bp, undefined); assert.match(p.last, /Has a doctor told you that you have hypertension/);
});
test("an unconfirmed reading is dropped after a day, and a late yes cannot save it", () => {
  const a = setUp().say("BP 128/78").wait(25 * 60); assert.deepEqual(a.chat.queue, []); a.say("Yes"); assert.deepEqual(a.saved, []);
  const b = setUp().say("BP 128/78"); b.t += 25 * 3600_000; b.say("Yes"); assert.deepEqual(b.saved, []);
});
test("HELP works everywhere and keeps the place", () => {
  const p = setUp().say("BP 128/78", "HELP"); assert.match(p.last, /BP 128\/78/); p.say("Yes"); assert.equal(p.saved.length, 1);
  assert.match(setUp().say("I need help").last, /Call 108 now if/); assert.match(setUp().say("Should I take more tablets?").last, /ask your doctor before you change any medicine/);
});
test("STOP, delete and start again", () => {
  const p = setUp().say("BP 128/78", "Yes", "stop please"); assert.match(p.last, /FamCare has stopped/); assert.deepEqual(p.buttons, ["Delete my readings", "Keep my readings"]);
  p.say("Delete my readings"); assert.equal(p.erased, false); p.say("No, keep"); assert.equal(p.erased, false); p.say("Yes"); assert.equal(p.erased, false, "a later yes must not delete");
  p.say("Delete my readings", "Yes, delete"); assert.equal(p.erased, true); assert.deepEqual(p.chat.profile, {}); p.say("BP 128/78", "yes"); assert.deepEqual(p.saved, []);
  p.say("START"); assert.match(p.last, /Do you agree/);
});
test("nothing is sent by a timer after STOP", () => { const p = setUp().say("sugar 62", "STOP"), n = p.notes.length, m = p.lines.length; p.wait(60); assert.equal(p.notes.length, n); assert.equal(p.lines.length, m); });

test("whatever is typed: no saving without both agreements and a yes, and nothing to the child before sharing", () => {
  const words = ["Hi", "I agree", "I do not agree", "Yes", "No", "Not sure", "BP 128/78", "BP 186/112", "sugar 62", "sugar 312 after food", "62", "Sugar", "BP", "Before food", "STOP", "START", "HELP", "VISIT", "28 Dec", "Yesterday", "Taken earlier", "Wrong number", "I took sugar", "I need help", "chest pain", "64", "Type 2", "Delete my readings", "Yes, delete", "I cannot check", "BP 150/90 yesterday", "hello there", "mmol/L", "sugar 7.8"];
  let seed = 11; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 1500; i++) {
    const p = new Phone(), path: string[] = [];
    for (let k = 0; k < 25; k++) {
      if (!rnd(6)) { p.wait([5, 15, 120, 1500][rnd(4)]); path.push("(wait)"); }
      const was = p.chat.step.at, w = words[rnd(words.length)], s = p.saved.length, n = p.notes.length, queue = JSON.stringify(p.chat.queue[0]?.reading), checked = (p.chat.step as any).checked; path.push(w); p.say(w);
      if (p.saved.length > s) { assert.ok(was === "confirm" && /^yes$|^i agree$/i.test(w) || was === "when" && checked, path.join(" > ")); assert.equal(JSON.stringify(p.saved.at(-1)!.reading), queue, path.join(" > ")); }
      if (["new", "agree-save", "agree-share", "stopped"].includes(was)) { assert.equal(p.saved.length <= s, true); assert.ok(p.notes.length <= n, path.join(" > ")); } // fewer is fine: deleting clears them
      if (p.chat.step.at === "stopped") assert.deepEqual(p.chat.queue, [], path.join(" > "));
      for (const b of p.buttons) assert.ok(b.length <= 20);
    }
  }
});
test("every message fits WhatsApp and avoids banned words", () => {
  const r = "sugar 110 mmol/L, before food", full = { bp: "yes", diabetes: "yes" } as const, name = "M".repeat(60);
  const all = [say.notOpen(), say.needInvite(), say.agreeSave(name, name), say.agreeShare(name), say.questionsFirst(), say.questionsFirstTold(name, name), say.ready(name, name, full), say.help(full), say.thanks(), say.fine(), say.unclear(full), say.declined(), say.stopped(name), say.stillStopped(), say.eraseCheck(), say.erased(), say.wrongPerson(), say.confirm(r), say.confirm(r, "12 Dec"), say.whichType(1), say.bottomMissing(1), say.food(), say.unit(), say.unitNotSure(), say.unlikely("x"), say.retype(), say.when(), say.whenUnclear(), say.whenNotSure(), say.saved(r), say.hba1cLater(), say.photoLater(), say.medicine(), say.visit(), say.visitCheck("x"), say.visitSaved("x", name), say.visitUnclear(), say.visitNone(), say.onTarget(r, "x"), say.checkTomorrow(r, "x", true), say.planVisit(r, "BP", 1, 2), say.doctorThisWeek(r), say.doctorTomorrow(r), say.askDoctorToCheck(r), say.closeToLow(r), say.afterLow(r), say.lowTwice(2), say.emergency(), say.needHelp(name), say.cannotCall(name), say.noted(), say.veryHighBp(r), say.veryHighBpSign(r), say.veryHighBpNoSign(r), say.lowBp(r), say.lowBpSign(r), say.lowBpNoSign(r), say.veryHighSugar(r), say.veryHighSugarSign(), say.veryHighSugarNoSign(r), say.lowSugar(r, true), say.lowSugarHospital(r), say.tookSugar(), say.recheck(), say.stillUnwell(), say.takeSugarAgain(), say.stayWithSomeone(name), say.retypeUrgent(), say.byMistake(), say.anySigns(), say.noSigns(full), say.distress(), say.whichTypeLow(62), say.whose(name), say.notTheirs(), say.savedOld(r, "12 Dec", true), say.lowSugar(r, true, true), say.toldCheck(name, { bp: "yes" }), say.toldCheck(name, { bp: "no", diabetes: "yes", diabetesType: "2", insulin: "yes", kidneyHeart: "no", age: 64 }), say.toldWrong(), say.remindReading(name, name, full), say.remindVisit(name, "x"), say.remindersOff(), say.remindersOn(), say.photoReading(), say.photoRead(), say.photoUnclear(), say.reportCheck({ date: "2026-12-12", tests: [{ test: "hba1c", value: 7.2, unit: "%", range: "4.0-5.6", outside: true }] }, "12 Dec"), say.reportSaved(name), say.reportWrong(), say.remindHba1c(name, "x"), say.tamilSoon(name), say.welcome(), say.langAsk(), say.langSaved("ta"), say.langSaved("en"), say.reportUnclear(), say.kept(), say.hi(name), say.hi(name, true), say.askBp(), say.askSugar(), say.askReport(), say.retypeDropped(), say.oldButton()];
  const source = readFileSync(new URL(import.meta.url), "utf8"); for (const key of Object.keys(say)) assert.ok(source.includes(`say.${key}(`), `say.${key} is not checked here`);
  for (const m of all) { assert.ok(m.text.length <= 1024, m.text); assert.ok((m.buttons ?? []).length <= 3); for (const b of m.buttons ?? []) assert.ok(b.length <= 20, b); assert.doesNotMatch(m.text, /\b(danger|dangerous|crisis|healthy|normal|safe|amma)\b/i); }
  for (const f of Object.values(tell)) assert.doesNotMatch((f as any)("Mom", "x", 1, 2), /\b(danger|dangerous|crisis|healthy|normal|safe)\b/i);
});

const view = (p: Phone): any => childView(p.chat, p.saved, p.notes, new Date(p.t));
test("the child's page shows nothing about health before sharing is agreed, or after STOP", () => {
  for (const p of [new Phone(), new Phone().say("Hi", "I agree", "BP 190/122"), setUp().say("sugar 62", "STOP")]) assert.deepEqual(Object.keys(view(p)).sort(), ["child", "parent", "today", "view"]);
});
test("the child's page shows confirmed readings, targets, the visit and what to do", () => {
  const first = setUp().say("sugar 62"); assert.equal(view(first).view, "first"); assert.equal(view(first).notes[0].level, "now"); assert.deepEqual(view(first).readings, []);
  const p = setUp().say("BP 126/78", "Yes", "28 Dec", "Yes", "BP 136/84", "Yes", "sugar 7.8 mmol/L before food", "Yes", "sugar HI", "No", "Yes"), v = view(p);
  assert.deepEqual(v.readings.map((r: any) => r.result), ["Within target (under 130/80)", "Above target (under 130/80)", "Above target (80 to 130)", "Very high"]);
  assert.deepEqual(v.readings.map((r: any) => r.nudge), [-13, 0, 0, 0]); assert.equal(v.readings[2].value, 141); assert.match(v.readings[2].shown, /7.8 mmol\/L/); assert.equal(v.readings[3].value, undefined);
  assert.deepEqual(v.visit, { date: "2026-12-28", days: 9 }); assert.equal(v.stale, false);
  p.wait(30 * 1440); assert.equal(view(p).stale, false); p.wait(6 * 1440); assert.equal(view(p).stale, true); assert.equal(view(p).visit, null); assert.deepEqual(view(p).notes, []);
});
test("without health answers the child's page shows no target or verdict", () => {
  const v = view(setUp("Not sure", "Not sure", "Not sure", "Not sure").say("BP 136/84", "Yes")); assert.deepEqual(v.targets, {}); assert.equal(v.readings[0].result, "");
});

test("what the child told us is checked with the parent once, and only saved after their yes", () => {
  const told = (t: object) => new Phone("Meena", "Arun", start, t).say("Hi", "I agree", "I agree");
  const p = told({ bp: "yes", diabetes: "no" });
  assert.match(p.last, /Arun \(who added you to FamCare\) told us:\n\nHypertension \(BP\): Yes\nDiabetes \(sugar\): No\n\nIs that right\?/); assert.deepEqual(p.buttons, ["Yes, that's right", "Something is wrong"]);
  assert.equal(p.chat.profile.bp, undefined);
  p.say("Yes, that's right"); assert.equal(p.chat.profile.bp, "yes"); assert.equal(p.chat.profile.diabetes, "no");
  assert.match(p.last, /hypertension, or borderline/); // the details are still hers to give
  p.say("Hypertension", "No", "64"); assert.match(p.last, /You are all set/); assert.doesNotMatch(p.last, /sugar 110/);

  const wrong = told({ bp: "yes", diabetes: "yes" }).say("Something is wrong");
  assert.match(wrong.last, /Let us ask you instead/); assert.match(wrong.last, /Has a doctor told you that you have hypertension/); assert.equal(wrong.chat.profile.bp, undefined);
  assert.match(told({ diabetes: "yes" }).say("Not sure").last, /Let us ask you instead/);

  // "Check with my parents" for both: no check, the usual questions.
  assert.match(told({}).last, /Has a doctor told you that you have hypertension/);
  // Only what the child answered is shown.
  assert.doesNotMatch(told({ bp: "no" }).last, /Diabetes/);
  // Urgent help still comes first, and a reading is still taken at this step.
  assert.match(told({ bp: "yes" }).say("sugar 52").last, /\b52\b/);
  assert.equal(told({ bp: "yes" }).say("BP 128/78", "Yes").saved.length, 1);
  // Anything else asks again.
  assert.match(told({ bp: "yes" }).say("hmm").last, /Arun \(who added you to FamCare\) told us/);
});

test("the language the child chose is saved, Mom is told Tamil is coming, and LANGUAGE changes it", () => {
  const setup = ["Hi", "I agree", "I agree", "Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64"];
  const ta = new Phone("Meena", "Arun", start, undefined, "ta").say(...setup);
  assert.equal(ta.chat.lang, "ta"); assert.match(ta.last, /Arun chose Tamil \(தமிழ்\) for you\. Tamil messages are coming soon/);
  assert.doesNotMatch(new Phone("Meena", "Arun", start).say(...setup).last, /Tamil/);
  assert.doesNotMatch(new Phone("Meena", "Arun", start, undefined, "en").say(...setup).last, /Tamil/);
  const p = new Phone("Meena", "Arun", start, undefined, "ta").say(...setup, "LANGUAGE");
  assert.deepEqual(p.buttons, ["English", "Tamil (தமிழ்)"]);
  p.say("English"); assert.equal(p.chat.lang, "en"); assert.match(p.last, /We will write in English/);
  p.say("language", "Tamil (தமிழ்)"); assert.equal(p.chat.lang, "ta");
  p.say("language", "hmm"); assert.match(p.last, /Which language/);
  p.say("BP 128/78", "Yes"); assert.equal(p.saved.length, 1);
  // Not before Mom has agreed: the agreement comes first.
  assert.match(new Phone("Meena", "Arun", start).say("Hi", "LANGUAGE").last, /Do you agree to us saving/);
  // Mid-setup it picks the questions back up.
  assert.match(new Phone("Meena", "Arun", start).say("Hi", "I agree", "I agree", "LANGUAGE", "Tamil").last, /Has a doctor told you that you have hypertension/);
});

test("asking to delete while FamCare is running, then No, keep: nothing stops", () => {
  const p = setUp().say("BP 128/78", "Yes", "Not booked yet", "Delete my readings");
  assert.deepEqual(p.buttons, ["Yes, delete", "No, keep"]);
  p.say("No, keep"); assert.equal(p.erased, false); assert.match(p.last, /kept everything/); assert.doesNotMatch(p.last, /stopped/i);
  p.say("BP 130/80", "Yes"); assert.equal(p.saved.length, 2, "readings are still saved afterwards");
});

test("a thank-you gets 'You are welcome'; a greeting or a stray yes keeps the usual reply", () => {
  assert.match(setUp().say("BP 128/78", "Yes", "Not booked yet", "Thank you").last, /^You are welcome\. Take care\.$/);
  assert.doesNotMatch(setUp().say("BP 128/78", "Yes", "Not booked yet", "Hi").last, /You are welcome/);
});

test("fixes 29 Dec: a low BP with a date is kept, New Year dates, one date for the whole message", () => {
  const p = setUp(); p.say("BP 95/65 yesterday"); assert.match(p.last, /95\/65/); assert.match(p.last, /taken on/);
  const q = setUp(); q.say("BP 86/54 on 12/12"); assert.match(q.last, /86\/54/); assert.doesNotMatch(q.last, /misread/);
  const r = setUp(); r.say("BP 128/78 sugar 140 fasting on 25 Dec"); assert.match(r.last, /When was it taken/); r.say("18 Dec");
  assert.match(r.all ?? r.last, /taken on 18 Dec/); r.say("Yes"); assert.doesNotMatch(r.last, /taken just now/);
  const s = setUp(); s.say("BP 128/78 on 31 Feb"); assert.match(s.last, /When was it taken/);
  const t = setUp(); t.say("BP 128/78 on 25 Dec", "BP 130/80 on 26 Dec", "18 Dec", "Yes"); assert.doesNotMatch(t.last, /128\/78/);
});
test("after STOP, keeping the readings, START and agreeing again, the parent is told they are all set", () => {
  const p = setUp().say("STOP", "Keep my readings", "START", "I agree", "I agree"); assert.match(p.last, /You are all set/);
});
test("a high BP with a number date keeps the BP; a sugar sent next does not steal the BP's date question", () => {
  const p = setUp(); p.say("BP 172/112 on 2/11"); assert.match(p.all ?? p.last, /172\/112/); assert.doesNotMatch(p.last, /misread/);
  const q = setUp(); q.say("BP 142/100 on 2/1"); assert.doesNotMatch(q.last, /misread/);
  const r = setUp(); r.say("BP 128/78 on 25 Dec", "sugar 110 fasting"); assert.match(r.last, /When was it taken/); r.say("Yesterday");
  assert.match(r.last, /BP 128\/78, taken on/); r.say("Yes", "Yes"); assert.equal(r.saved.length, 2);
  const bp = r.saved.find(x => x.reading.type === "bp"), sugar = r.saved.find(x => x.reading.type === "sugar");
  assert.notEqual(bp?.takenOn, sugar?.takenOn); // the BP gets yesterday; the sugar, typed without a date, is today
});
