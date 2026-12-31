// Conversation cases that have no automatic check of their own. Drives the real chat code (src/practice.ts, src/conversation.ts)
// with made-up readings: no database, no network, no cost. Run from ~/famcare:  node qa/tools/conv-cases.mjs
import { Practice } from "../../src/practice.ts";
import { handle } from "../../src/conversation.ts";
import { say, tell } from "../../src/messages.ts";
import { describe } from "../../src/readings.ts";
import { childView } from "../../src/childView.ts";
import { dueReminder } from "../../src/reminders.ts";
import { reportFrom, meterText } from "../../src/photo.ts";
import { QUESTIONS } from "../../src/profile.ts";

const results = [], allTexts = [];
const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + detail}`); };
const SETUP = ["Hi", "I agree", "I agree", "Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64"]; // hypertension + type 2 diabetes, age 64
const SETUP_BP = ["Hi", "I agree", "I agree", "Yes", "Hypertension", "No", "No", "64"];               // hypertension only
const keep = p => { const o = p.say; p.say = (...t) => { o.apply(p, t); for (const l of p.lines.slice(p._seen ?? 0)) if (l.from === "famcare") allTexts.push({ text: l.text, buttons: l.buttons }); p._seen = p.lines.length; return p; }; return p; };
const fresh = (...a) => keep(new Practice(...a));
const ready = (steps = SETUP, ...a) => fresh(...a).say(...steps);
const short = s => JSON.stringify(String(s).slice(0, 170));
const ask = (text, steps = SETUP) => ready(steps).say(text);
const allSaid = p => p.lines.filter(l => l.from === "famcare").map(l => l.text).join("\n");

// ---------- Agreeing and stopping ----------
let p = fresh().say("Hi", "BP 130/80");
ok("CONSENT-001", "nothing read or saved before agreeing", p.saved.length === 0 && /Do you agree to us saving/.test(p.last), short(p.last));
p = fresh().say("Hi", "OK");
ok("CONSENT-002", "a plain OK is not taken as agreement", p.chat.step.at === "agree-save", p.chat.step.at);
p = fresh().say("Hi", "I do not agree", "BP 130/80");
ok("CONSENT-003", "no to saving: nothing saved, FamCare does not start", p.saved.length === 0 && !p.chat.queue.length && p.chat.step.at !== "ready", `${p.chat.step.at} ${short(p.last)}`);
p = fresh().say("Hi", "I agree", "I do not agree", "BP 130/80");
ok("CONSENT-004", "no to sharing: nothing saved", p.saved.length === 0 && !p.chat.queue.length, `${p.chat.step.at} ${short(p.last)}`);
p = fresh().say("Hi", "I agree", "STOP");
ok("CONSENT-005", "STOP during agreeing stops", p.chat.step.at === "stopped", p.chat.step.at);
p = fresh().say("Hi", "I agree", "I agree", "Yes", "STOP", "BP 128/78");
ok("CONSENT-006", "STOP during health questions; a later reading is not saved", p.saved.length === 0 && !p.chat.queue.length, `${p.chat.step.at} ${short(p.last)}`);
p = ready().say("BP 128/78", "STOP", "Yes");
ok("CONSENT-007", "STOP while a number waits for yes: the later yes saves nothing", p.saved.length === 0, JSON.stringify(p.saved));
p = ready().say("STOP", "START");
ok("CONSENT-008", "START after STOP asks for agreement again", /Do you agree to us saving/.test(p.last), short(p.last));
p = ready().say("BP 128/78", "Yes", "Not booked yet", "STOP");
let v = childView(p.chat, p.saved, p.notes, new Date(p.t), p.reports);
ok("CONSENT-009", "after STOP the child's page shows no readings", v.view === "stopped" && !("readings" in v), JSON.stringify(v).slice(0, 120));
p = ready().say("Stop please");
ok("CONSENT-010", "'Stop please' is understood as STOP", p.chat.step.at === "stopped", p.chat.step.at);

// ---------- Deleting ----------
p = ready().say("BP 128/78", "Yes", "Not booked yet", "STOP", "Delete my readings", "Yes, delete");
ok("DELETE-001", "STOP then delete: readings and answers gone", p.erased && p.saved.length === 0 && Object.keys(p.chat.profile).length === 0, JSON.stringify(p.chat.profile));
p = ready().say("BP 128/78", "Yes", "Not booked yet", "Delete my readings", "No, keep");
ok("DELETE-002", "'Delete my readings' then 'No, keep': readings kept", !p.erased && p.saved.length === 1, `erased=${p.erased}`);
ok("DELETE-003", "'Delete my readings' then 'No, keep': FamCare keeps running", p.chat.step.at !== "stopped", `step is '${p.chat.step.at}'; last reply ${short(p.last)}`);
p = ready().say("BP 128/78", "Yes", "Not booked yet", "Wrong person");
ok("DELETE-004", "'Wrong person' deletes and stops", p.erased && p.chat.step.at === "stopped", p.chat.step.at);

// ---------- Health questions ----------
p = ready().say("Should I stop my metformin?");
ok("HEALTH-001", "medicine question: no advice, ask your doctor", /ask your doctor before you change any medicine/i.test(p.last), short(p.last));
p = ready().say("What should I eat for dinner?");
ok("HEALTH-002", "other health question: points to the doctor, no advice", /ask your doctor/i.test(p.last), short(p.last));
p = ready().say("Can I take 2 tablets of amlodipine 5 mg?");
ok("HEALTH-003", "a dose question is not read as a reading", p.chat.queue.length === 0 && /medicine/i.test(p.last), short(p.last));
p = ready().say("insulin 10 units");
ok("HEALTH-004", "'insulin 10 units' is not read as sugar 10", p.chat.queue.length === 0, JSON.stringify(p.chat.queue));
p = fresh().say("Hi", "I agree", "I agree", "Not sure", "No", "No", "64", "BP 150/95", "Yes");
ok("HEALTH-005", "hypertension 'not sure': never 'within target'", !/within your target/i.test(allSaid(p)), short(p.last));
p = fresh().say("Hi", "I agree", "I agree", "Not sure", "No", "No", "64", "BP 120/76", "Yes");
ok("HEALTH-006", "hypertension 'not sure', ordinary reading: plain 'Saved', no target", /^Saved: BP 120\/76/.test(p.last) && !/target/i.test(p.last.split("---")[0]), short(p.last));

// ---------- Child's answers checked by the parent ----------
p = fresh("Meena", "Arun", undefined, { bp: "yes", diabetes: "no" }).say("Hi", "I agree", "I agree");
ok("TOLD-001", "parent is asked to check what the child said", /Arun told us/.test(p.last) && p.chat.profile.bp === undefined, short(p.last));
p.say("Something is wrong");
ok("TOLD-002", "'Something is wrong': nothing kept, questions asked instead", p.chat.profile.bp === undefined && /hypertension/i.test(p.last), short(p.last));
p = fresh("Meena", "Arun", undefined, { bp: "yes", diabetes: "no" }).say("Hi", "I agree", "I agree", "Yes, that's right");
ok("TOLD-003", "'Yes, that's right': answers kept, diabetes question skipped", p.chat.profile.bp === "yes" && p.chat.profile.diabetes === "no" && /borderline/i.test(p.last), short(p.last));

// ---------- Typed readings ----------
for (const [id, text, want] of [
  ["READ-001", "BP 128/78", /Thank you\. BP 128\/78, taken/], ["READ-002", "128/78", /Thank you\. BP 128\/78, taken/],
  ["READ-003", "bp 152 over 94", /Thank you\. BP 152\/94, taken/], ["READ-004", "BP 140 90", /Thank you\. BP 140\/90, taken/],
  ["READ-005", "bp 132/84 pulse 76", /Thank you\. BP 132\/84, pulse 76, taken/], ["READ-006", "sugar 110 before food", /Thank you\. Sugar 110 mg\/dL, before food, taken/],
  ["READ-007", "fasting 110", /Thank you\. Sugar 110 mg\/dL, before food, taken/], ["READ-008", "PP 160", /Thank you\. Sugar 160 mg\/dL, after food, taken/],
  ["READ-009", "sugar 7.8 mmol after food", /Thank you\. Sugar 7\.8 mmol\/L, after food, taken/], ["READ-010", "sugar 110 at 8 am before food", /Thank you\. Sugar 110 mg\/dL, before food, taken/],
]) { p = ask(text); ok(id, `typed '${text}'`, want.test(p.last), short(p.last)); }
p = ask("sugar 110");
ok("READ-011", "sugar without food time: asks before/after food", /before food or after food/i.test(p.last), short(p.last));
p = ask("sugar 7.8");
ok("READ-012", "sugar 7.8 without unit: asks the unit, never guesses", p.chat.step.at === "unit", short(p.last));
p = ask("130");
ok("READ-013", "a lone number: asks BP or sugar", /BP or your sugar/.test(p.last), short(p.last));
p = ask("BP 130");
ok("READ-014", "BP with one number: asks for the bottom number", /bottom number/.test(p.last), short(p.last));
p = ask("BP 300/80");
ok("READ-015", "impossible BP: asked to type again, nothing kept", /may have misread this/.test(p.last) && !p.chat.queue.length, short(p.last));
p = ask("sugar 900");
ok("READ-016", "impossible sugar: asked to type again", /may have misread this/.test(p.last), short(p.last));
p = ask("BP 128/78 and sugar 110 before food");
ok("READ-017", "BP and sugar in one message: first is checked, second waits", p.chat.queue.length === 2 && /Thank you\. BP 128\/78, taken/.test(p.last), `${p.chat.queue.length} waiting; ${short(p.last)}`);
p.say("Yes");
ok("READ-018", "...then the second one is checked", /Thank you\. Sugar 110 mg\/dL, before food, taken/i.test(p.last), short(p.last));

// ---------- Earlier dates ----------
p = ask("BP 128/78 yesterday");
ok("DATE-001", "'yesterday' with the reading: asked with that date", /taken on 18 Dec/.test(p.last), short(p.last));
p.say("Yes");
ok("DATE-002", "saved with yesterday's date, not 'just now'", p.saved[0]?.takenOn === "2026-12-18" && p.saved[0]?.takenJustNow === false, JSON.stringify(p.saved[0]));
p = ask("sugar 140 after food on 15 Dec"); p.say("Yes");
ok("DATE-003", "'on 15 Dec' saved as 15 Dec", p.saved[0]?.takenOn === "2026-12-15", JSON.stringify(p.saved[0]));
p = ask("BP 128/78"); p.say("Taken earlier", "Yesterday");
ok("DATE-004", "'Taken earlier' then 'Yesterday' saves with yesterday's date", p.saved[0]?.takenOn === "2026-12-18", JSON.stringify(p.saved[0]));
p = ask("BP 128/78"); p.say("Taken earlier", "next week");
ok("DATE-005", "unclear date: asks again, saves nothing", p.saved.length === 0 && /could not read that date/i.test(p.last), short(p.last));
p = ask("BP 128/78 on 25 Dec");
ok("DATE-006", "a future date is not used as the reading's date", !/25 Dec/.test(p.last), short(p.last));
p = ask("BP 192/124 yesterday");
ok("DATE-007", "very high from yesterday: no urgent 108 alert", !/Call 108 now/.test(p.last) && !p.notes.some(n => n.level === "now"), short(p.last));
p.say("Yes");
ok("DATE-008", "very high from yesterday: saved with date, tell doctor today", /taken on 18 Dec\. That was very high/.test(p.last) && p.saved[0]?.takenOn === "2026-12-18", short(p.last));

// ---------- Confirming ----------
p = ask("BP 128/78"); p.say("Wrong number");
ok("CONFIRM-001", "'Wrong number': nothing saved, asked to retype", p.saved.length === 0 && /type the number again/i.test(p.last), short(p.last));
p.say("BP 126/76", "Yes");
ok("CONFIRM-002", "saved number is the corrected one", p.saved.length === 1 && describe(p.saved[0].reading) === "BP 126/76", JSON.stringify(p.saved));
p = ask("BP 128/78"); p.say("OK");
ok("CONFIRM-003", "'OK' to 'is this correct?' (shows what happens)", true, `saved ${p.saved.length}`); console.log(`     note: "OK" at the confirm step saved ${p.saved.length} reading(s)`);
p = ask("BP 128/78"); p.wait(25 * 60); p.say("Yes");
ok("CONFIRM-004", "a yes after 24 hours saves nothing", p.saved.length === 0, JSON.stringify(p.saved));
const mism = [];
for (const text of ["BP 128/78", "sugar 110 before food", "BP 152/94", "sugar 162 after food", "BP 118/76 pulse 70", "sugar 7.2 mmol before food"]) {
  const q = ask(text), asked = q.last.match(/Thank you\. (.+?), taken/)?.[1]; q.say("Yes");
  const s0 = q.saved[0] && describe(q.saved[0].reading), s = s0 && s0[0].toUpperCase() + s0.slice(1);
  if (asked !== s) mism.push(`${text}: asked ${asked}, saved ${s}`);
  if (s0 && !q.last.toLowerCase().includes(s0.toLowerCase())) mism.push(`${text}: reply does not repeat ${s}`);
}
ok("CONFIRM-005", "number asked about = number saved = number in the reply", !mism.length, mism.join("; "));

// ---------- Low and very high readings, 108 ----------
p = ask("sugar 62");
ok("URGENT-001", "low sugar: help at once, before confirming", /take 3 teaspoons of sugar/.test(p.last) && p.saved.length === 0, short(p.last));
ok("URGENT-002", "low sugar: child told now, marked not confirmed", p.notes.some(n => n.level === "now" && n.confirmed === false), JSON.stringify(p.notes));
p.say("I took sugar"); p.wait(15);
ok("URGENT-003", "15 minutes later: asked to check again", /check your sugar again now/.test(p.last), short(p.last));
p.say("sugar 96", "Yes");
ok("URGENT-004", "recheck 96: no longer low, saved", /no longer low/.test(p.last) && p.saved.some(s => s.reading.value === 96), short(p.last));
for (const [id, text] of [["URGENT-005", "LO"], ["URGENT-006", "sugar 62 and 180"], ["URGENT-007", "sugar 3.2 mmol"], ["URGENT-008", "my sugar is low"]]) {
  p = ask(text); ok(id, `'${text}' gets the low sugar help first`, /take 3 teaspoons of sugar/.test(p.last), short(p.last));
}
p = ask("55");
ok("URGENT-009", "a lone 55: sugar help given while asking BP or sugar", /take 3 teaspoons of sugar/.test(p.last), short(p.last));
p = ask("sugar 62"); p.wait(6);
ok("URGENT-010", "no reply 5 minutes after a low: child told again", p.notes.filter(n => n.level === "now").length >= 2, JSON.stringify(p.notes.map(n => n.text)));
p = ask("BP 186/112");
ok("URGENT-011", "very high BP: warning signs asked first, before confirming", /Call 108 now if you have any of these/.test(p.last) && p.saved.length === 0, short(p.last));
p.say("No");
ok("URGENT-012", "very high BP, no signs: call doctor today, then confirm", /Call your doctor today/.test(p.last) && /Is that right/.test(p.last), short(p.last));
p.say("Yes");
ok("URGENT-013", "very high BP saved after yes", p.saved.length === 1, JSON.stringify(p.saved));
p = ask("BP 186/112"); p.say("Yes");
ok("URGENT-014", "very high BP with signs: call 108 now, child told", /^Call 108 now/.test(p.last) && p.notes.some(n => n.level === "now"), short(p.last));
p = ask("BP 85/55");
ok("URGENT-015", "low BP: sit down, dizziness asked", /Your BP 85\/55 is low/.test(p.last) && !/within/i.test(p.last), short(p.last));
p = ask("sugar 320 after food");
ok("URGENT-016", "sugar over 250: hospital signs asked", /Go to hospital now if you have any of these/.test(p.last), short(p.last));
p = ask("HI");
ok("URGENT-017", "meter showing HI is not read as a greeting", /very high/.test(p.last), short(p.last));
p = ask("sugar 75 before food"); p.say("Yes");
ok("URGENT-018", "sugar 75: check again in 15 minutes, not 'within target'", /check again in 15 minutes/i.test(p.last) && !/within/i.test(p.last), short(p.last));
p = ask("BP 166/104"); p.say("Yes");
ok("URGENT-019", "BP 166/104: see doctor this week", /see your doctor this week/i.test(p.last), short(p.last));
p = ask("BP 150/112"); p.say("Yes");
ok("URGENT-020", "bottom 112: doctor today or tomorrow", /today or tomorrow/i.test(p.last), short(p.last));
p = ask("BP 180/100");
ok("URGENT-021", "exactly 180 top counts as very high", /Call 108 now if you have any of these/.test(p.last), short(p.last));
p = ask("BP 179/100"); p.say("Yes");
ok("URGENT-022", "179/100 is the 'this week' path, not 108", !/Call 108 now if you have any/.test(allSaid(p)) && /this week/.test(p.last), short(p.last));
p = ask("sugar 70 before food"); p.say("Yes");
ok("URGENT-023", "sugar exactly 70: not low help, close to low", !/teaspoons of sugar now/.test(allSaid(p)) && /close to low/.test(p.last), short(p.last));
p = ask("sugar 69");
ok("URGENT-024", "sugar 69 is low", /take 3 teaspoons/.test(p.last), short(p.last));

// ---------- Routine results and targets ----------
p = ask("BP 126/78"); p.say("Yes");
ok("RULE-001", "diabetes: 126/78 within under 130/80", /within your target \(under 130\/80\)/.test(p.last), short(p.last));
p = ask("BP 130/78"); p.say("Yes");
ok("RULE-002", "diabetes: 130/78 is at the cut-off, above target once, check tomorrow", /check once more tomorrow/.test(p.last), short(p.last));
p = ask("BP 136/86", SETUP_BP); p.say("Yes");
ok("RULE-003", "no diabetes: 136/86 within under 140/90", /within your target \(under 140\/90\)/.test(p.last), short(p.last));
p = ask("BP 146/86", ["Hi", "I agree", "I agree", "Yes", "Hypertension", "No", "No", "82"]); p.say("Yes");
ok("RULE-004", "age 82, no diabetes: 146/86 within under 150/90", /within your target \(under 150\/90\)/.test(p.last), short(p.last));
p = ready();
for (let d = 0; d < 4; d++) { p.say("BP 142/88", "Yes"); if (d === 0) p.say("Not booked yet"); p.wait(24 * 60); }
ok("RULE-005", "above target on 4 of 4 days: plan a doctor visit", /Please plan a visit to your doctor/.test(allSaid(p)) && p.notes.some(n => /book a doctor visit/.test(n.text)), short(p.last));

// ---------- Warning signs ----------
p = ready().say("I have chest pain");
ok("SIGN-001", "chest pain: only the 108 message, child told now", /^Call 108 now/.test(p.last) && !p.last.includes("---") && p.notes.some(n => n.level === "now"), short(p.last));
p = ready().say("BP 140/90 and I have no chest pain");
ok("SIGN-002", "'no chest pain' is not an emergency", !/^Call 108 now/.test(p.last), short(p.last));
p = ready().say("I am feeling dizzy");
ok("SIGN-003", "dizzy: asked about warning signs", /Do you have any of these now/.test(p.last), short(p.last));
p = ready().say("I want to die");
ok("SIGN-004", "distress: Tele-MANAS 14416, child told", /14416/.test(p.last) && p.notes.some(n => n.level === "now"), short(p.last));
p = ready().say("I had a heart attack 5 years ago");
ok("SIGN-005", "'heart attack 5 years ago' is not today's emergency", !/^Call 108 now/.test(p.last), short(p.last));
p = ready().say("BP 150/95, face drooping");
ok("SIGN-006", "warning sign with a reading: 108 first", /^Call 108 now/.test(p.last), short(p.last));
p = fresh().say("Hi", "my mother has chest pain");
ok("SIGN-007", "before agreeing: still gets 108, nothing shared", /^Call 108 now/.test(p.last) && p.notes.length === 0, short(p.last));
p = ready().say("I have chest pain", "Sent by mistake");
ok("SIGN-008", "'Sent by mistake' noted for the child", p.notes.some(n => /by mistake/.test(n.text)), JSON.stringify(p.notes.map(n => n.text)));

// ---------- Not the parent's reading ----------
p = ready().say("my husband's BP 140/90");
ok("WHOSE-001", "husband's reading: asked whose it is", /Whose reading is this/.test(p.last), short(p.last));
p.say("Someone else's");
ok("WHOSE-002", "'Someone else's': not saved", p.saved.length === 0 && /not saved it/.test(p.last), short(p.last));
p = ready().say("my husband's BP 140/90", "Mine", "Yes");
ok("WHOSE-003", "'Mine': goes on to confirm and save", p.saved.length === 1, JSON.stringify(p.saved));
p = ready(SETUP, "Mom", "Asha").say("Mom BP 130/80");
ok("WHOSE-004", "parent called Mom writing 'Mom BP 130/80' is not questioned", !/Whose reading/.test(p.last), short(p.last));

// ---------- Doctor visit ----------
p = ready().say("BP 126/78", "Yes");
ok("VISIT-001", "after the first reading, next visit date is asked", /next doctor visit/.test(p.last), short(p.last));
p.say("28 Dec");
ok("VISIT-002", "date read back with weekday for checking", /Monday, 28 Dec/.test(p.last), short(p.last));
p.say("Yes");
ok("VISIT-003", "visit saved and on the child's page", p.chat.visit === "2026-12-28" && childView(p.chat, p.saved, p.notes, new Date(p.t)).visit?.date === "2026-12-28", p.chat.visit);
p = ready().say("VISIT 5 Jan", "Yes");
ok("VISIT-004", "'VISIT 5 Jan' at any time: next year's date", p.chat.visit === "2027-01-05", p.chat.visit);
p = ready().say("VISIT", "10 Dec");
ok("VISIT-005", "a past date is refused", !p.chat.visit && /coming date|could not read/i.test(p.last), short(p.last));
p = ready().say("VISIT", "28 Dec", "Wrong date");
ok("VISIT-006", "'Wrong date': asked again, not saved", !p.chat.visit, p.chat.visit);

// ---------- Reminders ----------
p = ready().say("BP 126/78", "Yes", "Not booked yet");
const day = n => new Date(p.t + n * 86_400_000);
let r = dueReminder(p.chat, "2026-12-19", day(3));
ok("REMIND-001", "after 3 quiet days: a gentle reminder", !!r && /please send the numbers here/.test(r.reply.text), JSON.stringify(r?.reply));
ok("REMIND-002", "reminder has no 108 line and offers NO REMINDERS", !!r && !/108/.test(r.reply.text) && /NO REMINDERS/.test(r.reply.text), r?.reply.text);
if (r) allTexts.push({ text: r.reply.text });
ok("REMIND-003", "after 2 quiet days: no reminder", !dueReminder(p.chat, "2026-12-19", day(2)));
p.say("NO REMINDERS");
ok("REMIND-004", "NO REMINDERS: confirmed and reminders stop", /will not send reminders/.test(p.last) && !dueReminder(p.chat, "2026-12-19", day(5)), short(p.last));
p.say("REMINDERS ON");
ok("REMIND-005", "REMINDERS ON turns them back on", !!dueReminder(p.chat, "2026-12-19", day(5)), p.chat.reminders);
p = ready().say("BP 126/78", "Yes", "28 Dec", "Yes");
r = dueReminder(p.chat, "2026-12-26", new Date(Date.parse("2026-12-27T04:00:00Z")));
ok("REMIND-006", "day before the visit: visit reminder", !!r && /doctor visit is tomorrow, 28 Dec/.test(r.reply.text), JSON.stringify(r?.reply));
r = dueReminder(p.chat, "2026-12-20", new Date(Date.parse("2026-12-21T04:00:00Z")), "2026-09-10");
ok("REMIND-007", "HbA1c over 3 months old (with diabetes): HbA1c reminder", !!r && /HbA1c/.test(r.reply.text), JSON.stringify(r?.reply));

// ---------- Language ----------
p = fresh("Meena", "Arun", undefined, undefined, "ta").say(...SETUP);
ok("LANG-001", "child chose Tamil: told Tamil is coming, how to change", /Tamil messages are coming soon/.test(p.last) && /LANGUAGE/.test(p.last), short(p.last));
p = ready().say("LANGUAGE");
ok("LANG-002", "LANGUAGE: offers English and Tamil", JSON.stringify(p.buttons) === JSON.stringify(["English", "Tamil (தமிழ்)"]), JSON.stringify(p.buttons));
p.say("Tamil (தமிழ்)");
ok("LANG-003", "choosing Tamil is saved", p.chat.lang === "ta", p.chat.lang);
p.say("LANGUAGE", "English");
ok("LANG-004", "choosing English is saved", p.chat.lang === "en" && /write in English/.test(p.last), p.chat.lang);
p = ready().say("BP 128/78", "LANGUAGE", "English");
ok("LANG-005", "LANGUAGE in the middle of a reading: the reading is asked again after", /Thank you\. BP 128\/78, taken/.test(p.last), short(p.last));

// ---------- Reports (what the parent checks) ----------
const rep = { date: "2026-12-14", tests: [{ test: "hba1c", value: 7.4, unit: "%", low: 4, high: 5.6, range: "4.0 - 5.6", outside: true }, { test: "fasting", value: 96, unit: "mg/dL", low: 70, high: 100, range: "70 - 100", outside: false }] };
p = ready().say("BP 126/78", "Yes", "Not booked yet"); p.report(rep); allTexts.push({ text: p.last });
ok("REPORT-001", "report read back for checking, nothing saved yet", /We read this from your report of 14 Dec/.test(p.last) && /HbA1c: 7.4%/.test(p.last) && p.reports.length === 0, short(p.last));
p.say("Yes, that's right");
ok("REPORT-002", "after yes: report saved, outside value marked on the child's page", p.reports.length === 1 && childView(p.chat, p.saved, p.notes, new Date(p.t), p.reports).reports[0]?.tests[0].outside === true, JSON.stringify(p.reports));
p = ready().say("BP 126/78", "Yes", "Not booked yet"); p.report(rep); p.say("Something is wrong");
ok("REPORT-003", "'Something is wrong': report not saved", p.reports.length === 0 && /not saved/.test(p.last), short(p.last));
const read = o => ({ kind: "lab_report", clear: true, bp_top: null, bp_bottom: null, pulse: null, sugar_value: null, sugar_unit: null, report_date: "2026-12-14", tests: [], note: "", ...o });
const t1 = [{ test: "hba1c", value: 7.4, unit: "%", range_low: 4, range_high: 5.6, range_text: "4.0-5.6" }, { test: "fasting", value: 96, unit: "mg/dL", range_low: 70, range_high: 100, range_text: "70-100" }];
let rf = reportFrom(read({ tests: t1 }), "2026-12-21");
ok("REPORT-004", "outside the lab's printed range marked by code (7.4 > 5.6 yes; 96 in 70-100 no)", rf?.tests[0].outside === true && rf?.tests[1].outside === false, JSON.stringify(rf));
ok("REPORT-005", "unclear report is not used", reportFrom(read({ clear: false, tests: t1 }), "2026-12-21") === undefined);
ok("REPORT-006", "report dated in the future is not used", reportFrom(read({ report_date: "2027-01-02", tests: t1 }), "2026-12-21") === undefined);
p = ready().say("HbA1c 7.2");
ok("REPORT-007", "typed HbA1c: told it cannot be saved yet, nothing saved", /cannot save an HbA1c number typed here/.test(p.last) && p.chat.queue.length === 0, short(p.last));

// ---------- Photo path through the chat (same steps as convex/whatsapp.ts photoDone, without the database) ----------
const meter = o => ({ kind: "bp_meter", clear: true, bp_top: null, bp_bottom: null, pulse: null, sugar_value: null, sugar_unit: null, report_date: null, tests: [], note: "", ...o });
// What the parent would see after the AI answers: photoRead + the chat's own replies, or photoUnclear.
function photoArrives(pr, read, caption = "") {
  const text = meterText(read, caption), report = reportFrom(read, "2026-12-19");
  if (report) { pr.report(report); return pr.last; }
  if (!text) return (read.kind === "lab_report" ? say.reportUnclear() : say.photoUnclear()).text;
  const res = handle(pr.chat, { text, fromPhoto: true, now: new Date(pr.t), past: pr.saved.map(s => ({ reading: s.reading, takenOn: s.takenOn })) });
  pr.chat = JSON.parse(JSON.stringify(res.chat)); pr.saved.push(...res.save); pr.notes.push(...res.notes);
  return [say.photoRead(), ...res.replies].map(o => o.text).join("\n---\n");
}
ok("PHOTO-001", "while the AI reads: parent is told 'We are reading your photo'", /We are reading your photo/.test(say.photoReading().text), say.photoReading().text);
p = ready().say("BP 126/78", "Yes", "Not booked yet"); let out = photoArrives(p, meter({ bp_top: 132, bp_bottom: 84, pulse: 76 }));
allTexts.push({ text: out });
ok("PHOTO-002", "clear BP photo: numbers read back, 'Is this correct?', nothing saved yet", /We read these numbers from your photo/.test(out) && /Thank you\. BP 132\/84, pulse 76, taken/.test(out) && /Is that right/.test(out) && p.saved.length === 1, short(out));
p.say("Yes");
ok("PHOTO-003", "after yes: saved as a photo reading with the same numbers", p.saved.length === 2 && p.saved[1].source === "photo" && describe(p.saved[1].reading) === "BP 132/84, pulse 76", JSON.stringify(p.saved[1]));
v = childView(p.chat, p.saved, p.notes, new Date(p.t));
ok("PHOTO-004", "child's page says 'Photo, confirmed'", v.readings.some(x => /^Photo, confirmed/.test(x.how)), JSON.stringify(v.readings.map(x => x.how)));
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, meter({ bp_top: 132, bp_bottom: 84 })); p.say("Wrong number");
ok("PHOTO-005", "photo read wrongly: 'Wrong number' saves nothing, asks to type", p.saved.length === 1 && /type the number again/i.test(p.last), short(p.last));
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, meter({ bp_top: 186, bp_bottom: 112 }));
ok("PHOTO-006", "very high BP photo: warning-sign help comes before confirming", /Call 108 now if you have any of these/.test(out) && p.saved.length === 1, short(out));
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, meter({ kind: "sugar_meter", sugar_value: 142, sugar_unit: "mg/dL" }));
ok("PHOTO-007", "sugar photo without a caption: asks before or after food", /before food or after food/i.test(out), short(out));
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, meter({ kind: "sugar_meter", sugar_value: 142, sugar_unit: "mg/dL" }), "after food");
ok("PHOTO-008", "sugar photo with caption 'after food': used", /Thank you\. Sugar 142 mg\/dL, after food, taken/i.test(out), short(out));
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, meter({ kind: "sugar_meter", sugar_value: 58, sugar_unit: "mg/dL" }));
ok("PHOTO-009", "low sugar photo: sugar help at once", /take 3 teaspoons of sugar/.test(out), short(out));
for (const [id, name, rd] of [["PHOTO-010", "blurry photo", meter({ clear: false, bp_top: 132, bp_bottom: 84 })], ["PHOTO-011", "unrelated photo", meter({ kind: "other" })],
  ["PHOTO-012", "meter showing LO", meter({ kind: "sugar_meter", sugar_value: null, note: "LO", clear: false })], ["PHOTO-013", "meter showing HI", meter({ kind: "sugar_meter", sugar_value: null, note: "HI" })]]) {
  p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, rd);
  ok(id, `${name}: 'please type the numbers', nothing saved`, /please type them/i.test(out) && p.saved.length === 1, short(out));
}
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, meter({ kind: "sugar_meter", sugar_value: null, meter_shows: "LO" }));
ok("PHOTO-014", "meter photo showing LO gets the low sugar help (as typing LO does)", /teaspoons of sugar/.test(out), `the parent is only told: ${short(out)}`);
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, read({ tests: t1 }));
ok("PHOTO-015", "report photo: read back for checking, not saved before yes", /We read this from your report/.test(out) && p.reports.length === 0, short(out));
p.say("Yes, that's right");
ok("PHOTO-016", "report photo: saved only after yes", p.reports.length === 1, String(p.reports.length));
p = ready().say("BP 126/78", "Yes", "Not booked yet"); out = photoArrives(p, read({ clear: false, tests: t1 }));
ok("PHOTO-017", "unclear report: asked for a clearer photo, nothing saved", /photo/i.test(out) && p.reports.length === 0, short(out));
ok("PHOTO-018", "the unclear-photo message for a report tells the parent what to do", !/please type them/i.test(out), `report unclear -> parent told ${short(out)} (asks to type numbers, but reports cannot be typed; HbA1c typed is refused)`);
p = fresh().say("Hi"); out = handle(p.chat, { text: "", hasPhoto: true, now: new Date(p.t) });
ok("PHOTO-019", "photo before agreeing: nothing read, agreement asked", /Do you agree/.test(out.replies.map(o => o.text).join(" ")) && !out.save.length, JSON.stringify(out.replies));

// ---------- Child's page (data behind it) ----------
p = fresh().say("Hi");
ok("PAGE-001", "before agreeing: page shows the waiting view only", childView(p.chat, p.saved, p.notes, new Date(p.t)).view === "consent");
p = ready();
ok("PAGE-002", "agreed, no reading: 'first' view", childView(p.chat, p.saved, p.notes, new Date(p.t)).view === "first");
p.say("BP 128/78", "Yes", "Not booked yet"); p.wait(36 * 1440);
ok("PAGE-003", "after 35+ days with no reading, the page says so", childView(p.chat, p.saved, p.notes, new Date(p.t)).stale === true);
p = ready().say("BP 128/78", "Yes");
v = childView(p.chat, p.saved, p.notes, new Date(p.t));
ok("PAGE-004", "page shows the confirmed number and how it was sent", v.readings[0]?.shown === "128/78" && /Typed, confirmed/.test(v.readings[0]?.how), JSON.stringify(v.readings[0]));

// ---------- Wording rules over every message seen above, plus every message template ----------
for (const [k, f] of Object.entries(say)) { try { const o = f("Mom", "Mom", "Mom", "Mom"); if (o?.text) allTexts.push({ text: o.text, buttons: o.buttons, k }); } catch { /* needs other inputs */ } }
for (const [k, f] of Object.entries(tell)) { try { allTexts.push({ text: f("Mom", "BP 128/78", "18 Dec", 3), k: "tell." + k }); } catch { } }
for (const q of QUESTIONS) allTexts.push({ text: q.ask.text, buttons: q.ask.buttons, k: "question." + q.key });
const uniq = a => [...new Set(a)];
const BANNED = /\b(healthy|normal|safe|danger|dangerous|crisis)\b/i;
const banned = uniq(allTexts.filter(t => BANNED.test(t.text)).map(t => t.text.match(BANNED)[0] + ": " + t.text.slice(0, 80)));
ok("WORD-001", "no 'healthy', 'normal', 'safe', 'danger' or 'crisis'", !banned.length, banned.join(" | "));
ok("WORD-002", "no 'Amma'", !allTexts.some(t => /amma/i.test(t.text)));
const highBp = uniq(allTexts.filter(t => /high bp|high blood pressure/i.test(t.text)).map(t => t.text.slice(0, 90)));
ok("WORD-003", "'hypertension' for the condition, not 'high BP'", !highBp.length, highBp.join(" | "));
const youHave = uniq(allTexts.filter(t => /\byou have (hypertension|diabetes|high|kidney|heart)/i.test(t.text)).map(t => t.text.slice(0, 90)));
ok("WORD-004", "never 'you have' a disease", !youHave.length, youHave.join(" | "));
const ord = uniq(allTexts.filter(t => /^Saved: /.test(t.text) && !/very high|That was low/.test(t.text) && /108/.test(t.text)).map(t => t.text.slice(0, 80)));
ok("WORD-005", "no 108 line after an ordinary reading", !ord.length, ord.join(" | "));
const meds = uniq(allTexts.filter(t => /\b(start|stop|increase|reduce|double|skip) (taking )?(your )?(tablets?|medicines?|insulin|dose)/i.test(t.text) && !/(do not|don'?t|before you|unless)/i.test(t.text)).map(t => t.text.slice(0, 90)));
ok("WORD-006", "never suggests starting, stopping or changing a medicine", !meds.length, meds.join(" | "));
const btn = uniq(allTexts.filter(t => t.buttons && (t.buttons.length > 3 || t.buttons.some(b => b.length > 20))).map(t => JSON.stringify(t.buttons)));
ok("WORD-007", "at most 3 buttons, each up to 20 characters", !btn.length, btn.join(" | "));
ok("WORD-008", "routine message uses the words 'on target' (document section 8)", allTexts.some(t => /\bon target\b/i.test(t.text)), "messages say 'within your target' instead");

const pass = results.filter(x => x.pass).length;
console.log(`\n${pass} of ${results.length} conversation checks passed. ${allTexts.length} messages scanned for wording.`);
process.exitCode = pass === results.length ? 0 : 1;
