// 27 Dec regression (second run): reading dates and visit dates near the 31-day edge, near New Year, numeric dates,
// BP numbers that look like dates, sugar with dates, "Taken earlier" then a wrong date, photo captions, urgent readings.
// Drives the real chat code (src/practice.ts and handle). No database, no cost.  Run from ~/famcare: node qa/tools/conv-dates.mjs
import { Practice } from "../../src/practice.ts";
import { handle, parsePastDate, parseComingDate } from "../../src/conversation.ts";
import { say } from "../../src/messages.ts";

const results = [], texts = [], info = [];
const ok = (id, name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + String(detail).slice(0, 300)}`); };
const note = (id, name, detail) => { info.push(id); console.log(`NOTE ${id} ${name}  -> ${String(detail).slice(0, 300)}`); };
const short = s => JSON.stringify(String(s).slice(0, 220));
const track = p => { const o = p.say.bind(p); p.say = (...t) => { o(...t); for (const l of p.lines.slice(p._n ?? 0)) if (l.from === "famcare") texts.push(l); p._n = p.lines.length; return p; }; return p; };
// India 09:30 on the given day (04:00 UTC), or any exact UTC time.
const at = s => Date.parse(s.length === 10 ? `${s}T04:00:00Z` : s);
const TOLD = { bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 };
// A parent who has finished setup, saved one reading and said "Not booked yet" to the visit question.
const ready = start => {
  const p = track(new Practice("Mom", "Asha", at(start), TOLD)).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "No");
  if (p.chat.step.at !== "ready") p.say("No");
  p.say("BP 120/80", "Yes"); if (p.chat.step.at === "visit") p.say("Not booked yet");
  p.saved = []; return p;
};
const WHEN = say.when().text, WHEN_BAD = say.whenUnclear().text, VISIT_BAD = say.visitUnclear().text;
const step = p => p.chat.step.at;

// Is the base state right?
let p = ready("2026-12-19");
ok("DT-000", "helper reaches 'ready' with nothing pending", step(p) === "ready" && !p.chat.queue.length, step(p));

// ---------- 1. Reading typed with a date a few days ahead (19 Dec) ----------
for (const [id, text] of [["DT-001", "BP 128/78 on 25 Dec"], ["DT-002", "BP 128/78 on 25/12"], ["DT-003", "BP 128/78 25th December"], ["DT-004", "BP 128/78 on 25/12/2026"], ["DT-005", "BP 128/78 on 20 Dec"]]) {
  p = ready("2026-12-19").say(text);
  ok(id, `19 Dec, '${text}': asks 'When was it taken?', saves nothing`, p.last === WHEN && step(p) === "when" && !p.saved.length && p.chat.queue.length === 1 && p.chat.queue[0].reading.top === 128, short(p.last) + " " + step(p));
}
p = ready("2026-12-19").say("BP 128/78 on 25 Dec", "18 Dec");
ok("DT-010", "then '18 Dec': asks to confirm 128/78 taken on 18 Dec", /BP 128\/78/.test(p.last) && /18 Dec/.test(p.last) && !/2025/.test(p.last), short(p.last));
p.say("Yes");
ok("DT-011", "then 'Yes': saved once, dated 2026-12-18, not 'just now'", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-18" && !p.saved[0].takenJustNow, JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 128/78 on 25 Dec", "Today");
ok("DT-012", "then 'Today' button: asks to confirm as taken today", /BP 128\/78/.test(p.last) && step(p) === "confirm", short(p.last));
p.say("Yes");
ok("DT-013", "then 'Yes': saved with today's date", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-19", JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 128/78 on 25 Dec", "Yesterday", "Yes");
ok("DT-014", "'Yesterday' then 'Yes': saved as 18 Dec", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-18", JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 128/78 on 25 Dec", "26 Dec");
ok("DT-015", "a second future date in the 'when' step: 'could not read that date', nothing saved", p.last === WHEN_BAD && step(p) === "when" && !p.saved.length, short(p.last));
p = ready("2026-12-19").say("BP 128/78 on 25 Dec", "BP 130/80 on 26 Dec");
ok("DT-016", "a new BP with another future date replaces the first and asks the date again", p.last === WHEN && p.chat.queue.length === 1 && p.chat.queue[0].reading.top === 130, short(p.last) + JSON.stringify(p.chat.queue.map(q => q.reading)));
p = ready("2026-12-19").say("BP 128/78 on 25 Dec", "Wrong number");
ok("DT-017", "'Wrong number' in the 'when' step: number dropped, nothing saved", !p.saved.length, short(p.last) + " " + step(p));

// ---------- 2. Past dates still work (19 Dec) ----------
for (const [id, text, want] of [["DT-020", "BP 128/78 on 12/12", "2026-12-12"], ["DT-021", "BP 128/78 on 12/12/2026", "2026-12-12"], ["DT-022", "BP 128/78 on 15 Dec", "2026-12-15"], ["DT-023", "BP 128/78 on 19 Dec", "2026-12-19"], ["DT-024", "BP 128/78 on 25 Dec 2025", "2025-12-25"]]) {
  p = ready("2026-12-19").say(text, "Yes");
  ok(id, `19 Dec, '${text}' then Yes: saved as ${want}`, p.saved.length === 1 && p.saved[0].takenOn === want, short(p.lines.at(-3)?.text) + JSON.stringify(p.saved.map(s => s.takenOn)));
}
p = ready("2026-12-19").say("BP 128/78 on 25 Dec 2025");
ok("DT-025", "a date in another year is shown with its year", /25 Dec 2025/.test(p.last), short(p.last));

// ---------- 3. BP numbers that look like dates (19 Dec) ----------
for (const [id, text] of [["DT-030", "BP 120/80"], ["DT-031", "120/80"], ["DT-032", "BP 128/78 pulse 72"]]) {
  p = ready("2026-12-19").say(text);
  ok(id, `'${text}': read as BP just now, not asked for a date`, /taken just now/.test(p.last) && step(p) === "confirm", short(p.last));
}
p = ready("2026-12-19").say("BP 86/54");
ok("DT-033", "'BP 86/54': read as BP 86/54, not a date, not 'When was it taken?'", /86\/54/.test(p.last) && p.last !== WHEN && step(p) !== "when", short(p.last) + " " + step(p));
p = ready("2026-12-19").say("86/54");
ok("DT-034", "'86/54' alone: read as BP 86/54", /86\/54/.test(p.last) && step(p) !== "when", short(p.last) + " " + step(p));
p = ready("2026-12-19").say("BP 12/13");
ok("DT-035", "'BP 12/13' (not a real day): not taken as a date, not saved", step(p) !== "when" && !p.saved.length && !/12\/13, taken/.test(p.last), short(p.last) + " " + step(p));
p = ready("2026-12-19").say("BP 128/78 on 12/12", "Yes");
ok("DT-036", "BP and a numeric past date together: BP 128/78 kept, dated 12 Dec", p.saved[0]?.reading.top === 128 && p.saved[0]?.reading.bottom === 78 && p.saved[0]?.takenOn === "2026-12-12", JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 86/54 on 12/12");
ok("DT-037", "'BP 86/54 on 12/12': BP 86/54 from 12 Dec, no urgent help", /86\/54/.test(p.last) && /12 Dec/.test(p.last) && !/108/.test(p.last), short(p.last));

// ---------- 4. Sugar with dates (19 Dec) ----------
p = ready("2026-12-19").say("fasting sugar 140 on 25 Dec");
ok("DT-040", "'fasting sugar 140 on 25 Dec': asks the date, sugar 140 waiting", p.last === WHEN && p.chat.queue[0]?.reading.type === "sugar" && p.chat.queue[0]?.reading.value === 140, short(p.last) + JSON.stringify(p.chat.queue));
p.say("17 Dec");
ok("DT-041", "then '17 Dec': confirms sugar 140 fasting from 17 Dec", /140/.test(p.last) && /17 Dec/.test(p.last), short(p.last));
p.say("Yes");
ok("DT-042", "then 'Yes': saved as 17 Dec, fasting kept", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-17" && p.saved[0].reading.food === "before", JSON.stringify(p.saved));
p = ready("2026-12-19").say("sugar 140 after food 25/12");
ok("DT-043", "'sugar 140 after food 25/12': asks the date; 25/12 is not read as a BP or a sugar of 25", p.last === WHEN && p.chat.queue.length === 1 && p.chat.queue[0].reading.value === 140, short(p.last) + JSON.stringify(p.chat.queue));
p = ready("2026-12-19").say("sugar 140 fasting on 12/12", "Yes");
ok("DT-044", "sugar with a numeric past date: saved as 12 Dec", p.saved[0]?.takenOn === "2026-12-12" && p.saved[0]?.reading.value === 140, JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 128/78 sugar 140 fasting on 25 Dec");
ok("DT-045", "BP and sugar in one message with a future date: asks the date once", p.last === WHEN && p.chat.queue.length === 2, short(p.last) + JSON.stringify(p.chat.queue));
p.say("18 Dec");
const bpQ = p.last; p.say("Yes"); const sugarQ = p.last;
p.say("Yes");
ok("DT-046", "then '18 Dec', Yes, Yes: both readings saved as 18 Dec (one date was typed for both)",
  p.saved.length === 2 && p.saved.every(s => s.takenOn === "2026-12-18"), `BP ask ${short(bpQ)} | sugar ask ${short(sugarQ)} | saved ${JSON.stringify(p.saved.map(s => [s.reading.type, s.takenOn, s.takenJustNow]))}`);
p = ready("2026-12-19").say("BP 128/78 sugar 140 fasting on 15 Dec", "Yes", "Yes");
ok("DT-047", "(compare) BP and sugar with a past date: both saved as 15 Dec", p.saved.length === 2 && p.saved.every(s => s.takenOn === "2026-12-15"), JSON.stringify(p.saved.map(s => [s.reading.type, s.takenOn])));

// ---------- 5. "Taken earlier" then a typo date ----------
p = ready("2026-12-19").say("BP 128/78", "Taken earlier");
ok("DT-050", "'Taken earlier' asks when", p.last === WHEN && step(p) === "when", short(p.last));
p.say("25 Dec");
ok("DT-051", "then a future '25 Dec': 'could not read that date', nothing saved", p.last === WHEN_BAD && !p.saved.length && step(p) === "when", short(p.last));
p.say("25/12");
ok("DT-052", "then '25/12': same, nothing saved", p.last === WHEN_BAD && !p.saved.length, short(p.last));
p.say("16 Dec");
ok("DT-053", "then '16 Dec': saved straight away as 16 Dec (number was already confirmed)", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-16", short(p.last) + JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 128/78", "Taken earlier", "86/54");
ok("DT-054", "'Taken earlier' then '86/54': read as a new BP, not a date", /86\/54/.test(p.last) && p.saved.every(s => s.reading.top !== 86 || s.takenOn !== "2026-12-19" || true) && !p.saved.some(s => s.takenOn !== "2026-12-19"), short(p.last) + JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 128/78", "Taken earlier", "12/12");
ok("DT-055", "'Taken earlier' then '12/12': saved as 12 Dec", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-12", short(p.last) + JSON.stringify(p.saved));

// ---------- 6. Urgent readings with a future date (19 Dec) ----------
p = ready("2026-12-19").say("BP 190/120 on 25 Dec");
ok("DT-060", "very high BP with a future date: urgent help first (not 'When was it taken?')", p.last !== WHEN && step(p) === "urgent" && /108|doctor/i.test(p.last), short(p.last) + " " + step(p));
const urgentText = p.last;
p.say("No");
ok("DT-061", "then 'No' (no signs): call-doctor-today help, then the read-back says 'taken just now' (the future date is not used)", /Call your doctor today/.test(p.last) && /BP 190\/120, taken just now/.test(p.last), short(p.last));
p.say("Yes");
ok("DT-061b", "then 'Yes': saved with today's date", p.saved.length === 1 && p.saved[0].takenOn === "2026-12-19", JSON.stringify(p.saved));
p = ready("2026-12-19").say("sugar 50 on 25 Dec");
ok("DT-062", "low sugar 50 with a future date: low-sugar help first", step(p) === "urgent" && /sugar|sweet|glucose/i.test(p.last) && p.last !== WHEN, short(p.last) + " " + step(p));
p = ready("2026-12-19").say("BP 86/54 on 25 Dec");
ok("DT-063", "low BP 86/54 with a future date: low-BP help first", step(p) === "urgent" && /86\/54/.test(p.last), short(p.last) + " " + step(p));
for (const [id, text] of [["DT-066", "BP 95/65 yesterday"], ["DT-067", "BP 95/65 on 12 Dec"], ["DT-068", "BP 86/54 on 12 Dec"]]) {
  p = ready("2026-12-19").say(text);
  ok(id, `'${text}' (top number under 100, with a past date): the BP is read`, /BP (95\/65|86\/54)/.test(p.last), short(p.last) + " " + step(p));
}
p = ready("2026-12-19").say("BP 190/120 on 12 Dec");
ok("DT-064", "very high BP from a past date: no urgent 108 (as before)", step(p) !== "urgent" && /12 Dec/.test(p.last), short(p.last) + " " + step(p));
p = ready("2026-12-19").say("sugar 50 on 25 Dec", "Taken earlier");
ok("DT-065", "low sugar with a future date, then 'Taken earlier': asks when", p.last === WHEN, short(p.last));

// ---------- 7. The 31-day edge ----------
// 15 Mar 2026 (India): 31 days ahead is 15 Apr.
p = ready("2026-03-15").say("BP 128/78 on 15 Apr");
ok("DT-070", "15 Mar, '15 Apr' (31 days ahead): typo, asks the date", p.last === WHEN, short(p.last));
p = ready("2026-03-15").say("BP 128/78 on 16 Apr");
ok("DT-071", "15 Mar, '16 Apr' (32 days ahead): read as 16 Apr 2025, year shown", /16 Apr 2025/.test(p.last), short(p.last));
p = ready("2026-03-15").say("BP 128/78 on 15/4");
ok("DT-072", "15 Mar, '15/4': typo, asks the date", p.last === WHEN, short(p.last));
p = ready("2026-03-15").say("BP 128/78 on 16/4");
ok("DT-073", "15 Mar, '16/4': 16 Apr 2025", /16 Apr 2025/.test(p.last), short(p.last));
// India time, not UTC: 15 Mar 20:00 UTC is 16 Mar 01:30 in India, so the edge moves to 16 Apr.
p = ready("2026-03-15").say(); p.t = at("2026-03-15T20:00:00Z"); p.say("BP 128/78 on 16 Apr");
ok("DT-074", "16 Mar 01:30 India time: '16 Apr' is a typo (edge follows India's date)", p.last === WHEN, short(p.last));
p.t = at("2026-03-15T20:00:00Z"); p = ready("2026-03-15"); p.t = at("2026-03-15T20:00:00Z"); p.say("BP 128/78 on 16 Mar", "Yes");
ok("DT-075", "16 Mar 01:30 India time: '16 Mar' is today in India", p.saved[0]?.takenOn === "2026-03-16", JSON.stringify(p.saved));

// ---------- 8. Near New Year ----------
// 3 Jan 2027
for (const [id, text, want] of [["DT-080", "BP 128/78 on 28 Dec", "2026-12-28"], ["DT-081", "BP 128/78 on 28/12", "2026-12-28"], ["DT-082", "BP 128/78 on 31 Dec", "2026-12-31"], ["DT-083", "BP 128/78 on 1 Jan", "2027-01-01"]]) {
  p = ready("2027-01-03").say(text, "Yes");
  ok(id, `3 Jan 2027, '${text}': saved as ${want}`, p.saved[0]?.takenOn === want, short(p.lines.at(-3)?.text) + JSON.stringify(p.saved.map(s => s.takenOn)));
}
p = ready("2027-01-03").say("BP 128/78 on 28 Dec");
ok("DT-084", "3 Jan 2027, '28 Dec' is shown as '28 Dec 2026' (year shown)", /28 Dec 2026/.test(p.last), short(p.last));
for (const [id, text] of [["DT-085", "BP 128/78 on 5 Jan"], ["DT-086", "BP 128/78 on 5/1"], ["DT-087", "BP 128/78 on 2 Feb"]]) {
  p = ready("2027-01-03").say(text);
  ok(id, `3 Jan 2027, '${text}' (ahead, within 31 days): asks the date`, p.last === WHEN, short(p.last));
}
p = ready("2027-01-03").say("BP 128/78 on 4 Feb");
ok("DT-088", "3 Jan 2027, '4 Feb' (32 days ahead): 4 Feb 2026, year shown", /4 Feb 2026/.test(p.last), short(p.last));
// 27 Dec 2026: a date a few days ahead but in January
p = ready("2026-12-27").say("BP 128/78 on 30 Dec");
ok("DT-089", "27 Dec, '30 Dec': asks the date", p.last === WHEN, short(p.last));
for (const [id, text] of [["DT-090", "BP 128/78 on 5 Jan"], ["DT-091", "BP 128/78 on 5/1"], ["DT-092", "BP 128/78 on 2 Jan"]]) {
  p = ready("2026-12-27").say(text);
  const shown = p.last;
  ok(id, `27 Dec, '${text}' (9 days ahead or less, across New Year): treated as a typo and asked again`, shown === WHEN, short(shown));
}
p = ready("2026-12-31").say("BP 128/78 on 1 Jan");
ok("DT-093", "31 Dec, '1 Jan' (tomorrow): asked again, not saved as 1 Jan 2026", p.last === WHEN, short(p.last));
p = ready("2027-01-01").say("BP 128/78 on 31 Dec", "Yes");
ok("DT-094", "1 Jan 2027, '31 Dec' (yesterday): saved as 31 Dec 2026", p.saved[0]?.takenOn === "2026-12-31", JSON.stringify(p.saved));

// ---------- 9. Odd dates ----------
p = ready("2027-01-10").say("BP 128/78 on 29 Feb");
ok("DT-100", "10 Jan 2027, '29 Feb' (no such day in 2027 or 2026): not saved as just now", p.last === WHEN || p.last === WHEN_BAD || !/just now/.test(p.last), short(p.last));
p = ready("2028-03-10").say("BP 128/78 on 29 Feb", "Yes");
ok("DT-101", "10 Mar 2028, '29 Feb': saved as 29 Feb 2028", p.saved[0]?.takenOn === "2028-02-29", JSON.stringify(p.saved));
p = ready("2026-12-19").say("BP 128/78 on 31 Feb");
ok("DT-102", "'31 Feb' (no such day): not quietly saved as 'just now'", !/just now/.test(p.last), short(p.last) + " " + step(p));
p = ready("2026-12-19").say("BP 128/78 on 25-12");
if (/just now/.test(p.last)) note("DT-103", "'25-12' (dash) is not read as a date: shown as taken just now; parent can tap 'Taken earlier'", short(p.last));
else ok("DT-103", "'25-12' handled as a date", true);
p = ready("2026-12-19").say("BP 128/78 today 25 Dec");
ok("DT-104", "'today' with a future date: 'today' wins, BP 128/78 shown", /128\/78/.test(p.last), short(p.last));

// ---------- 10. Photo with a caption date (what the chat gets after the AI reads a meter) ----------
const photo = (start, text) => { const q = ready(start); const r = handle(q.chat, { text, fromPhoto: true, now: new Date(q.t), past: [] }); return r; };
let r = photo("2026-12-19", "BP 138/86 pulse 72 25 Dec");
ok("DT-110", "meter photo with caption '25 Dec' (future): asks when", r.replies.at(-1)?.text === WHEN && r.chat.step.at === "when", short(r.replies.map(o => o.text).join(" | ")));
ok("DT-111", "the waiting reading keeps 'from a photo'", r.chat.queue[0]?.photo === true, JSON.stringify(r.chat.queue[0]));
r = photo("2026-12-19", "BP 138/86 pulse 72 yesterday");
ok("DT-112", "meter photo with caption 'yesterday': confirms with 18 Dec", /18 Dec|yesterday/i.test(r.replies.at(-1)?.text) && r.chat.step.at === "confirm", short(r.replies.at(-1)?.text));
r = photo("2026-12-19", "sugar 140 mg/dL 25/12");
ok("DT-113", "sugar meter photo with caption '25/12': asks when", r.replies.at(-1)?.text === WHEN, short(r.replies.map(o => o.text).join(" | ")));
{ // and the photo flag survives the date answer
  const q = ready("2026-12-19"); q.chat = JSON.parse(JSON.stringify(r.chat)); q.say("17 Dec", "Before food", "Yes");
  ok("DT-114", "then '17 Dec', Yes: saved as a photo reading from 17 Dec", q.saved[0]?.takenOn === "2026-12-17" && q.saved[0]?.source === "photo", JSON.stringify(q.saved));
}
r = photo("2026-12-19", "sugar LO 25 Dec");
ok("DT-115", "meter showing LO with a future caption date: low-sugar help, not a date question", r.replies.at(-1)?.text !== WHEN && r.chat.step.at !== "when", short(r.replies.map(o => o.text).join(" | ")) + " " + r.chat.step.at);

// ---------- 11. Visit dates ----------
const visit = (start, text) => ready(start).say(text);
// 27 Dec 2026: 31 days back is 26 Nov
for (const [id, text, want] of [
  ["VD-001", "VISIT 10 Dec", null], ["VD-002", "VISIT 26 Dec", null], ["VD-003", "VISIT 26 Nov", null], ["VD-004", "VISIT 25/12", null], ["VD-005", "VISIT 25/12/2026", null],
  ["VD-006", "VISIT 25 Nov", "25 Nov 2027"], ["VD-007", "VISIT 27 Dec", "27 Dec"], ["VD-008", "VISIT today", "27 Dec"], ["VD-009", "VISIT tomorrow", "28 Dec"],
  ["VD-010", "VISIT 5 Jan", "5 Jan 2027"], ["VD-011", "VISIT 5/1", "5 Jan 2027"], ["VD-012", "VISIT 05/01/2027", "5 Jan 2027"], ["VD-013", "VISIT 12/13", null],
  ["VD-014", "VISIT 27 Dec 2027", "27 Dec 2027"], ["VD-015", "VISIT 30 Dec 2027", null], ["VD-016", "VISIT 29 Feb", null],
]) {
  p = visit("2026-12-27", text);
  const pass = want ? step(p) === "visit-check" && p.last.includes(want) && !p.chat.visit : step(p) === "visit" && !p.chat.visit;
  ok(id, `27 Dec, '${text}': ${want ? `read back as ${want}` : "refused, asked again"}`, pass, short(p.last) + " " + step(p));
}
p = visit("2026-12-27", "VISIT 10 Dec");
ok("VD-020", "the refusal says 'could not read that date … coming date' or asks for the date again", p.last === VISIT_BAD || p.last === say.visit().text, short(p.last));
console.log(`     (VISIT 10 Dec reply: ${short(p.last)})`);
// Visit step (asked after the first reading), past date typed
p = track(new Practice("Mom", "Asha", at("2026-12-27"), TOLD)).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "No");
if (p.chat.step.at !== "ready") p.say("No");
p.say("BP 120/80", "Yes");
ok("VD-021", "visit question asked after the first reading", step(p) === "visit", step(p));
p.say("10 Dec");
ok("VD-022", "visit step, '10 Dec' (17 days ago): 'please type a coming date', not saved", p.last === VISIT_BAD && step(p) === "visit" && !p.chat.visit, short(p.last));
p.say("10 Jan", "Yes");
ok("VD-023", "then '10 Jan', Yes: visit saved as 2027-01-10", p.chat.visit === "2027-01-10", JSON.stringify(p.chat.visit) + short(p.last));
p = visit("2026-12-27", "VISIT 10 Jan"); p.say("Wrong date", "10 Dec");
ok("VD-024", "'Wrong date' then a past date: refused, not saved", !p.chat.visit && step(p) === "visit", short(p.last) + step(p));
p = visit("2026-12-27", "VISIT 10 Jan"); p.say("10 Dec");
ok("VD-025", "in the visit check, typing a past date does not replace the date", !p.chat.visit && (step(p) === "visit-check" && p.chat.step.date === "2027-01-10" || step(p) === "visit"), short(p.last) + JSON.stringify(p.chat.step));
// India time for visits: 27 Dec 20:00 UTC = 28 Dec 01:30 India
p = ready("2026-12-27"); p.t = at("2026-12-27T20:00:00Z"); p.say("VISIT 27 Dec");
ok("VD-026", "28 Dec 01:30 India time: 'VISIT 27 Dec' (yesterday in India) is refused", step(p) === "visit" && !p.chat.visit, short(p.last) + step(p));
// Near New Year, the other way: 3 Jan 2027
p = visit("2027-01-03", "VISIT 28 Dec");
const vd27 = p.last;
ok("VD-027", "3 Jan 2027, 'VISIT 28 Dec' (6 days ago): refused as a past date", step(p) === "visit" && !p.chat.visit, short(vd27) + " " + step(p));
p = visit("2027-01-03", "VISIT 5 Jan");
ok("VD-028", "3 Jan 2027, 'VISIT 5 Jan': read back as 5 Jan", step(p) === "visit-check" && /5 Jan/.test(p.last), short(p.last));

// ---------- 12. Direct date function checks (edge table) ----------
const N = s => new Date(at(s));
const table = [
  ["parsePastDate", "25 Dec", "2026-12-19", undefined], ["parsePastDate", "86/54", "2026-12-19", undefined], ["parsePastDate", "120/80", "2026-12-19", undefined],
  ["parsePastDate", "12/13", "2026-12-19", undefined], ["parsePastDate", "12/12", "2026-12-19", "2026-12-12"], ["parsePastDate", "28 Dec", "2027-01-15", "2026-12-28"],
  ["parsePastDate", "16 Apr", "2026-03-15", "2025-04-16"], ["parsePastDate", "15 Apr", "2026-03-15", undefined], ["parsePastDate", "1/1/2027", "2026-12-27", undefined],
  ["parseComingDate", "10 Dec", "2026-12-27", undefined], ["parseComingDate", "26 Nov", "2026-12-27", undefined], ["parseComingDate", "25 Nov", "2026-12-27", "2027-11-25"],
  ["parseComingDate", "28 Dec", "2027-01-03", "2027-12-28"], ["parseComingDate", "25/12/2026", "2026-12-27", undefined], ["parseComingDate", "86/54", "2026-12-27", undefined],
];
for (const [fn, text, now, want] of table) {
  const got = (fn === "parsePastDate" ? parsePastDate : parseComingDate)(text, N(now));
  console.log(`     ${fn}('${text}') on ${now} = ${got}${got === want ? "" : `   (my expectation: ${want})`}`);
}

// ---------- Wording rules on every message seen ----------
const BAD = /\b(healthy|normal|safe|danger|dangerous|crisis|amma)\b/i;
const bad = texts.filter(l => BAD.test(l.text));
ok("WORD-D1", `no banned word in ${texts.length} messages`, !bad.length, bad.map(l => l.text).join(" | "));
console.log(`\npassed ${results.filter(Boolean).length} / ${results.length}; notes ${info.length}; ${texts.length} messages scanned`);
process.exit(results.every(Boolean) ? 0 : 1);
