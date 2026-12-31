// 29 Dec round 2: hard checks of the bot fixes (BP with a date whose digits overlap the BP, "When was it taken?" kept for
// readings with an unusable date, the date going only on readings from the same dated message) and the server name check.
// Drives the real chat code (src/practice.ts and handle). No database, no cost.  Run from ~/famcare: node qa/tools/conv-round2-29dec.mjs
import { Practice } from "../../src/practice.ts";
import { handle, parsePastDate } from "../../src/conversation.ts";
import { say } from "../../src/messages.ts";
import { checkInvite } from "../../convex/inviteForm.ts";

const results = [], texts = [];
const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)}`); };
const info = (...a) => console.log("     ", ...a);
const short = s => JSON.stringify(String(s).slice(0, 300));
const track = p => { const o = p.say.bind(p); p.say = (...t) => { o(...t); for (const l of p.lines.slice(p._n ?? 0)) if (l.from === "famcare") texts.push(l.text); p._n = p.lines.length; return p; }; return p; };
const at = s => Date.parse(s.length === 10 ? `${s}T04:00:00Z` : s); // 09:30 India
const TOLD = { bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 };
const ready = start => {
  const p = track(new Practice("Mom", "Asha", at(start), TOLD)).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "No");
  if (p.chat.step.at !== "ready") p.say("No");
  p.say("BP 120/80", "Yes"); if (p.chat.step.at === "visit") p.say("Not booked yet");
  p.saved = []; p.notes = []; p._mark = p.lines.length; return p;
};
const step = p => p.chat.step.at;
const WHEN = say.when().text;
const allText = p => p.lines.slice(p._mark ?? 0).filter(l => l.from === "famcare").map(l => l.text).join("\n---\n");
const savedList = p => JSON.stringify(p.saved.map(s => [s.reading.type === "bp" ? `${s.reading.top}/${s.reading.bottom}` : `${s.reading.value}`, s.takenJustNow ? "just now" : s.takenOn, s.source]));
// Answers whatever is asked until the chat is ready (or 8 turns). `when` is what to say at "When was it taken?".
const drive = (p, when = "yesterday") => {
  for (let i = 0; i < 8; i++) {
    const s = step(p);
    if (s === "urgent" || s === "signs" || s === "paused") p.say("No");
    else if (s === "when") p.say(when);
    else if (s === "confirm") p.say("Yes");
    else if (s === "food") p.say("Before food");
    else if (s === "visit") p.say("Not booked yet");
    else if (s === "whose") p.say("Mine");
    else break;
  }
  return p;
};
const photo = (p, text) => { p.lines.push({ from: "parent", text: "(photo) " + text, at: new Date(p.t).toISOString() }); const r = handle(p.chat, { text, fromPhoto: true, now: new Date(p.t), past: [] }); p["use"](r); for (const o of r.replies) texts.push(o.text); return p; };
const NOW = "2026-12-29", YEST = "2026-12-28";

// ===== 1. BP with a number date whose digits also appear in the BP =====
const named = [
  ["R1-01", "BP 112/70 on 12/7", 112, 70, "2026-07-12"],
  ["R1-02", "BP 101/71 on 1/7", 101, 71, "2026-07-01"],
  ["R1-03", "BP 172/112 on 2/11", 172, 112, "2026-11-02"],
  ["R1-04", "BP 130/110 on 30/11", 130, 110, "2026-11-30"],
  ["R1-05", "BP 165/105 on 5/10", 165, 105, "2026-10-05"],
  ["R1-06", "BP 111/71 on 11/7", 111, 71, "2026-07-11"],
  ["R1-07", "BP 121/81 on 21/8", 121, 81, "2026-08-21"],
  ["R1-08", "BP 128/78 on 28/7", 128, 78, "2026-07-28"],
  ["R1-09", "on 2/11 BP 172/112", 172, 112, "2026-11-02"],
  ["R1-10", "2/11 172/112", 172, 112, "2026-11-02"],
  ["R1-11", "172/112 on 2/11", 172, 112, "2026-11-02"],
  ["R1-12", "BP 172/112 on 2/11/2026", 172, 112, "2026-11-02"],
  ["R1-13", "bp 172/112, 2/11", 172, 112, "2026-11-02"],
  ["R1-14", "BP 120/80 on 12/12", 120, 80, "2026-12-12"],
  ["R1-15", "BP 112/12 on 12/12", null, null, null], // odd BP: must not be read as anything wrong silently
  ["R1-16", "BP 150/100 on 10/10", 150, 100, "2026-10-10"],
  ["R1-17", "BP 110/100 on 10/10", 110, 100, "2026-10-10"],
  ["R1-18", "BP 141/91 on 1/9", 141, 91, "2026-09-01"],
  ["R1-19", "BP 172/112 on 2 Nov", 172, 112, "2026-11-02"],
  ["R1-20", "BP 142/100 yesterday", 142, 100, YEST],
];
for (const [id, text, top, bottom, date] of named) {
  const p = drive(ready(NOW).say(text)); const t = allText(p);
  if (top === null) { info(`${id} odd input '${text}':`, short(t), savedList(p)); continue; }
  ok(id, `'${text}': saved ${top}/${bottom} dated ${date}, no 'misread'`, p.saved.length === 1 && p.saved[0].reading.top === top && p.saved[0].reading.bottom === bottom && p.saved[0].takenOn === date && !/misread/i.test(t), savedList(p) + " " + short(t));
}
// On 3 Jan, early-January dates (the case that broke).
for (const [id, text, top, bottom, date] of [["R1-30", "BP 142/100 on 2/1", 142, 100, "2027-01-02"], ["R1-31", "BP 112/70 on 1/1", 112, 70, "2027-01-01"], ["R1-32", "BP 101/71 on 31/12", 101, 71, "2026-12-31"], ["R1-33", "BP 131/101 on 1/1/2027", 131, 101, "2027-01-01"]]) {
  const p = drive(ready("2027-01-03").say(text)); const t = allText(p);
  ok(id, `3 Jan, '${text}': saved ${top}/${bottom} dated ${date}`, p.saved.length === 1 && p.saved[0].reading.top === top && p.saved[0].reading.bottom === bottom && p.saved[0].takenOn === date && !/misread/i.test(t), savedList(p) + " " + short(t));
}
// Sweep: many BPs x many dates. A past date must be kept; a date up to 31 days ahead must be asked ("When was it taken?"), never "just now".
{
  let n = 0, bad = [];
  const tops = [95, 100, 101, 110, 111, 112, 120, 121, 128, 130, 131, 140, 141, 142, 150, 160, 165, 170, 172, 179], bottoms = [60, 61, 70, 71, 80, 81, 90, 91, 100, 101, 105, 110, 111, 112, 119];
  const dates = []; for (let m = 1; m <= 12; m++) for (const d of [1, 2, 5, 10, 11, 12, 20, 21, 28, 30, 31]) dates.push(`${d}/${m}`);
  for (const top of tops) for (const bottom of bottoms) {
    if (bottom >= top) continue;
    for (const dm of dates) {
      if ((n++ % 7) !== 0) continue; // every 7th combination keeps the run short
      const want = parsePastDate(dm, new Date(at(NOW)));
      const [d, m] = dm.split("/").map(Number); const real = new Date(Date.UTC(2026, m - 1, d)).getUTCMonth() === m - 1;
      const p = ready(NOW).say(`BP ${top}/${bottom} on ${dm}`); const first = allText(p), s0 = step(p);
      drive(p, "yesterday");
      const got = p.saved[0];
      const expectDate = want ?? YEST; // no usable date -> asked, answered "yesterday"
      const fine = p.saved.length === 1 && got.reading.top === top && got.reading.bottom === bottom && !/misread/i.test(first) &&
        (want ? got.takenOn === want : (s0 === "when" || s0 === "urgent" || s0 === "signs") && (got.takenOn === expectDate || s0 !== "when"));
      if (!fine) bad.push(`BP ${top}/${bottom} on ${dm}${real ? "" : " (no such day)"}: first step ${s0}, saved ${savedList(p)}, first reply ${short(first).slice(0, 120)}`);
    }
  }
  const tried = Math.ceil(n / 7);
  ok("R1-SWEEP", `${tried} BP + number date combinations: right numbers, right date (or asked), never 'misread'`, !bad.length, `${bad.length} wrong, e.g. ` + bad.slice(0, 4).join(" | "));
  if (bad.length) info("sweep wrong examples:", bad.slice(0, 12).join("\n       "));
}
// Readings dated "now" with odd date styles, for the report only.
for (const t of ["BP 172/112 on 2/11/26", "BP 172/112 on 2-11", "BP 172/112 on 2.11", "BP 120/80 on 12-12-2026"]) { const p = ready(NOW).say(t); info(`odd date style '${t}':`, short(p.last), step(p)); }

// ===== 2. Unusable date, then another reading =====
let p = ready(NOW).say("BP 128/78 on 5 Jan");
ok("R2-01", "'BP 128/78 on 5 Jan' (future): 'When was it taken?'", step(p) === "when" && p.last.includes(WHEN), short(p.last));
p.say("sugar 110 fasting"); const r2a = allText(p);
info("R2 after the sugar:", short(p.last), step(p));
drive(p, "yesterday");
const bp2 = p.saved.find(s => s.reading.type === "bp"), su2 = p.saved.find(s => s.reading.type === "sugar");
ok("R2-02", "...then sugar in a second message: BP saved with the date given (28 Dec), never 'just now'", bp2?.takenOn === YEST && !/128\/78, taken just now/.test(allText(p)), savedList(p) + short(allText(p)));
ok("R2-03", "...the sugar keeps 'just now' (the date answer does not go on it)", su2?.takenJustNow === true, savedList(p));
ok("R2-04", "...both saved once, numbers unchanged", p.saved.length === 2 && bp2.reading.top === 128 && su2.reading.value === 110, savedList(p));

p = ready(NOW).say("sugar 110 fasting on 5 Jan");
ok("R2-05", "sugar with a future date: 'When was it taken?'", step(p) === "when", short(p.last));
p.say("BP 128/78"); info("R2 sugar-first, after BP typed:", short(p.last), step(p));
drive(p, "yesterday");
let bpx = p.saved.find(s => s.reading.type === "bp"), sux = p.saved.find(s => s.reading.type === "sugar");
ok("R2-06", "sugar first (bad date), BP second: sugar gets the date given, BP stays 'just now'", sux?.takenOn === YEST && !sux.takenJustNow && bpx?.takenJustNow === true && p.saved.length === 2, savedList(p) + short(allText(p)));

p = drive(ready(NOW).say("BP 128/78 and sugar 110 fasting on 5 Jan"), "yesterday");
ok("R2-07", "BP + sugar in ONE message with a future date: asked once, both get the date given", p.saved.length === 2 && p.saved.every(s => s.takenOn === YEST) && (allText(p).match(/When was it taken/g) ?? []).length === 1, savedList(p) + short(allText(p)));
p = drive(ready(NOW).say("sugar 110 fasting, BP 128/78 on 5 Jan"), "yesterday");
ok("R2-08", "sugar + BP in one message (other order), future date: both get the date given", p.saved.length === 2 && p.saved.every(s => s.takenOn === YEST), savedList(p) + short(allText(p)));

p = ready(NOW).say("BP 128/78 on 5 Jan", "sugar 110 fasting on 6 Jan"); info("R2 two bad-dated messages, after 2nd:", short(p.last), step(p));
drive(p, "yesterday"); const t9 = allText(p);
bpx = p.saved.find(s => s.reading.type === "bp"); sux = p.saved.find(s => s.reading.type === "sugar");
ok("R2-09", "during 'When was it taken?' for a BP, 'sugar 110 fasting on 6 Jan' (future date): the sugar is kept (asked about), not lost", p.saved.length === 2 && !!sux, savedList(p) + " when-asked " + (t9.match(/When was it taken/g) ?? []).length + short(t9));

p = ready(NOW).say("BP 128/78 on 5 Jan", "sugar 110 fasting yesterday"); drive(p, "2 days ago");
bpx = p.saved.find(s => s.reading.type === "bp"); sux = p.saved.find(s => s.reading.type === "sugar");
ok("R2-10", "BP bad date, then 'sugar 110 fasting yesterday': BP gets the answer (27 Dec), sugar keeps 28 Dec", bpx?.takenOn === "2026-12-27" && sux?.takenOn === YEST, savedList(p) + short(allText(p)));

p = ready(NOW).say("BP 128/78 on 5 Jan", "BP 130/80"); drive(p, "yesterday");
ok("R2-11", "BP bad date, then a corrected BP with no date: one BP saved (130/80), not two", p.saved.length === 1 && p.saved[0].reading.top === 130, savedList(p) + short(allText(p)));
info("R2-11 date on the corrected BP:", savedList(p));

p = ready(NOW).say("BP 128/78 on 5 Jan", "6 Jan"); info("R2 answering the date question with another future date:", short(p.last), step(p));
ok("R2-12", "answering 'When was it taken?' with another future date: not accepted, still asking", step(p) === "when" && p.saved.length === 0, short(p.last) + step(p));
p.say("today"); drive(p);
ok("R2-13", "...then 'today': saved dated today", p.saved.length === 1 && (p.saved[0].takenOn === NOW || !p.saved[0].takenOn), savedList(p));

for (const ans of ["just now", "now", "this morning", "not sure", "I don't know"]) { p = ready(NOW).say("BP 128/78 on 5 Jan", ans); info(`R2 answer '${ans}' to 'When was it taken?':`, short(p.last), step(p), savedList(p)); }

p = ready(NOW).say("BP 185/125 on 5 Jan"); const urg = allText(p);
ok("R2-14", "very high BP with a future date: help first (not 'When was it taken?' first)", step(p) === "urgent" || /108/.test(urg), short(urg) + step(p));
drive(p, "yesterday"); info("R2 very high BP 5 Jan, whole exchange:", short(allText(p)), savedList(p));
p = ready(NOW).say("BP 86/54 on 5 Jan"); drive(p, "yesterday"); info("R2 low BP 5 Jan, whole exchange:", short(allText(p)), savedList(p));

// A sugar typed with a date while "When was it taken?" waits for a BP.
for (const [id, second, want] of [["R2-15", "sugar 110 fasting on 12 Dec", "2026-12-12"], ["R2-16", "sugar 110 fasting 12/12", "2026-12-12"], ["R2-17", "sugar 110 fasting on 20 Dec", "2026-12-20"]]) {
  p = ready(NOW).say("BP 128/78 on 5 Jan", second); const mid = p.last; drive(p, "yesterday");
  bpx = p.saved.find(s => s.reading.type === "bp"); sux = p.saved.find(s => s.reading.type === "sugar");
  ok(id, `BP on 5 Jan asked; then '${second}': BP gets 28 Dec, sugar kept dated ${want}`, bpx?.takenOn === YEST && sux?.takenOn === want, savedList(p) + " reply to 2nd msg " + short(mid));
}
p = ready(NOW).say("sugar 110 fasting on 5 Jan", "BP 130/80 on 12 Dec"); const midb = p.last; drive(p, "yesterday");
bpx = p.saved.find(s => s.reading.type === "bp"); sux = p.saved.find(s => s.reading.type === "sugar");
ok("R2-18", "sugar on 5 Jan asked; then 'BP 130/80 on 12 Dec': sugar 28 Dec, BP 12 Dec", sux?.takenOn === YEST && bpx?.takenOn === "2026-12-12", savedList(p) + " reply to 2nd msg " + short(midb));
p = ready(NOW).say("BP 128/78 on 5 Jan", "sugar 110 fasting on 31 Feb"); drive(p, "yesterday");
sux = p.saved.find(s => s.reading.type === "sugar");
ok("R2-19", "BP on 5 Jan, then (another message) 'sugar 110 fasting on 31 Feb': the BP's date answer does not go on the sugar", sux && sux.takenOn !== YEST || (allText(p).match(/When was it taken/g) ?? []).length >= 2, savedList(p) + " when-asked " + (allText(p).match(/When was it taken/g) ?? []).length);

// Photo captions with a bad date.
p = photo(ready(NOW), "BP 128/78 on 5 Jan");
ok("R2-20", "photo, caption 'BP 128/78 on 5 Jan': 'When was it taken?'", step(p) === "when", short(p.last));
drive(p, "yesterday");
ok("R2-21", "...answered 'yesterday': saved once as a photo reading dated 28 Dec", p.saved.length === 1 && p.saved[0].source === "photo" && p.saved[0].takenOn === YEST, savedList(p));
p = photo(ready(NOW), "BP 128/78 on 5 Jan"); photo(p, "sugar 110 fasting"); drive(p, "yesterday");
bpx = p.saved.find(s => s.reading.type === "bp"); sux = p.saved.find(s => s.reading.type === "sugar");
ok("R2-22", "photo BP (future caption), then a photo sugar: BP gets the answer, sugar 'just now', both photo", bpx?.takenOn === YEST && sux?.takenJustNow === true && bpx.source === "photo" && sux.source === "photo", savedList(p) + short(allText(p)));
p = photo(ready(NOW), "BP 172/112 on 2/11"); drive(p);
ok("R2-23", "photo caption 'BP 172/112 on 2/11': saved 172/112 dated 2 Nov, photo", p.saved.length === 1 && p.saved[0].reading.top === 172 && p.saved[0].takenOn === "2026-11-02" && p.saved[0].source === "photo", savedList(p) + short(allText(p)));

// Plain readings are unchanged.
p = drive(ready(NOW).say("BP 128/78"));
ok("R2-30", "plain 'BP 128/78': saved 'just now', no date question", p.saved.length === 1 && p.saved[0].takenJustNow && !/When was it taken/.test(allText(p)), savedList(p));
p = drive(ready(NOW).say("BP 128/78 on 28 Dec"));
ok("R2-31", "'BP 128/78 on 28 Dec': saved 28 Dec, no date question", p.saved[0]?.takenOn === YEST && !/When was it taken/.test(allText(p)), savedList(p));
p = drive(ready(NOW).say("BP 128/78 today"));
ok("R2-32", "'BP 128/78 today': no date question", p.saved.length === 1 && !/When was it taken/.test(allText(p)), savedList(p));
p = drive(ready(NOW).say("Dad's BP 128/78 on 5 Jan"), "yesterday"); info("someone else's BP with a future date:", short(allText(p)), savedList(p));

// ===== 4. Server name check =====
const one = [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }], both = [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }, { parent: "Dad", bp: "no", diabetes: "no", lang: "en" }];
const inv = (child, parents = one) => checkInvite({ child, parents });
for (const c of ["Mom.", "Mommy!", "My mom", "my Mom", "Amma ji", "Amma-ji", "Mama", "Mumma", "Mataji", "Pitaji", "Papa ji", "PAPA JI", "அம்மா", "அப்பா", "Mom1", "  dad  ", "Dad ji", "My Dad.", "Pappa"]) {
  const r = inv(c); ok("N-" + c.trim(), `child name '${c}' refused`, !r.ok && r.field === "child" && r.message === "Please type your own name. Mom will see it in the chat.", r);
}
let r = inv("Asha", [{ parent: "Asha", bp: "yes", diabetes: "no", lang: "en" }]); ok("N-same", "child = parent's name ('Asha'/'Asha'): refused", !r.ok && r.field === "child", r);
r = inv("Asha.", [{ parent: "asha", bp: "yes", diabetes: "no", lang: "en" }]); ok("N-same2", "'Asha.' vs 'asha': refused", !r.ok && r.field === "child", r);
r = inv("Mumma", both); ok("N-both", "two parents: message says 'Mom and Dad will see it in the chat.'", !r.ok && r.message === "Please type your own name. Mom and Dad will see it in the chat.", r);
r = inv("Arun", [{ parent: "Arun", bp: "yes", diabetes: "no", lang: "en" }, { parent: "Dad", bp: "no", diabetes: "no", lang: "en" }]); ok("N-both-same", "child = second parent's name... (first parent 'Arun'): refused", !r.ok && r.field === "child", r);
for (const c of ["Mohan", "Amar", "Maya", "Mamta", "Papan", "Pappu", "Momin", "Madhu", "Ma Li", "Amma Asha", "Babu", "Manju", "Abbas", "Paari", "Maa Durga Das", "Asha"]) {
  r = inv(c); ok("N-ok-" + c, `'${c}' accepted (a real name)`, r.ok, r);
}
const still = ["Mommy ji", "Mummyji", "Ammaji", "Appaji", "Mamma", "Mammi", "Son", "Daughter", "Mom and Dad", "Mom & Dad", "माँ", "पिताजी", "Amma.ji", "Ammaa", "Mother-in-law", "My mother"].filter(c => inv(c).ok);
info("names still NOT refused (for the report):", JSON.stringify(still));

// ===== Wording rules over every message =====
const bad = texts.filter(t => /\b(healthy|normal|safe|danger|dangerous|crisis|amma)\b/i.test(t) || /blood pressure/i.test(t) && !/\(BP\)/.test(t));
ok("WORD", `no banned words in ${texts.length} messages`, !bad.length, bad.slice(0, 3));
const fails = results.filter(r => !r.pass);
console.log(`passed ${results.length - fails.length} / ${results.length}; ${texts.length} messages scanned`);
process.exit(fails.length ? 1 : 0);
