import { test } from "node:test";
import assert from "node:assert/strict";
import { aboveTarget, APPROVED_BY, lowDays, mayTakeReadings, routine, SOURCES, targetsFor, urgentKind, type Past } from "../src/rules.ts";
import { nextQuestion, question, type Profile } from "../src/profile.ts";
import type { Reading } from "../src/readings.ts";

const bp = (top: number, bottom: number): Reading => ({ type: "bp", top, bottom });
const sg = (value: number | "HI" | "LO", food: "before" | "after" | "unknown" | undefined = "before", unit: "mg/dL" | "mmol/L" | undefined = "mg/dL"): Reading => ({ type: "sugar", value, unit, food });
const both: Profile = { bp: "yes", bpKind: "hypertension", diabetes: "yes", diabetesType: "2", insulin: "no", kidneyHeart: "no", age: 64 };
const bpOnly: Profile = { bp: "yes", bpKind: "hypertension", diabetes: "no", kidneyHeart: "no", age: 64 };
const today = "2026-12-19";
const rule = (r: Reading, p = both, past: Past[] = [], told?: string) => routine(r, p, past, today, told).rule;

test("no rule is approved, and readings are refused outside test mode", () => {
  assert.equal(APPROVED_BY, null);
  for (const m of [undefined, "", "on", "live"]) assert.equal(mayTakeReadings(m), false);
  assert.equal(mayTakeReadings("test"), true);
  for (const s of Object.values(SOURCES)) assert.ok(s.length > 5);
});
test("urgent BP: just below, at and above each cut-off, for either number", () => {
  for (const [t, b, want] of [[179, 119, undefined], [180, 90, "very-high-bp"], [181, 90, "very-high-bp"], [150, 119, undefined], [150, 120, "very-high-bp"], [90, 60, undefined], [89, 60, "low-bp"], [90, 59, "low-bp"], [165, 55, "low-bp"], [190, 55, "very-high-bp"]] as const) assert.equal(urgentKind(bp(t, b)), want, `${t}/${b}`);
});
test("urgent sugar: cut-offs in both units, HI, LO and a missing unit", () => {
  for (const [v, want] of [[69, "low-sugar"], [70, undefined], [250, undefined], [251, "very-high-sugar"], ["LO", "low-sugar"], ["HI", "very-high-sugar"]] as const) assert.equal(urgentKind(sg(v)), want, String(v));
  for (const [v, want] of [[3.8, "low-sugar"], [3.9, undefined], [13.8, undefined], [13.9, "very-high-sugar"]] as const) assert.equal(urgentKind(sg(v, "before", "mmol/L")), want, String(v));
  assert.equal(urgentKind({ type: "sugar", value: 3.2 }), "low-sugar");
  assert.equal(urgentKind({ type: "sugar", value: 28 }), undefined); // could be very low or very high, so the unit is asked first
});
test("targets need every answer they depend on", () => {
  assert.equal(targetsFor(both).bp?.text, "under 130/80"); assert.equal(targetsFor(bpOnly).bp?.text, "under 140/90");
  assert.equal(targetsFor({ ...bpOnly, kidneyHeart: "yes" }).bp?.text, "under 130/80");
  assert.equal(targetsFor({ ...bpOnly, age: 79 }).bp?.text, "under 140/90"); assert.equal(targetsFor({ ...bpOnly, age: 80 }).bp?.text, "under 150/90");
  assert.equal(targetsFor({ ...both, age: 80 }).bp, undefined, "two guideline targets disagree");
  for (const gap of [{ age: "unsure" }, { age: undefined }, { kidneyHeart: "unsure" }, { diabetes: "unsure" }, { diabetesType: "borderline" }, { bpKind: "borderline" }, { bpKind: "unsure" }] as Partial<Profile>[]) assert.equal(targetsFor({ ...both, ...gap }).bp, undefined, JSON.stringify(gap));
  assert.ok(targetsFor(both).sugar); assert.equal(targetsFor({ ...both, diabetesType: "unsure" }).sugar, undefined); assert.equal(targetsFor(bpOnly).sugar, undefined);
});
test("the same number is handled differently for different people", () => {
  assert.equal(rule(bp(135, 78), both), "B7"); assert.equal(rule(bp(135, 78), bpOnly), "B8"); assert.equal(rule(bp(135, 78), {}), undefined);
});
test("routine BP: cut-offs", () => {
  for (const [t, b, want] of [[129, 79, "B8"], [130, 79, "B7"], [129, 80, "B7"], [159, 99, "B7"], [160, 80, "B5"], [140, 100, "B5"], [150, 109, "B5"], [150, 110, "B4"], [179, 119, "B4"]] as const) assert.equal(rule(bp(t, b)), want, `${t}/${b}`);
  assert.equal(rule(bp(139, 89), {}), undefined); assert.equal(rule(bp(140, 80), {}), "N1"); assert.equal(rule(bp(130, 90), { bp: "no" }), "N1");
  assert.equal(rule(bp(150, 85), { ...both, age: 80 }), undefined, "hypertension with no agreed target: saved only");
});
test("routine sugar: cut-offs, and no target without food time", () => {
  for (const [v, f, want] of [[79, "before", "S5"], [80, "before", "S8"], [130, "before", "S8"], [131, "before", "S7"], [179, "after", "S8"], [180, "after", "S7"], [200, "unknown", undefined]] as const) assert.equal(rule(sg(v, f)), want, `${v} ${f}`);
  assert.equal(aboveTarget(sg(7.8, "before", "mmol/L"), targetsFor(both)), true);
});
test("a doctor visit is suggested only after enough days, and once in 4 weeks", () => {
  const day = (d: string, r = bp(142, 84)): Past => ({ reading: r, takenOn: `2026-12-${d}` });
  const three = [day("10"), day("12"), day("15")];
  assert.equal(rule(bp(142, 84), both, three.slice(1)), "B7"); assert.deepEqual(routine(bp(142, 84), both, three, today), { rule: "B6", target: "under 130/80", days: 4, aboveDays: 4 });
  assert.equal(rule(bp(142, 84), both, [day("10"), day("10"), day("10")]), "B7", "many readings on one day are one day");
  assert.equal(rule(bp(142, 84), both, [day("10", bp(120, 70)), day("12", bp(120, 70)), day("15")]), "B7", "exactly half is not more than half");
  assert.equal(rule(bp(142, 84), both, three, "2026-12-01"), "B7"); assert.equal(rule(bp(142, 84), both, three, "2026-11-21"), "B6");
  assert.equal(rule(bp(142, 84), both, three.map(x => ({ ...x, takenOn: "2026-11-21" }))), "B7", "older than 4 weeks");
  assert.equal(rule(bp(128, 78), both, three), "B8", "today's own reading keeps its own result");
});
test("lows are counted by day", () => {
  const low = (d: string): Past => ({ reading: sg(62), takenOn: d });
  assert.equal(lowDays([low("2026-12-19"), low("2026-12-19"), low("2026-12-10"), low("2026-11-01")], today), 2);
});
test("the same facts always give the same answer", () => {
  let seed = 7; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 3000; i++) {
    const r = rnd(2) ? bp(60 + rnd(200), 30 + rnd(130)) : sg(20 + rnd(580), (["before", "after", "unknown"] as const)[rnd(3)]);
    const p: Profile = { bpKind: (["hypertension", "borderline", "unsure"] as const)[rnd(3)], bp: "yes", diabetes: (["yes", "no", "unsure"] as const)[rnd(3)], diabetesType: (["1", "2", "unsure"] as const)[rnd(3)], kidneyHeart: (["yes", "no", "unsure"] as const)[rnd(3)], age: 30 + rnd(70) };
    const a = JSON.stringify([urgentKind(r), routine(r, p, [], today)]);
    assert.equal(a, JSON.stringify([urgentKind(structuredClone(r)), routine(structuredClone(r), structuredClone(p), [], today)]));
    if (urgentKind(r) === undefined && ["B8", "S8"].includes(routine(r, p, [], today).rule ?? "")) assert.equal(aboveTarget(r, targetsFor(p)), false);
  }
});
test("health questions skip what does not apply, and 'not sure' is never turned into a yes or no", () => {
  const walk = (answers: Record<string, string>) => { const p: any = {}, asked: string[] = []; for (let q; (q = nextQuestion(p)); ) { asked.push(q.key); p[q.key] = q.read(answers[q.key] ?? "Not sure"); assert.notEqual(p[q.key], undefined, q.key); } return { p, asked }; };
  assert.deepEqual(walk({ bp: "No", diabetes: "No", kidneyHeart: "No", age: "64" }).asked, ["bp", "diabetes", "kidneyHeart", "age"]);
  const all = walk({ bp: "Yes", bpKind: "Borderline", diabetes: "Yes", diabetesType: "Type 2", insulin: "No", kidneyHeart: "Not sure", age: "I am 64 years old" });
  assert.deepEqual(all.p, { bp: "yes", bpKind: "borderline", diabetes: "yes", diabetesType: "2", insulin: "no", kidneyHeart: "unsure", age: 64 });
  assert.ok(Object.values(walk({}).p).every(v => v === "unsure"));
  for (const bad of ["BP 128/78", "128", "6", "soon"]) assert.equal(question("age").read(bad), undefined, bad);
});
