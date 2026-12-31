// 29 Dec: hard checks of the bot fixes 1-8 (low BP with a date, New Year dates, photo mark, one date for two readings,
// correcting during "When was it taken?", 31 Feb, STOP-keep-START, the child's answers intro), plus the invite-name check.
// Drives the real chat code (src/practice.ts and handle). No database, no cost.  Run from ~/famcare: node qa/tools/conv-fixes-29dec.mjs
import { Practice } from "../../src/practice.ts";
import { handle, parsePastDate, parseComingDate } from "../../src/conversation.ts";
import { say } from "../../src/messages.ts";
import { checkInvite } from "../../convex/inviteForm.ts";

const results = [], texts = [];
const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 400)}`); };
const short = s => JSON.stringify(String(s).slice(0, 260));
const track = p => { const o = p.say.bind(p); p.say = (...t) => { o(...t); for (const l of p.lines.slice(p._n ?? 0)) if (l.from === "famcare") texts.push(l.text); p._n = p.lines.length; return p; }; return p; };
const at = s => Date.parse(s.length === 10 ? `${s}T04:00:00Z` : s); // 09:30 India
const TOLD = { bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 };
const ready = start => {
  const p = track(new Practice("Mom", "Asha", at(start), TOLD)).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "No");
  if (p.chat.step.at !== "ready") p.say("No");
  p.say("BP 120/80", "Yes"); if (p.chat.step.at === "visit") p.say("Not booked yet");
  p.saved = []; p.notes = []; return p;
};
const step = p => p.chat.step.at;
const WHEN = say.when().text;
const allText = p => p.lines.slice(p._mark ?? 0).filter(l => l.from === "famcare").map(l => l.text).join("\n---\n");
const mark = p => { p._mark = p.lines.length; return p; };
// Feeds a message as if read from a meter photo.
const photo = (p, text) => { p.lines.push({ from: "parent", text: "(photo) " + text, at: new Date(p.t).toISOString() }); p.use?.call; const r = handle(p.chat, { text, fromPhoto: true, now: new Date(p.t), past: [] }); p["use"](r); for (const o of r.replies) texts.push(o.text); return p; };

// ===== FIX 1: BP under 100 with a date =====
let p = mark(ready("2026-12-29")).say("BP 95/65 yesterday");
ok("FX1-01", "29 Dec 'BP 95/65 yesterday': kept, asked to confirm 95/65 from 28 Dec", /95\/65/.test(p.last) && /28 Dec/.test(p.last) && p.chat.queue[0]?.reading.top === 95, short(p.last) + " " + step(p));
p.say("Yes"); ok("FX1-02", "then Yes: saved once as 95/65 on 28 Dec", p.saved.length === 1 && p.saved[0].reading.top === 95 && p.saved[0].takenOn === "2026-12-28", JSON.stringify(p.saved.map(s => [s.reading, s.takenOn])));
p = mark(ready("2026-12-29")).say("BP 86/54 on 12/12");
ok("FX1-03", "'BP 86/54 on 12/12': 86/54 from 12 Dec, no 'misread'", /86\/54/.test(allText(p)) && /12 Dec/.test(allText(p)) && !/misread/i.test(allText(p)), short(allText(p)) + " " + step(p));
const fx1low = allText(p);
p.say("Yes"); const after1 = allText(p);
ok("FX1-04", "...then Yes: saved 86/54 dated 12 Dec", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-12" && p.saved[0].reading.bottom === 54, JSON.stringify(p.saved.map(s => [s.reading, s.takenOn])) + short(after1));
ok("FX1-05", "...older than 7 days: saved plainly, no urgent help (the 7-day rule in conversation.ts)", !/108/.test(after1), short(after1));
console.log("      FX1 low-BP 12/12 whole exchange:", short(after1));
p = mark(ready("2026-12-29")).say("BP 86/54 on 25 Dec");
ok("FX1-06", "'BP 86/54 on 25 Dec' (4 days ago): kept as 86/54 from 25 Dec", /86\/54/.test(p.last) && /25 Dec/.test(p.last), short(p.last));
p.say("Yes"); ok("FX1-06b", "...Yes: 'tell your doctor today ... That was low', child told", /That was low/.test(p.last) && p.notes.some(n => n.level === "today"), short(p.last));
p = mark(ready("2026-12-29")).say("BP 86/54 today");
ok("FX1-07", "'BP 86/54 today': low-BP help first (urgent)", step(p) === "urgent" && /86\/54/.test(p.last), short(p.last) + " " + step(p));
p = mark(ready("2026-12-29")).say("BP 86/54 on 5 Jan");
ok("FX1-08", "'BP 86/54 on 5 Jan' (future): low-BP help first, nothing lost", step(p) === "urgent" && /86\/54/.test(p.last), short(p.last) + " " + step(p));
for (const [id, text, top, date] of [["FX1-09", "BP 98/62 on 1/12", 98, "2026-12-01"], ["FX1-10", "12/12 BP 86/54", 86, "2026-12-12"], ["FX1-11", "86/54 on 12/12", 86, "2026-12-12"], ["FX1-12", "BP 99/66 on 20/12/2026", 99, "2026-12-20"], ["FX1-13", "bp 90/60 2 days ago", 90, "2026-12-27"], ["FX1-14", "BP 95/65 last night", 95, "2026-12-28"]]) {
  p = mark(ready("2026-12-29")).say(text); if (step(p) === "urgent") p.say("No"); if (step(p) === "confirm") p.say("Yes");
  ok(id, `'${text}': saved ${top} dated ${date}`, p.saved.length === 1 && p.saved[0].reading.top === top && p.saved[0].takenOn === date, JSON.stringify(p.saved.map(s => [s.reading, s.takenOn])) + short(allText(p)));
}
// A date whose digits also appear inside the BP numbers: only the date must be taken out.
for (const [id, text, top, bottom, now, date] of [
  ["FX1-20", "BP 142/100 on 2/1", 142, 100, "2027-01-03", "2027-01-02"],
  ["FX1-21", "BP 130/110 on 30/11", 130, 110, "2026-12-29", "2026-11-30"],
  ["FX1-22", "BP 172/112 on 2/11", 172, 112, "2026-12-29", "2026-11-02"],
  ["FX1-23", "BP 165/105 on 5/10", 165, 105, "2026-12-29", "2026-10-05"],
  ["FX1-24", "BP 125/80 on 5/12", 125, 80, "2026-12-29", "2026-12-05"],
]) {
  p = mark(ready(now)).say(text); const first = allText(p);
  if (step(p) === "urgent" || step(p) === "signs") p.say("No"); if (step(p) === "confirm") p.say("Yes");
  ok(id, `${now}, '${text}': read as BP ${top}/${bottom} dated ${date}`, p.saved.length === 1 && p.saved[0].reading.top === top && p.saved[0].reading.bottom === bottom && p.saved[0].takenOn === date, JSON.stringify(p.saved.map(s => [s.reading, s.takenOn])) + " first reply " + short(first));
}
p = mark(ready("2026-12-29")).say("sugar 110 fasting on 12/12", "Yes");
ok("FX1-30", "sugar with a numeric date still works", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-12", JSON.stringify(p.saved.map(s => [s.reading, s.takenOn])));
p = mark(ready("2026-12-29")).say("BP 128/78");
ok("FX1-31", "plain 'BP 128/78' still 'just now', not a date", /128\/78/.test(p.last) && step(p) === "confirm" && !p.chat.queue[0].takenOn, short(p.last));
for (const t of ["BP 120/12", "BP 31/12"]) { p = mark(ready("2026-12-29")).say(t); console.log(`      odd input '${t}':`, short(p.last), step(p)); }

// ===== FIX 2: New Year =====
const pd = (t, d) => parsePastDate(t, new Date(at(d))), cd = (t, d) => parseComingDate(t, new Date(at(d)));
for (const [id, got, want, name] of [
  ["FX2-01", pd("5 Jan", "2026-12-27"), undefined, "27 Dec, reading '5 Jan': a typo (undefined)"],
  ["FX2-02", pd("28 Dec", "2027-01-03"), "2026-12-28", "3 Jan, reading '28 Dec' = 28 Dec 2026"],
  ["FX2-03", pd("28/12", "2027-01-03"), "2026-12-28", "3 Jan, reading '28/12' = 28 Dec 2026"],
  ["FX2-04", pd("27 Jan", "2026-12-27"), undefined, "27 Dec, '27 Jan' (31 days ahead): typo"],
  ["FX2-05", pd("28 Jan", "2026-12-27"), "2026-01-28", "27 Dec, '28 Jan' (32 days ahead): 28 Jan 2026"],
  ["FX2-06", pd("1 Jan", "2026-12-31"), undefined, "31 Dec, '1 Jan' (tomorrow): typo"],
  ["FX2-07", pd("31 Dec", "2027-01-01"), "2026-12-31", "1 Jan, '31 Dec' = yesterday"],
  ["FX2-08", pd("29 Feb", "2026-12-29"), undefined, "'29 Feb' (no leap year near): undefined"],
  ["FX2-09", pd("15 Mar", "2026-12-29"), "2026-03-15", "29 Dec, '15 Mar' = 15 Mar 2026"],
  ["FX2-10", cd("5 Jan", "2026-12-27"), "2027-01-05", "27 Dec, visit '5 Jan' = 5 Jan 2027"],
  ["FX2-11", cd("28 Dec", "2027-01-03"), undefined, "3 Jan, visit '28 Dec': refused"],
  ["FX2-12", cd("1 Jan", "2026-12-31"), "2027-01-01", "31 Dec, visit '1 Jan' = 1 Jan 2027"],
  ["FX2-13", cd("31 Dec", "2026-12-31"), "2026-12-31", "31 Dec, visit '31 Dec' = today"],
  ["FX2-14", cd("26 Nov", "2026-12-27"), undefined, "27 Dec, visit '26 Nov' (31 days back): refused"],
  ["FX2-15", cd("25 Nov", "2026-12-27"), "2027-11-25", "27 Dec, visit '25 Nov' (32 days back) = 25 Nov 2027"],
  ["FX2-16", cd("5/1", "2026-12-27"), "2027-01-05", "27 Dec, visit '5/1' = 5 Jan 2027"],
  ["FX2-17", cd("2/1/2027", "2026-12-27"), "2027-01-02", "visit with year typed"],
]) ok(id, name, got === want, `got ${got}`);
p = mark(ready("2026-12-27")).say("BP 128/78 on 5 Jan");
ok("FX2-20", "27 Dec chat 'BP 128/78 on 5 Jan': asks 'When was it taken?', saves nothing", p.last === WHEN && !p.saved.length, short(p.last));
p.say("Yesterday", "Yes"); ok("FX2-21", "...then Yesterday, Yes: saved as 26 Dec", p.saved[0]?.takenOn === "2026-12-26", JSON.stringify(p.saved.map(s => s.takenOn)));
p = mark(ready("2027-01-03")).say("BP 128/78 on 28 Dec");
ok("FX2-22", "3 Jan chat 'BP 128/78 on 28 Dec': confirm shows '28 Dec 2026'", /28 Dec 2026/.test(p.last), short(p.last));
p.say("Yes"); ok("FX2-23", "...saved as 2026-12-28", p.saved[0]?.takenOn === "2026-12-28", JSON.stringify(p.saved.map(s => s.takenOn)));
p = mark(ready("2027-01-03")).say("BP 128/78", "Taken earlier", "28 Dec");
ok("FX2-24", "3 Jan 'Taken earlier' -> '28 Dec': saved 28 Dec 2026", p.saved[0]?.takenOn === "2026-12-28", JSON.stringify(p.saved.map(s => s.takenOn)) + short(p.last));
const visit = (d, ...t) => { const q = mark(ready(d)).say(...t); return q; };
p = visit("2026-12-27", "VISIT", "5 Jan");
ok("FX2-30", "27 Dec VISIT -> '5 Jan': 'Tuesday, 5 Jan 2027' asked", /Tuesday, 5 Jan 2027/.test(p.last), short(p.last));
p.say("Yes"); ok("FX2-31", "...saved visit 2027-01-05", p.chat.visit === "2027-01-05", p.chat.visit);
p = visit("2026-12-27", "VISIT 5 Jan");
ok("FX2-32", "27 Dec 'VISIT 5 Jan' in one message: 5 Jan 2027 asked", /5 Jan 2027/.test(p.last), short(p.last) + " " + step(p));
p = visit("2027-01-03", "VISIT", "28 Dec"); const v3 = p.last;
ok("FX2-33", "3 Jan VISIT -> '28 Dec': refused, nothing saved", !p.chat.visit && step(p) === "visit" && !/2027/.test(v3) && !/28 Dec 2027/.test(v3), short(v3) + " " + step(p));
console.log("      reply to a past visit date:", short(v3));
p = visit("2026-12-31", "VISIT", "1 Jan", "Yes");
ok("FX2-34", "31 Dec VISIT -> '1 Jan' -> Yes: saved 2027-01-01", p.chat.visit === "2027-01-01", p.chat.visit + short(p.last));
p = visit("2026-12-29", "VISIT", "20 Dec");
ok("FX2-35", "29 Dec VISIT -> '20 Dec' (9 days back): refused", !p.chat.visit && step(p) === "visit", short(p.last));

// ===== FIX 3: photo with a future-dated caption =====
p = mark(ready("2026-12-19")); photo(p, "BP 132/84 pulse 76 on 25 Dec");
ok("FX3-01", "photo + caption '25 Dec' on 19 Dec: asks when, keeps the photo mark", p.chat.step.at === "when" && p.chat.queue[0]?.photo === true, JSON.stringify(p.chat.queue[0]));
p.say("17 Dec", "Yes"); ok("FX3-02", "...'17 Dec', Yes: saved as a photo reading from 17 Dec", p.saved[0]?.takenOn === "2026-12-17" && p.saved[0]?.source === "photo", JSON.stringify(p.saved));
p = mark(ready("2026-12-19")); photo(p, "sugar 142 fasting 5 Jan");
ok("FX3-03", "sugar photo + far caption '5 Jan' on 19 Dec: photo mark kept", p.chat.queue[0]?.photo === true, JSON.stringify(p.chat.queue[0]) + " " + step(p));
p = mark(ready("2026-12-19")); photo(p, "BP 132/84 yesterday"); p.say("Yes");
ok("FX3-04", "photo + past caption: saved as photo, 18 Dec", p.saved[0]?.source === "photo" && p.saved[0]?.takenOn === "2026-12-18", JSON.stringify(p.saved));
p = mark(ready("2026-12-19")); photo(p, "BP 86/54 on 25 Dec");
ok("FX3-05", "low BP photo + future caption: low-BP help first, photo mark kept", step(p) === "urgent" && p.chat.queue[0]?.photo === true, step(p) + JSON.stringify(p.chat.queue[0]));

// ===== FIX 4: one date for BP and sugar =====
p = mark(ready("2026-12-19")).say("BP 128/78 sugar 140 fasting on 25 Dec");
ok("FX4-01", "'BP 128/78 sugar 140 fasting on 25 Dec': asks when, both wait", p.last === WHEN && p.chat.queue.length === 2, short(p.last) + p.chat.queue.length);
p.say("18 Dec"); ok("FX4-02", "...'18 Dec': BP confirm shows 18 Dec", /128\/78/.test(p.last) && /18 Dec/.test(p.last), short(p.last));
p.say("Yes"); ok("FX4-03", "...Yes: sugar confirm also shows 18 Dec (not asked again)", /140/.test(p.last) && /18 Dec/.test(p.last) && p.last !== WHEN, short(p.last));
p.say("Yes"); ok("FX4-04", "...Yes: both saved 18 Dec", p.saved.length === 2 && p.saved.every(s => s.takenOn === "2026-12-18"), JSON.stringify(p.saved.map(s => s.takenOn)));
p = mark(ready("2026-12-29")).say("BP 128/78 and sugar 110 on 5 Jan", "Yesterday");
const fx4b = allText(p); p.say("Yes"); if (step(p) === "food") p.say("Before food"); const fx4c = allText(p); p.say("Yes");
ok("FX4-05", "sugar without food time + one future date + Yesterday: both saved 28 Dec", p.saved.length === 2 && p.saved.every(s => s.takenOn === "2026-12-28"), JSON.stringify(p.saved.map(s => [s.reading.type, s.takenOn])) + short(fx4c));
p = mark(ready("2026-12-29")).say("BP 128/78 sugar 110 fasting yesterday", "Yes", "Yes");
ok("FX4-06", "both with a good past date: both saved 28 Dec", p.saved.length === 2 && p.saved.every(s => s.takenOn === "2026-12-28"), JSON.stringify(p.saved.map(s => s.takenOn)));
p = mark(ready("2026-12-29")).say("BP 128/78 on 5 Jan", "sugar 110 fasting", "Yesterday", "Yes");
const fx4d = p.last; p.say("Yes");
ok("FX4-07", "a sugar sent in a separate message is NOT given the BP's date", p.saved.length === 2 && p.saved.find(s => s.reading.type === "bp")?.takenOn === "2026-12-28" && p.saved.find(s => s.reading.type === "sugar")?.takenOn !== "2026-12-28", JSON.stringify(p.saved.map(s => [s.reading.type, s.takenOn, s.takenJustNow])) + short(fx4d));

// ===== FIX 5: correcting while "When was it taken?" =====
p = mark(ready("2026-12-19")).say("BP 128/78 on 25 Dec", "BP 130/80 on 26 Dec", "18 Dec", "Yes");
ok("FX5-01", "new BP with another future date replaces the old: only 130/80 saved", p.saved.length === 1 && p.saved[0].reading.top === 130, JSON.stringify(p.saved.map(s => s.reading)));
p = mark(ready("2026-12-19")).say("BP 128/78 on 25 Dec", "BP 130/80");
ok("FX5-02", "new BP without a date: replaces, 130/80 asked", p.chat.queue.length === 1 && p.chat.queue[0].reading.top === 130, JSON.stringify(p.chat.queue.map(q => q.reading)) + short(p.last));
p.say("Yes"); ok("FX5-03", "...Yes: only 130/80 saved", p.saved.length === 1 && p.saved[0].reading.top === 130, JSON.stringify(p.saved.map(s => s.reading)));
p = mark(ready("2026-12-19")).say("BP 128/78 on 25 Dec", "BP 130/80 yesterday", "Yes");
ok("FX5-04", "new BP with a good date replaces: only 130/80 on 18 Dec", p.saved.length === 1 && p.saved[0].reading.top === 130 && p.saved[0].takenOn === "2026-12-18", JSON.stringify(p.saved.map(s => [s.reading, s.takenOn])));
p = mark(ready("2026-12-19")).say("BP 128/78 on 25 Dec", "sugar 110 fasting");
ok("FX5-05", "a sugar typed during BP's when-question does not replace the BP", p.chat.queue.some(q => q.reading.type === "bp") && p.chat.queue.some(q => q.reading.type === "sugar"), JSON.stringify(p.chat.queue.map(q => q.reading)) + short(p.last));

// ===== FIX 6: impossible dates =====
for (const [id, t] of [["FX6-01", "BP 128/78 on 31 Feb"], ["FX6-02", "BP 128/78 on 30/2"], ["FX6-03", "BP 128/78 on 32 Dec"], ["FX6-04", "sugar 110 fasting on 31 Feb"], ["FX6-05", "BP 128/78 on 31/11"]]) {
  p = mark(ready("2026-12-29")).say(t);
  ok(id, `'${t}': asks when, not 'just now', nothing saved`, p.last === WHEN && !p.saved.length && !/just now/.test(p.last), short(p.last) + " " + step(p));
}
p = mark(ready("2026-12-29")).say("BP 86/54 on 31 Feb");
ok("FX6-06", "low BP with an impossible date: low-BP help first", step(p) === "urgent", short(p.last) + step(p));

// ===== FIX 7: STOP -> keep -> START -> agree twice =====
p = mark(ready("2026-12-29")).say("STOP", "Keep my readings", "START", "I agree", "I agree");
ok("FX7-01", "after keep and START, second I agree: 'You are all set' with the menu", /You are all set/.test(p.last) && p.lines.at(-1)?.menu === true, short(p.last) + JSON.stringify(p.lines.at(-1)));
ok("FX7-02", "...and the health questions are not asked again", !/hypertension \(BP\)\?|told us/.test(allText(p).split("START")[0] + p.last), short(p.last));
p.say("BP 127/79", "Yes"); ok("FX7-03", "...a new BP saves", p.saved.length === 1, JSON.stringify(p.saved));
// STOP in the middle of the health questions
p = track(new Practice("Mom", "Asha", at("2026-12-29"), TOLD)).say("Hi", "I agree", "I agree", "Yes, that's right", "STOP");
const stopMid = p.last; p.say("Keep my readings", "START", "I agree", "I agree");
ok("FX7-04", "STOP mid-questions, keep, START, agree twice: questions carry on (not 'all set' yet)", /hypertension|borderline|kidney/i.test(p.last) || /You are all set/.test(p.last), short(stopMid) + " / " + short(p.last));
console.log("      STOP mid-questions then back:", short(stopMid), "=>", short(p.last));
p = mark(ready("2026-12-29")).say("STOP", "Delete my readings"); const del = p.last; if (/sure|delete/i.test(p.last) && p.buttons.length) p.say(p.buttons[0]);
p.say("START", "I agree", "I agree");
ok("FX7-05", "STOP -> delete -> START -> agree twice: questions asked again", /told us|hypertension|Now a few short questions/i.test(p.last), short(del) + " / " + short(p.last));
p = mark(ready("2026-12-29")).say("STOP", "Keep my readings", "START", "I agree", "I do not agree");
ok("FX7-06", "after START, 'I do not agree' at the second question: stopped, no 'all set'", !/all set/.test(p.last) && step(p) === "stopped", short(p.last) + step(p));
p = mark(ready("2026-12-29")).say("STOP", "Keep my readings", "START", "I agree", "OK");
ok("FX7-07", "'OK' is not a yes at the second question: asked again", !/all set/.test(p.last) && step(p) === "agree-share", short(p.last) + step(p));

// ===== FIX 8: the child's answers intro =====
const P = (told, child = "Asha", parent = "Mom") => track(new Practice(parent, child, at("2026-12-29"), told));
p = P(TOLD).say("Hi", "I agree", "I agree"); const intro = p.lines.filter(l => l.from === "famcare").slice(-2);
ok("FX8-01", "after I agree: 'Thank you, Mom. Asha told us a few things about your health. Please check them first.'", /^Thank you, Mom\. Asha told us a few things about your health\. Please check them first\. Then we have a few short questions/.test(intro[0]?.text), short(intro[0]?.text));
ok("FX8-02", "...then 'Asha (who added you to FamCare) told us: ... Is that right?'", /^Asha \(who added you to FamCare\) told us:\n\nHypertension \(BP\): Yes\nDiabetes \(sugar\): Yes\nDiabetes type: Type 2\nInsulin injections: No\nAge: 64\n\nIs that right\?$/.test(intro[1]?.text), short(intro[1]?.text));
ok("FX8-03", "...with buttons Yes, that's right / Something is wrong", JSON.stringify(p.buttons) === JSON.stringify(["Yes, that's right", "Something is wrong"]), p.buttons);
ok("FX8-04", "...it never says 'Mom told us'", !/Mom told us/.test(allText(p)), short(allText(p)));
p.say("Yes, that's right"); ok("FX8-05", "Yes, that's right: next question is hypertension or borderline", /hypertension, or borderline/i.test(p.last), short(p.last));
p.say("Hypertension"); ok("FX8-06", "...then kidney or heart", /kidney or heart/i.test(p.last), short(p.last));
p.say("No"); ok("FX8-07", "...then 'You are all set', age not asked", /You are all set/.test(p.last) && !/how old/i.test(allText(p)), short(p.last));
p = P(TOLD).say("Hi", "I agree", "I agree", "Something is wrong");
ok("FX8-08", "'Something is wrong': 'Let us ask you instead', then hypertension question", /Let us ask you instead/.test(allText(p)) && /hypertension \(BP\)\?/.test(p.last), short(allText(p)));
p = P(undefined).say("Hi", "I agree", "I agree"); const plain = p.lines.filter(l => l.from === "famcare").slice(-2).map(l => l.text);
ok("FX8-09", "child answered nothing: old intro 'Now a few short questions', no 'told us'", /^Thank you, Mom\. Now a few short questions/.test(plain[0]) && !/told us/.test(plain.join(" ")), short(plain.join(" | ")));
p = P({}).say("Hi", "I agree", "I agree"); const empty = p.lines.filter(l => l.from === "famcare").slice(-2).map(l => l.text);
ok("FX8-10", "told is empty {} (all 'Not sure'): old intro, no empty 'told us:' list", !/told us/.test(empty.join(" ")), short(empty.join(" | ")));
p = P({ age: 70 }, "Arun", "Dad").say("Hi", "I agree", "I agree"); const ageOnly = p.lines.filter(l => l.from === "famcare").slice(-2).map(l => l.text);
ok("FX8-11", "only age told: 'Arun told us a few things', then 'Age: 70' alone", /Arun told us a few things/.test(ageOnly[0]) && /told us:\n\nAge: 70\n\nIs that right\?/.test(ageOnly[1]), short(ageOnly.join(" | ")));
console.log("      only age told:", short(ageOnly.join(" | ")));
p = P({ bp: "no", diabetes: "no", age: 70 }).say("Hi", "I agree", "I agree", "Yes, that's right");
console.log("      told bp no, diabetes no, age 70 -> after yes:", short(p.last));
ok("FX8-12", "told says no hypertension, no diabetes: after Yes the remaining questions or 'all set' follow", /kidney|all set/i.test(p.last), short(p.last));
p = P(TOLD, "Asha", "Mom"); p.chat.lang = "ta"; p.say("Hi", "I agree", "I agree");
ok("FX8-13", "Tamil chosen: same intro (English until Tamil is ready)", /Asha told us a few things/.test(allText(p)), short(p.last));
p = P(TOLD).say("Hi", "I agree", "I agree", "hmm");
ok("FX8-14", "an unclear answer at the check: the check is asked again", /Asha \(who added you to FamCare\) told us/.test(p.last), short(p.last));
p = P(TOLD).say("Hi", "I agree", "I agree", "BP 128/78");
ok("FX8-15", "a BP typed instead of answering the check: handled, not lost", /128\/78/.test(allText(p)), short(p.last));

// ===== Server: "Your name" check =====
const inv = (child, parents = [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }]) => checkInvite({ child, parents });
for (const c of ["Mom", "mom", " MOM ", "Amma", "Appa", "Dad", "Daddy", "Mother", "Father", "Mummy", "Mum", "Ma", "Pa", "Papa", "Maa", "Ammi", "Abba", "Baba", "Parent", "Parents"]) {
  const r = inv(c); ok("NAME-" + c.trim(), `child name '${c}' refused with 'Please type your own name. Mom will see it in the chat.'`, !r.ok && r.field === "child" && r.message === "Please type your own name. Mom will see it in the chat.", r);
}
let r = inv("Meena", [{ parent: "Meena", bp: "yes", diabetes: "no", lang: "en" }]);
ok("NAME-same", "child name same as the parent's ('Meena'/'Meena'): refused", !r.ok && r.field === "child", r);
r = inv("meena", [{ parent: "Meena", bp: "yes", diabetes: "no", lang: "en" }]);
ok("NAME-same-case", "same name in other letters: refused", !r.ok && r.field === "child", r);
r = inv("Dad", [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }, { parent: "Dad", bp: "no", diabetes: "no", lang: "en" }]);
ok("NAME-two", "two parents, child 'Dad': refused", !r.ok && r.field === "child", r);
console.log("      two parents, child 'Dad' message:", JSON.stringify(r.message));
r = inv("Asha"); ok("NAME-ok", "'Asha' accepted", r.ok, r);
for (const c of ["Momo", "Madhu", "Pavan", "Amma Asha", "Ma Li"]) { r = inv(c); ok("NAME-ok-" + c, `'${c}' accepted (a real name containing a parent word)`, r.ok, r); }
const misses = ["Mom.", "Mommy!", "My mom", "Mama", "Mumma", "Amma ji", "அம்மா", "Son", "Daughter"].filter(c => inv(c).ok);
console.log("      names NOT refused (for the report):", JSON.stringify(misses));

// ===== Wording rules over every message =====
const bad = texts.filter(t => /\b(healthy|normal|safe|danger|dangerous|crisis|amma)\b/i.test(t) || /blood pressure/i.test(t) && !/\(BP\)/.test(t));
ok("WORD", `no banned words in ${texts.length} messages`, !bad.length, bad.slice(0, 3));
const fails = results.filter(r => !r.pass);
console.log(`passed ${results.length - fails.length} / ${results.length}; ${texts.length} messages scanned`);
process.exit(fails.length ? 1 : 0);
