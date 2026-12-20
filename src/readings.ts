// Reads typed BP and sugar values with plain code. No AI.
// It never guesses: anything missing or unlikely comes back as an issue to ask about.

import { withoutDoses } from "./words.ts";

export type Food = "before" | "after";
export type Unit = "mg/dL" | "mmol/L";
export type Bp = { type: "bp"; top: number; bottom: number; pulse?: number };
export type Sugar = { type: "sugar"; value: number | "HI" | "LO"; unit?: Unit; food?: Food | "unknown" };
export type Reading = Bp | Sugar;

export type Issue =
  | { issue: "which-type"; value: number }
  | { issue: "bottom-missing"; top: number }
  | { issue: "unlikely"; text: string }
  | { issue: "hba1c" };

export type Parsed = { readings: Reading[]; issues: Issue[]; others?: boolean }; // others: more sugar numbers were sent than we could use

const BP_WORD = /\b(bp|b\.p|blood pressure|pressure)\b/i;
const SUGAR_WORD = /\b(sugar|glucose|bg|rbs|fbs|ppbs|fasting|pp)\b/i;
const NUMBER = "(\\d+(?:\\.\\d+)?)";

export function findFood(text: string): Food | undefined {
  const after = /\b(after|post)[ -]?\s*(food|meals?|eating|breakfast|lunch|dinner|tiffin)\b|\b(pp|ppbs)\b/i.test(text);
  const before = /\b(before|pre)[ -]?\s*(food|meals?|eating|breakfast|lunch|dinner|tiffin)\b|\b(fasting|fbs|empty stomach)\b/i.test(text);
  if (after === before) return undefined; // neither, or both
  return after ? "after" : "before";
}

export function findUnit(text: string): Unit | undefined {
  if (/mmol/i.test(text)) return "mmol/L";
  if (/mg\s*\/?\s*(dl|%)/i.test(text)) return "mg/dL";
  return undefined;
}

export function bpIsLikely(top: number, bottom: number): boolean {
  return Number.isInteger(top) && Number.isInteger(bottom)
    && top >= 60 && top <= 260 && bottom >= 30 && bottom <= 160 && top > bottom;
}

export function sugarIsLikely(value: number, unit: Unit): boolean {
  return unit === "mmol/L" ? value >= 1 && value <= 35 : value >= 20 && value <= 600;
}

