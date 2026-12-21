// Reading a photo. The AI only copies the numbers it can see. It never judges them: the fixed rules do that,
// after the parent has confirmed the numbers, exactly as if they had typed them.
// The small, low-cost model (about ₹0.05 a photo). It only copies numbers; the parent checks every one.
export const PHOTO_MODEL = "claude-haiku-5-5";

export const PHOTO_PROMPT = `This photo was sent to a health diary by an older adult in India. Copy what is printed on it. Do not judge or interpret any value.

- BP monitor: the top number (systolic), the bottom number (diastolic), and pulse if shown.
- Glucose meter: the number and its unit (mg/dL or mmol/L). If it shows HI or LO instead of a number, set sugar_value to null and meter_shows to "HI" or "LO".
- Lab report: the report or sample date (YYYY-MM-DD), and each of these tests that is printed: HbA1c, fasting blood sugar, after-food (post-prandial) blood sugar, random blood sugar. For each, copy the value, the unit and the lab's own printed reference range, exactly as printed.

Set "clear" to false if any number you would report is blurred, cut off, covered or uncertain. Never guess a digit.
Glare or smudges over labels or empty parts of the screen do not matter: judge only the digits you report.
If the photo is none of these, set kind to "other".
Keep "note" to 10 words or fewer.`;

const n = (type: "integer" | "number") => ({ type: [type, "null"] });
export const PHOTO_SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["kind", "clear", "bp_top", "bp_bottom", "pulse", "sugar_value", "sugar_unit", "meter_shows", "report_date", "tests", "note"],
  properties: {
    kind: { type: "string", enum: ["bp_meter", "sugar_meter", "lab_report", "other"] },
    clear: { type: "boolean" },
    bp_top: n("integer"), bp_bottom: n("integer"), pulse: n("integer"),
    sugar_value: n("number"), sugar_unit: { anyOf: [{ type: "string", enum: ["mg/dL", "mmol/L"] }, { type: "null" }] },
    meter_shows: { anyOf: [{ type: "string", enum: ["HI", "LO"] }, { type: "null" }] },
    report_date: { type: ["string", "null"] },
    tests: { type: "array", items: { type: "object", additionalProperties: false, required: ["test", "value", "unit", "range_low", "range_high", "range_text"], properties: {
      test: { type: "string", enum: ["hba1c", "fasting", "after_food", "random"] }, value: { type: "number" }, unit: { type: "string" },
      range_low: n("number"), range_high: n("number"), range_text: { type: "string" } } } },
    note: { type: "string" },
  },
} as const;

export type Test = { test: "hba1c" | "fasting" | "after_food" | "random"; value: number; unit: string; range_low: number | null; range_high: number | null; range_text: string };
export type PhotoRead = {
  kind: "bp_meter" | "sugar_meter" | "lab_report" | "other"; clear: boolean;
  bp_top: number | null; bp_bottom: number | null; pulse: number | null;
  sugar_value: number | null; sugar_unit: "mg/dL" | "mmol/L" | null; meter_shows?: "HI" | "LO" | null;
  report_date: string | null; tests: Test[]; note: string;
};

// What the parent would have typed. The caption is added, so "after food" written under the photo still counts.
// undefined: we could not read it well enough, so we ask them to type the numbers.
export function meterText(r: PhotoRead, caption = ""): string | undefined {
  const extra = caption.trim() ? ` ${caption.trim()}` : "";
  // A meter showing LO or HI goes on even if the photo is not perfect: the urgent help must not wait for typing.
  if (r.kind === "sugar_meter" && (r.meter_shows === "LO" || r.meter_shows === "HI")) return `sugar ${r.meter_shows}${extra}`;
  if (!r.clear) return undefined;
  if (r.kind === "bp_meter" && r.bp_top && r.bp_bottom) return `BP ${r.bp_top}/${r.bp_bottom}${r.pulse ? ` pulse ${r.pulse}` : ""}${extra}`;
  if (r.kind === "sugar_meter" && r.sugar_value !== null && r.sugar_unit) return `sugar ${r.sugar_value} ${r.sugar_unit}${extra}`;
  return undefined;
}

// A blood test report, as the parent confirmed it. "outside" is worked out by fixed code from the lab's own printed range.
export type ReportTest = { test: Test["test"]; value: number; unit: string; low?: number; high?: number; range: string; outside: boolean };
export type Report = { date: string; tests: ReportTest[] };
export const TEST_NAMES: Record<Test["test"], string> = { hba1c: "HbA1c", fasting: "Fasting sugar", after_food: "Sugar after food", random: "Random sugar" };

// undefined: not clear enough, no date, a date in the future, or none of the tests we look for.
export function reportFrom(r: PhotoRead, today: string): Report | undefined {
  if (r.kind !== "lab_report" || !r.clear || !r.report_date || !/^\d{4}-\d{2}-\d{2}$/.test(r.report_date) || r.report_date > today) return undefined;
  const tests = r.tests.filter(t => Number.isFinite(t.value) && t.value > 0).slice(0, 6).map(t => {
    const low = t.range_low ?? undefined, high = t.range_high ?? undefined;
    return { test: t.test, value: t.value, unit: t.unit.slice(0, 12), ...(low === undefined ? {} : { low }), ...(high === undefined ? {} : { high }), range: t.range_text.slice(0, 40),
      outside: (low !== undefined && t.value < low) || (high !== undefined && t.value > high) };
  });
  return tests.length ? { date: r.report_date, tests } : undefined;
}
export const showTest = (t: ReportTest) => `${TEST_NAMES[t.test]}: ${t.value}${t.unit === "%" ? "%" : ` ${t.unit}`}`;
