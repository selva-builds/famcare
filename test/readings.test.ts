import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReadings } from "../src/readings.ts";

const bp = (top: number, bottom: number, extra = {}) => ({ type: "bp", top, bottom, ...extra });
const mg = (value: number, food?: string) => ({ type: "sugar", value, unit: "mg/dL", ...(food ? { food } : {}) });

const clear: [string, object[]][] = [
  ["152/94", [bp(152, 94)]], ["BP 152/94", [bp(152, 94)]], ["bp 152 / 94", [bp(152, 94)]], ["152-94", [bp(152, 94)]],
  ["152 over 94", [bp(152, 94)]], ["152 by 94", [bp(152, 94)]], ["152 94", [bp(152, 94)]], ["my bp is 152/94 today.", [bp(152, 94)]],
  ["BP 152/94 pulse 78", [bp(152, 94, { pulse: 78 })]], ["bp 152/94 at 8 am", [bp(152, 94)]], ["bp 152/94 8:30", [bp(152, 94)]],
  ["sugar 140 before food", [mg(140, "before")]], ["sugar 140", [mg(140)]], ["fasting 110", [mg(110, "before")]], ["FBS 110", [mg(110, "before")]],
  ["ppbs 180", [mg(180, "after")]], ["180 after lunch", [mg(180, "after")]], ["sugar 180 2 hours after food", [mg(180, "after")]],
  ["sugar 110 at 8 am before breakfast", [mg(110, "before")]], ["140 mg/dl", [mg(140)]],
  ["sugar 7.8 mmol/L before food", [{ type: "sugar", value: 7.8, unit: "mmol/L", food: "before" }]],
  ["bp 120/80 sugar 140 before food", [bp(120, 80), mg(140, "before")]], ["sugar 140 fasting, bp 120/80", [bp(120, 80), mg(140, "before")]],
  ["sugar 62", [mg(62)]],
];
for (const [text, expected] of clear) test(`reads "${text}"`, () => assert.deepEqual(parseReadings(text), { readings: expected, issues: [] }));

test("18.0 without a unit stays without a unit, so we ask", () =>
  assert.deepEqual(parseReadings("sugar 18.0"), { readings: [{ type: "sugar", value: 18 }], issues: [] }));
test("HI and LO on a sugar meter", () => {
  assert.equal((parseReadings("sugar HI").readings[0] as any).value, "HI");
  assert.equal((parseReadings("sugar LO").readings[0] as any).value, "LO");
});

const unclear: [string, string][] = [
  ["140", "which-type"], ["bp 140", "bottom-missing"], ["94/152", "unlikely"], ["1520/94", "unlikely"], ["19/12", "unlikely"],
  ["152/940", "unlikely"], ["sugar 1400", "unlikely"], ["sugar 140 160", "unlikely"], ["HbA1c 7.2", "hba1c"], ["120/80.5", "unlikely"],
];
for (const [text, issue] of unclear) test(`asks about "${text}"`, () => {
  const r = parseReadings(text);
  assert.deepEqual(r.readings, []);
  assert.equal(r.issues[0]?.issue, issue);
});
for (const text of ["hello", "hi", "I feel low today", "my sugar is high", "", "thank you"])
  test(`finds nothing in "${text}"`, () => assert.deepEqual(parseReadings(text), { readings: [], issues: [] }));
