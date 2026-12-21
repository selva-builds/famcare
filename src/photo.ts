// Reading a photo. The AI only copies the numbers it can see. It never judges them: the fixed rules do that,
// after the parent has confirmed the numbers, exactly as if they had typed them.
export const PHOTO_MODEL = "claude-opus-5-5";

export const PHOTO_PROMPT = `This photo was sent to a health diary by an older adult in India. Copy what is printed on it. Do not judge or interpret any value.

- BP monitor: the top number (systolic), the bottom number (diastolic), and pulse if shown.
- Glucose meter: the number and its unit (mg/dL or mmol/L). If it shows HI or LO, set sugar_value to null and say so in "note".
- Lab report: the report or sample date (YYYY-MM-DD), and each of these tests that is printed: HbA1c, fasting blood sugar, after-food (post-prandial) blood sugar, random blood sugar. For each, copy the value, the unit and the lab's own printed reference range, exactly as printed.

Set "clear" to false if any number you would report is blurred, cut off, covered or uncertain. Never guess a digit.
If the photo is none of these, set kind to "other".`;

const n = (type: "integer" | "number") => ({ type: [type, "null"] });
export const PHOTO_SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["kind", "clear", "bp_top", "bp_bottom", "pulse", "sugar_value", "sugar_unit", "report_date", "tests", "note"],
  properties: {
    kind: { type: "string", enum: ["bp_meter", "sugar_meter", "lab_report", "other"] },
    clear: { type: "boolean" },
    bp_top: n("integer"), bp_bottom: n("integer"), pulse: n("integer"),
    sugar_value: n("number"), sugar_unit: { type: ["string", "null"], enum: ["mg/dL", "mmol/L", null] },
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
  sugar_value: number | null; sugar_unit: "mg/dL" | "mmol/L" | null;
  report_date: string | null; tests: Test[]; note: string;
};

// What the parent would have typed. The caption is added, so "after food" written under the photo still counts.
// undefined: we could not read it well enough, so we ask them to type the numbers.
export function meterText(r: PhotoRead, caption = ""): string | undefined {
  if (!r.clear) return undefined;
  const extra = caption.trim() ? ` ${caption.trim()}` : "";
  if (r.kind === "bp_meter" && r.bp_top && r.bp_bottom) return `BP ${r.bp_top}/${r.bp_bottom}${r.pulse ? ` pulse ${r.pulse}` : ""}${extra}`;
  if (r.kind === "sugar_meter" && r.sugar_value !== null && r.sugar_unit) return `sugar ${r.sugar_value} ${r.sugar_unit}${extra}`;
  return undefined;
}
