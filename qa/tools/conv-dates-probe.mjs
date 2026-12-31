// Probes behind conv-dates.mjs failures. Run from ~/famcare: node qa/tools/conv-dates-probe.mjs
import { Practice } from "../../src/practice.ts";
import { handle } from "../../src/conversation.ts";
const TOLD = { bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 };
const ready = (d = "2026-12-19") => { const p = new Practice("Mom", "Asha", Date.parse(d + "T04:00:00Z"), TOLD).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "No"); if (p.chat.step.at !== "ready") p.say("No"); p.say("BP 120/80", "Yes"); if (p.chat.step.at === "visit") p.say("Not booked yet"); p.saved = []; return p; };
const show = (label, p) => console.log(`\n## ${label}\n  last: ${JSON.stringify(p.last)}\n  step: ${p.chat.step.at}  queue: ${JSON.stringify(p.chat.queue.map(q => [q.reading, q.takenOn ?? "-", q.photo ?? "-"]))}\n  saved: ${JSON.stringify(p.saved.map(s => [s.reading.type, s.reading.top ?? s.reading.value, s.takenOn, s.source]))}`);
let p;
p = ready().say("BP 128/78 on 25 Dec", "BP 130/80 on 26 Dec", "18 Dec", "Yes"); show("DT-016 continue: new BP with future date replaces? after 18 Dec + Yes", p);
p.say("Yes"); show("  ...and one more Yes", p);
p = ready().say("BP 128/78", "BP 130/80 on 15 Dec"); show("compare: new BP with past date while confirming 128/78", p);
for (const t of ["BP 86/54", "BP 86/54 on 25 Dec", "BP 95/65 on 25 Dec", "BP 95/65 on 12 Dec", "BP 95/65 yesterday", "BP 86/54 on 12/12", "BP 95/65 on 25/12", "sugar 95 on 25 Dec", "BP 128/78 on 31 Feb"]) show(t, ready().say(t));
p = ready().say("BP 190/120"); show("plain BP 190/120", p); p.say("Yes"); show("  then Yes", p);
p = ready().say("BP 190/120 on 25 Dec"); p.say("No"); show("BP 190/120 on 25 Dec then No", p);
p = ready().say("BP 190/120"); p.say("No"); show("plain BP 190/120 then No", p);
// photo with future caption date
let q = ready(); const r = handle(q.chat, { text: "sugar 140 mg/dL 25/12", fromPhoto: true, now: new Date(q.t), past: [] });
q.chat = JSON.parse(JSON.stringify(r.chat)); console.log("\n## photo step after caption 25/12:", r.chat.step.at, JSON.stringify(r.chat.queue));
q.say("17 Dec"); show("photo then 17 Dec", q); q.say("Yes"); show("photo then Yes", q); q.say("Before food"); show("photo then Before food", q); q.say("Yes"); show("photo then Yes", q);
q = ready(); const r2 = handle(q.chat, { text: "sugar 140 mg/dL before food 15 Dec", fromPhoto: true, now: new Date(q.t), past: [] }); console.log("\n## compare photo past caption queue:", JSON.stringify(r2.chat.queue));
for (const [d, t] of [["2026-12-27", "BP 128/78 on 5 Jan"], ["2027-01-03", "VISIT 28 Dec"]]) { p = ready(d).say(t, "Yes"); show(`${d} ${t} then Yes`, p); console.log("  visit:", p.chat.visit); }
