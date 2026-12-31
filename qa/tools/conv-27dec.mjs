// 27 Dec regression: kidney/heart asked in the chat when the form leaves it out; BP/Sugar/Report taps; "hi"/"start" after
// "Wrong number"; softer 108 wording in everyday messages. Drives the real chat code (src/practice.ts). No database, no cost.
// Run from ~/famcare:  node qa/tools/conv-27dec.mjs
import { Practice } from "../../src/practice.ts";
import { say, MENU } from "../../src/messages.ts";
import { childView } from "../../src/childView.ts";
import { targetsFor } from "../../src/rules.ts";

const results = [], texts = [];
const ok = (id, name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + String(detail).slice(0, 260)}`); };
const short = s => JSON.stringify(String(s).slice(0, 200));
const track = p => { const o = p.say.bind(p); p.say = (...t) => { o(...t); for (const l of p.lines.slice(p._n ?? 0)) if (l.from === "famcare") texts.push(l); p._n = p.lines.length; return p; }; return p; };
const fam = (told, ...a) => track(new Practice("Mom", "Asha", Date.parse("2026-12-19T04:00:00Z"), told, ...a));
const KH = "Has a doctor told you that you have kidney or heart disease?";

// ---------- Kidney / heart left out of the form ----------
// What the form sends now: hypertension yes, diabetes no, age 64, no kidneyHeart (server leaves it out of "told").
const TOLD = { bp: "yes", diabetes: "no", age: 64 };
let p = fam(TOLD).say("Hi", "I agree", "I agree");
ok("KH-001", "read-back has no kidney/heart line when the form left it out", /Asha told us/.test(p.last) && !/Kidney/i.test(p.last), short(p.last));
p.say("Yes, that's right");
ok("KH-002", "after the read-back, kind of hypertension asked first", /hypertension, or borderline/.test(p.last), short(p.last));
p.say("Hypertension");
ok("KH-003", "then the kidney/heart question is asked in the chat, with Yes/No/Not sure", p.last.includes(KH) && p.buttons.join() === "Yes,No,Not sure", short(p.last) + " " + p.buttons);
const answers = {};
for (const [ans, want] of [["Yes", "under 130/80"], ["No", "under 140/90"], ["Not sure", undefined]]) {
  const q = fam(TOLD).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", ans);
  answers[ans] = q;
  ok(`KH-01${["Yes", "No", "Not sure"].indexOf(ans)}`, `kidney/heart '${ans}': setup ends (age not asked again), BP target ${want ?? "none"}`,
    q.chat.step.at === "ready" && q.chat.profile.age === 64 && targetsFor(q.chat.profile).bp?.text === want, JSON.stringify([q.chat.step.at, q.chat.profile, targetsFor(q.chat.profile).bp]));
}
let y = answers["Yes"].say("BP 135/85", "Yes"), n = answers["No"].say("BP 135/85", "Yes"), u = answers["Not sure"].say("BP 135/85", "Yes");
ok("KH-020", "kidney/heart Yes: 135/85 is above target (under 130/80)", /above|check once more/i.test(y.last) && /130\/80/.test(y.last), short(y.last));
ok("KH-021", "kidney/heart No: 135/85 is within target (under 140/90)", /within your target \(under 140\/90\)/.test(n.last), short(n.last));
ok("KH-022", "kidney/heart Not sure: 135/85 saved with no target claimed", u.saved.length === 1 && !/within your target|above your target/i.test(u.last), short(u.last));
const vu = childView(u.chat, u.saved, u.notes, new Date(u.t));
ok("KH-023", "child's page: no BP target when kidney/heart is Not sure", !vu.targets?.bp, JSON.stringify(vu.targets));
// The form still sends a kidneyHeart answer if an old page does: still read back
p = fam({ ...TOLD, kidneyHeart: "yes" }).say("Hi", "I agree", "I agree");
ok("KH-030", "old form with kidney/heart Yes: still read back", /Kidney or heart disease: Yes/.test(p.last), short(p.last));
// Age 80+ with kidney/heart yes: no target (doctor decides)
p = fam({ bp: "yes", diabetes: "no", age: 82 }).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "Yes");
ok("KH-031", "age 82 + kidney/heart Yes: no BP target (left for a doctor)", p.chat.step.at === "ready" && !targetsFor(p.chat.profile).bp, JSON.stringify(targetsFor(p.chat.profile)));
// Diabetes yes and kidney/heart no: lower target still
p = fam({ bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 }).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "No");
ok("KH-032", "diabetes + kidney/heart No: target under 130/80", targetsFor(p.chat.profile).bp?.text === "under 130/80", JSON.stringify(targetsFor(p.chat.profile)));

// ---------- BP / Sugar / Report buttons (previous commit) ----------
const READY = () => fam(TOLD).say("Hi", "I agree", "I agree", "Yes, that's right", "Hypertension", "No");
p = READY().say(MENU[0]);
ok("MENU-001", "tap '🩺 BP' asks for BP", p.last === say.askBp().text, short(p.last));
p = READY().say(MENU[1]);
ok("MENU-002", "tap '🩸 Sugar' asks for sugar", p.last === say.askSugar().text, short(p.last));
p = READY().say(MENU[2]);
ok("MENU-003", "tap '📄 Report' asks for a report photo", p.last === say.askReport().text, short(p.last));
p = READY().say("sugar");
ok("MENU-004", "typing 'sugar' alone asks for the sugar number", p.last === say.askSugar().text, short(p.last));
p = READY().say(MENU[0], "128/78");
ok("MENU-005", "after BP tap, '128/78' is read as BP and confirmed", /Thank you\. BP 128\/78, taken just now/.test(p.last), short(p.last));
p = READY().say(MENU[1], "140");
ok("MENU-006", "after Sugar tap, '140' is read as sugar (asks before/after food)", /before food or after food/i.test(p.last), short(p.last));
p = READY().say("BP 128/78", MENU[1]);
ok("MENU-007", "BP waiting to be confirmed, then Sugar tapped: BP dropped, nothing saved, sugar asked", p.saved.length === 0 && p.last === say.askSugar().text && !p.chat.queue.length, short(p.last));
p = READY().say("sugar 55", "Wrong number", MENU[0]);
ok("MENU-008", "after an urgent low: BP tap does not drop the urgent retype", /type the correct number now/i.test(p.last), short(p.last));

// ---------- hi / start after "Wrong number" ----------
for (const [id, word] of [["HI-001", "hi"], ["HI-002", "start"], ["HI-003", "Hello"], ["HI-004", "Vanakkam"]]) {
  p = READY().say("BP 110/98", "Wrong number", word);
  ok(id, `'${word}' after Wrong number: greeted, unsaved number dropped, not stuck`, p.last === say.hi("Mom", true).text && p.saved.length === 0 && !p.chat.queue.length && p.chat.step.at !== "retype", short(p.last) + " " + p.chat.step.at);
}
p = READY().say("BP 110/98", "Wrong number", "hi", "BP 120/80");
ok("HI-005", "after hi, a new reading is asked to confirm normally", /Thank you\. BP 120\/80, taken just now/.test(p.last), short(p.last));
p = READY().say("BP 110/98", "Wrong number", "blah", "blah");
ok("HI-006", "two unclear replies after Wrong number: lets go", p.last === say.retypeDropped().text && p.chat.step.at !== "retype", short(p.last));
p = READY().say("BP 110/98", "Wrong number", "blah");
ok("HI-007", "one unclear reply: asked to retype once", p.last === say.retype().text, short(p.last));
p = READY().say("sugar 55", "Wrong number", "hi");
ok("HI-008", "after an urgent low and Wrong number, 'hi' keeps asking for the number (firm)", p.last === say.retypeUrgent().text, short(p.last));
p = READY().say("hi");
ok("HI-009", "plain 'hi' when ready: greeting with BP/Sugar/Report hint", p.last === say.hi("Mom").text, short(p.last));

// ---------- 108 wording ----------
const fullP = { bp: "yes", bpKind: "hypertension", diabetes: "yes", diabetesType: "2", insulin: "no", kidneyHeart: "no", age: 64 };
ok("W108-001", "ready message: no 108, says call doctor or visit a clinic", !/108/.test(say.ready("Mom", "Asha", fullP).text) && /call your doctor or visit a clinic/.test(say.ready("Mom", "Asha", fullP).text), say.ready("Mom", "Asha", fullP).text);
const h = say.help(fullP).text;
ok("W108-002", "HELP: exactly one 108 line ('In an emergency, call 108')", (h.match(/108/g) ?? []).length === 1 && /In an emergency, call 108\./.test(h), h);
ok("W108-003", "medicine reply: no 108", !/108/.test(say.medicine().text), say.medicine().text);
ok("W108-004", "unclear reply: no 108", !/108/.test(say.unclear(fullP).text), say.unclear(fullP).text);
ok("W108-005", "hi reply: no 108", !/108/.test(say.hi("Mom").text));
p = READY().say("BP 126/78", "Yes");
ok("W108-006", "ordinary saved reading: no 108 line", !/108/.test(p.last), short(p.last));
p = READY().say("chest pain");
ok("W108-007", "warning sign still gets 'Call 108 now'", /Call 108 now/.test(p.last), short(p.last));
p = READY().say("BP 190/125");
ok("W108-008", "very high BP still lists the 108 signs", /Call 108 now if you have any of these/.test(p.last), short(p.last));
p = READY().say("sugar 55");
ok("W108-009", "low sugar still gets sugar help", /3 teaspoons of sugar/.test(p.last), short(p.last));
p = READY().say("should I stop my tablets?");
ok("W108-010", "medicine question: medicine reply, no 108", /ask your doctor before you change any medicine/.test(p.last) && !/108/.test(p.last), short(p.last));

// ---------- Wording rules over everything above ----------
const bad = texts.filter(l => /\b(healthy|normal|safe|danger|dangerous|crisis|amma)\b/i.test(l.text));
ok("WORD-030", "no banned words in any message above", !bad.length, bad.map(l => l.text.slice(0, 80)).join(" | "));
const s108 = texts.filter(l => /108/.test(l.text) && /^Saved: |within your target|Thank you\. (BP|Sugar)/.test(l.text));
ok("WORD-031", "no 108 in confirm or ordinary saved messages", !s108.length, s108.map(l => l.text.slice(0, 80)).join(" | "));
console.log(`\npassed ${results.filter(Boolean).length} / ${results.length}; ${texts.length} messages scanned`);
