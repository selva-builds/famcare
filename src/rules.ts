// DRAFT health rules. NO DOCTOR HAS APPROVED THESE. Plain code decides, never AI:
// the same reading, answers and history always give the same result.
// "proposal" = our own idea, with no Indian government number behind it.
import type { Profile } from "./profile.ts";
import type { Reading, Sugar } from "./readings.ts";

export const RULES_VERSION = "draft-2026-12-19";
export const APPROVED_BY: string | null = null; // the reviewing doctor's name, only once they have really approved this version

// Readings are accepted only in test mode, or after a doctor has approved the rules.
export const mayTakeReadings = (mode: string | undefined) => mode === "test" || APPROVED_BY !== null;

const BP26 = "ICMR Hypertension in Adults, May 2026, p1", T2 = "ICMR Diabetes Type 2, July 2022, p1", T1 = "ICMR Diabetes Type 1, July 2022, p1", DKA = "ICMR Diabetic Ketoacidosis, July 2022, p1", NHM = "MoHFW/NHM health worker module, 2017, PDF p61-62";
export const SOURCES = {
  R0: `Signs: NHM NP-NCD module, PDF p41 and p43. Calling 108 from a chat: proposal`,
  B1: `${BP26}, red flag signs. 108 as the way to get care: proposal`,
  B2: `${BP26}, review within 1 week. "Today": proposal`,
  B3: "proposal: no Indian government number found",
  B4: `${BP26}, grade 3. Timing: proposal`,
  B5: `${BP26}, grade 2. Timing: proposal`,
  B6: `${BP26}, review after 4 weeks. The count of days: proposal`,
  B7: "proposal", B8: `${BP26}, control targets. The words "within your target": proposal`,
  N1: `${BP26}, diagnosis at 140/90. Using it for a home reading: proposal`,
  S1: `${NHM}; ${T1}. "LO" as low, and telling the child: proposal`,
  S2: `${T1}, hypoglycaemia. "Nothing by mouth" and 108: proposal`,
  S3: `${DKA}, signs; ${T1}, 250. Using it for type 2: proposal`,
  S4: "proposal", S5: "proposal", S6: "proposal", S7: "proposal", S8: `${T2}, metabolic targets. The words "within your target": proposal`,
  S9: `${T1}, repeated lows need referral. The count: proposal`,
} as const;
export type RuleId = keyof typeof SOURCES;

export type UrgentKind = "very-high-bp" | "low-bp" | "low-sugar" | "very-high-sugar";

export const mgdl = (s: Sugar): number | undefined => (typeof s.value !== "number" || !s.unit ? undefined : s.unit === "mg/dL" ? s.value : Math.round(s.value * 18.016 * 10) / 10);

// Checked before the parent confirms, so that help never waits for a button.
export function urgentKind(r: Reading): UrgentKind | undefined {
  if (r.type === "bp") return r.top >= 180 || r.bottom >= 120 ? "very-high-bp" : r.top < 90 || r.bottom < 60 ? "low-bp" : undefined;
  if (r.value === "LO") return "low-sugar";
  if (r.value === "HI") return "very-high-sugar";
  if (!r.unit) return r.value < 3.9 ? "low-sugar" : undefined; // too small to be anything but a low mmol/L number
  const v = mgdl(r)!;
  return v < 70 ? "low-sugar" : v > 250 ? "very-high-sugar" : undefined;
}

export type Targets = { bp?: { top: number; bottom: number; text: string }; sugar?: { before: { low: number; high: number; text: string }; after: { high: number; text: string } } };

// No target unless every answer it depends on is known. Unknown never becomes "on target".
export function targetsFor(p: Profile): Targets {
  const t: Targets = {};
  const hasDiabetes = p.diabetes === "no" ? false : p.diabetes === "yes" && ["1", "2", "unsure"].includes(p.diabetesType ?? "") ? true : undefined;
  if (p.bpKind === "hypertension" && typeof p.age === "number" && hasDiabetes !== undefined && (p.kidneyHeart === "yes" || p.kidneyHeart === "no")) {
    const lower = hasDiabetes || p.kidneyHeart === "yes";
    if (p.age < 80) t.bp = lower ? { top: 130, bottom: 80, text: "under 130/80" } : { top: 140, bottom: 90, text: "under 140/90" };
    else if (!lower) t.bp = { top: 150, bottom: 90, text: "under 150/90" };
    // 80 or over AND diabetes, kidney or heart disease: two guideline targets disagree, so a doctor must decide.
  }
  if (p.diabetes === "yes" && (p.diabetesType === "1" || p.diabetesType === "2")) t.sugar = { before: { low: 80, high: 130, text: "80 to 130" }, after: { high: 180, text: "under 180" } };
  return t;
}

// true = above target, false = not above, undefined = cannot be compared
export function aboveTarget(r: Reading, t: Targets): boolean | undefined {
  if (r.type === "bp") return t.bp && (r.top >= t.bp.top || r.bottom >= t.bp.bottom);
  const v = mgdl(r);
  if (!t.sugar || v === undefined || (r.food !== "before" && r.food !== "after")) return undefined;
  return r.food === "before" ? v > t.sugar.before.high : v >= t.sugar.after.high;
}

export type Past = { reading: Reading; takenOn: string };
export type Outcome = { rule?: RuleId; target?: string; aboveDays?: number; days?: number };
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

// For a confirmed reading taken just now that was not urgent. `past` is everything saved before it.
export function routine(r: Reading, p: Profile, past: Past[], today: string, visitAdvisedOn?: string): Outcome {
  const t = targetsFor(p);
  if (r.type === "bp") {
    if (r.bottom >= 110) return { rule: "B4" };
    if (r.top >= 160 || r.bottom >= 100) return { rule: "B5" };
    if (!t.bp) return p.bpKind !== "hypertension" && (r.top >= 140 || r.bottom >= 90) ? { rule: "N1" } : {};
  } else {
    const v = mgdl(r);
    if (v !== undefined && v < 80) return { rule: "S5" };
  }
  const above = aboveTarget(r, t);
  if (above === undefined) return {};
  const target = r.type === "bp" ? t.bp!.text : t.sugar![r.food as "before" | "after"].text;
  if (!above) return { rule: r.type === "bp" ? "B8" : "S8", target };
  const byDay = new Map<string, boolean>();
  for (const x of [...past, { reading: r, takenOn: today }]) {
    if (x.reading.type !== r.type || x.takenOn > today || daysBetween(x.takenOn, today) >= 28) continue;
    const a = aboveTarget(x.reading, t);
    if (a !== undefined) byDay.set(x.takenOn, a || (byDay.get(x.takenOn) ?? false));
  }
  const days = byDay.size, aboveDays = [...byDay.values()].filter(Boolean).length;
  const toldLately = visitAdvisedOn !== undefined && daysBetween(visitAdvisedOn, today) < 28;
  if (days >= 4 && aboveDays * 2 > days && !toldLately) return { rule: r.type === "bp" ? "B6" : "S6", target, days, aboveDays };
  return { rule: r.type === "bp" ? "B7" : "S7", target };
}

// Days with a low sugar in the last 4 weeks, so a recheck in the same episode is not counted twice.
export const lowDays = (past: Past[], today: string) => new Set(past.filter(x => x.reading.type === "sugar" && urgentKind(x.reading) === "low-sugar" && x.takenOn <= today && daysBetween(x.takenOn, today) < 28).map(x => x.takenOn)).size;
