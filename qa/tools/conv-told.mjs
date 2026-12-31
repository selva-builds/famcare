// Welcome and read-back of the child's answers (Add your parent form, 22 Dec). Practice chat only: no network, no cost.
// Run from ~/famcare:  node qa/tools/conv-told.mjs
import { Practice } from "../../src/practice.ts";
const res = []; const ok = (id, n, pass, d = "") => { res.push(pass); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${n}${pass ? "" : "  -> " + JSON.stringify(d).slice(0, 400)}`); };
const all = [];
const P = (...a) => { const p = new Practice(...a); const o = p.say.bind(p); p.say = (...t) => { o(...t); for (const l of p.lines) if (l.from === "famcare" && !all.includes(l.text)) all.push(l.text); return p; }; return p; };
const FULL = { bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", kidneyHeart: "no", age: 64 };
let p = P("Mom", "Asha", undefined, FULL).say("Hi");
ok("CHAT-050", "first message starts 'Welcome to FamCare, Mom. Asha invited you.'", p.last.startsWith("Welcome to FamCare, Mom. Asha invited you."), p.last);
p.say("I agree", "I agree");
console.log("     read-back:", JSON.stringify(p.last), p.buttons);
ok("CHAT-051", "read-back lists every answer Asha gave", ["Hypertension (BP): Yes", "Diabetes (sugar): Yes", "Diabetes type: Type 2", "Insulin injections: No", "Kidney or heart disease: No", "Age: 64"].every(x => p.last.includes(x)) && p.last.includes("Asha told us"), p.last);
ok("CHAT-052", "buttons: Yes, that's right / Something is wrong", JSON.stringify(p.buttons) === JSON.stringify(["Yes, that's right", "Something is wrong"]), p.buttons);
p.say("Yes, that's right");
ok("CHAT-053", "everything given: only the kind of hypertension is still asked", /hypertension, or borderline/.test(p.last), p.last);
p.say("Hypertension");
ok("CHAT-054", "then no more questions (asks for a reading)", !/\?$/.test(p.last.split("\n").pop()) || /reading|BP/i.test(p.last), p.last);
// Something is wrong: all questions asked from the start, nothing of Asha's kept
p = P("Mom", "Asha", undefined, FULL).say("Hi", "I agree", "I agree", "Something is wrong");
ok("CHAT-055", "'Something is wrong': none of Asha's answers saved, asks hypertension question", p.chat.profile.diabetes === undefined && p.chat.profile.age === undefined && /hypertension \(BP\)\?/.test(p.last), [p.chat.profile, p.last]);
// Only age given (bp/diabetes Not sure)
p = P("Dad", "Arun", undefined, { age: 70 }).say("Hi", "I agree", "I agree");
ok("CHAT-056", "only age given: read-back shows 'Age: 70' alone", /Arun \(who added you to FamCare\) told us:\n\nAge: 70\n\nIs that right\?/.test(p.last), p.last);
p.say("Yes");
ok("CHAT-057", "after yes: asks hypertension, then age not asked again", /hypertension \(BP\)\?/.test(p.last), p.last);
p.say("No", "No", "No");
ok("CHAT-058", "age 70 kept, questions end without asking age", p.chat.profile.age === 70 && !/How old/.test(p.last), [p.chat.profile, p.last]);
// Diabetes yes but type/insulin Not sure: those asked in chat
p = P("Mom", "Asha", undefined, { bp: "no", diabetes: "yes" }).say("Hi", "I agree", "I agree", "Yes");
ok("CHAT-059", "diabetes yes, type not given: type asked next", /Which type of diabetes/.test(p.last), p.last);
// Kidney/heart yes from the child
p = P("Mom", "Asha", undefined, { kidneyHeart: "yes" }).say("Hi", "I agree", "I agree");
ok("CHAT-060", "kidney/heart Yes is read back", /Kidney or heart disease: Yes/.test(p.last), p.last);
// Tamil chosen by the child
p = P("Mom", "Asha", Date.parse("2026-12-19T04:00:00Z"), FULL, "ta").say("Hi");
console.log("     Tamil first message:", JSON.stringify(p.last.slice(0, 160)));
p.say("I agree", "I agree"); console.log("     Tamil read-back:", JSON.stringify(p.last.slice(0, 200)));
// Old one-parent told shape (bp/diabetes only) still works
p = P("Mom", "Asha", undefined, { bp: "yes", diabetes: "no" }).say("Hi", "I agree", "I agree");
ok("CHAT-061", "old shape: read-back has 2 lines only", p.last.endsWith("Asha (who added you to FamCare) told us:\n\nHypertension (BP): Yes\nDiabetes (sugar): No\n\nIs that right?"), p.last);
// Wording rules on everything said here
const bad = all.filter(t => /\b(healthy|normal|safe|danger|crisis|amma)\b/i.test(t) || (/108/.test(t) && !/very unwell|emergency/i.test(t)));
ok("WORD-010", "no banned words or stray 108 lines in these messages", bad.length === 0, bad);
console.log(`\npassed ${res.filter(Boolean).length} / ${res.length}`);