// Takes out times and dates so "sugar 110 at 8 am" is not read as two values.
function withoutTimes(text: string): string {
  return text
    .replace(/\b\d{1,2}[:.]\d{2}\s*(am|pm)\b/gi, " ")
    .replace(/\b\d{1,2}:\d{2}\b/g, " ")
    .replace(/\b\d{1,2}\s*(am|pm|o'?clock)\b/gi, " ")
    .replace(/\b\d+\s*(hours?|hrs?|minutes?|mins?|days?)\b/gi, " ");
}

// Meters show LO or HI when sugar is beyond what they can measure. "Low" in any form counts. A plain "hi" is a greeting.
function meterWord(text: string): "HI" | "LO" | undefined {
  if (BP_WORD.test(text) || /\b(not|no|never|isn'?t|if|what|why|when|how)\b/i.test(text)) return undefined;
  const about = /\b(sugar|glucose|meter|glucometer|machine)\b/i.test(text);
  if (/^(lo|low)[.! ]*$/i.test(text.trim()) || (about && /\b(lo|low)\b/i.test(text))) return "LO";
  return text.trim() === "HI" || (about && /\bhi\b/i.test(text)) || (/\b(meter|glucometer|machine)\b/i.test(text) && /\bhigh\b/i.test(text)) ? "HI" : undefined;
}

export function parseReadings(input: string): Parsed {
  let text = withoutDoses(withoutTimes(input)), others = false;
  const readings: Reading[] = [];
  const issues: Issue[] = [];

  if (/\b(hb\s*a1c|a1c)\b/i.test(text)) {
    issues.push({ issue: "hba1c" });
    text = text.replace(/\b(hb\s*a1c|a1c)\b[^\d]*\d*(\.\d+)?\s*%?/gi, " ");
  }

  let pulse: number | undefined;
  text = text.replace(/\b(?:pulse|heart rate|hr)\b[^\d]{0,5}(\d{2,3})\b/i, (_m, p) => { pulse = Number(p); return " "; });

  // Two numbers joined like a BP: 152/94, 152-94, 152 over 94, 152 by 94, or "152 94".
  const pair = new RegExp(`(?<![\\d.])${NUMBER}\\s*(?:\\/|\\\\|-|\\bover\\b|\\bby\\b)\\s*${NUMBER}(?![\\d.]*\\d)`, "gi");
  text = text.replace(pair, (whole, a, b) => {
    addBp(Number(a), Number(b), whole);
    return " ";
  });
  if (!readings.length && !issues.some(i => i.issue === "unlikely") && !SUGAR_WORD.test(text)) {
    const spaced = text.match(/(?<![\d.])(\d{2,3})\s+(\d{2,3})(?![\d.]*\d)/);
    if (spaced) { addBp(Number(spaced[1]), Number(spaced[2]), spaced[0]); text = text.replace(spaced[0], " "); }
  }

  const saysSugar = SUGAR_WORD.test(text) || findUnit(text) !== undefined || findFood(text) !== undefined;
  const food = findFood(text);

  const numbers = [...text.matchAll(new RegExp(`(?<![\\d.])${NUMBER}(?![\\d.]*\\d)`, "g"))].map(m => Number(m[1]));

  // Several numbers and one could be a low sugar: use that one, because help for a low cannot wait for a tidy message.
  // When BP is mentioned too, only the number right after "sugar" counts.
  const isLow = (n: number) => Number.isInteger(n) && n >= 20 && n < 70;
  const named = [...text.matchAll(/\b(?:sugar|glucose|fasting|fbs|rbs|ppbs|pp)\b[^\d]{0,12}(\d+)(?![\d.]*\d)/gi)].map(m => Number(m[1]));
  const low = numbers.length > 1 && saysSugar && findUnit(text) !== "mmol/L" ? (BP_WORD.test(text) ? named : numbers).find(isLow) : undefined;

  if (low !== undefined) {
    readings.push({ type: "sugar", value: low, unit: "mg/dL" }); others = true;
  } else if (numbers.length > 1) {
    issues.push({ issue: "unlikely", text: numbers.join(", ") });
  } else if (numbers.length === 1) {
    const value = numbers[0];
    if (saysSugar) addSugar(value);
    else if (BP_WORD.test(text) && !readings.length) issues.push({ issue: "bottom-missing", top: value });
    else issues.push({ issue: "which-type", value });
  } else {
    const word = meterWord(text);
    if (word) readings.push({ type: "sugar", value: word, food });
  }
  return { readings, issues, ...(others ? { others } : {}) };

  function addBp(top: number, bottom: number, shown: string) {
    if (bpIsLikely(top, bottom)) readings.push({ type: "bp", top, bottom, ...(pulse ? { pulse } : {}) });
    else issues.push({ issue: "unlikely", text: shown.trim() });
  }
  function addSugar(value: number) {
    // Meters in India usually show mg/dL as whole numbers. A decimal or a very small number may be mmol/L, so ask.
    const unit = findUnit(text) ?? (Number.isInteger(value) && value >= 36 ? "mg/dL" : undefined);
    if (unit && !sugarIsLikely(value, unit)) issues.push({ issue: "unlikely", text: String(value) });
    else if (!unit && (value < 1 || value > 600)) issues.push({ issue: "unlikely", text: String(value) });
    else readings.push({ type: "sugar", value, ...(unit ? { unit } : {}), ...(food ? { food } : {}) });
  }
}

export function describe(r: Reading): string {
  if (r.type === "bp") return `BP ${r.top}/${r.bottom}${r.pulse ? `, pulse ${r.pulse}` : ""}`;
  const unit = typeof r.value === "number" && r.unit ? ` ${r.unit}` : "";
  const food = r.food === "before" ? ", before food" : r.food === "after" ? ", after food" : "";
  return `sugar ${r.value}${unit}${food}`;
}
