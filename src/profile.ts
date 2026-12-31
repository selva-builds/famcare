// What the parent tells us about their health, asked one question at a time. "Not sure" is always allowed.
import type { Out } from "./messages.ts";

export type Answer = "yes" | "no" | "unsure";
export type Profile = {
  bp?: Answer; bpKind?: "hypertension" | "borderline" | "unsure";
  diabetes?: Answer; diabetesType?: "1" | "2" | "borderline" | "other" | "unsure"; insulin?: Answer;
  kidneyHeart?: Answer; age?: number | "unsure";
};

// What the child said when inviting. "Check with my parents" is simply left out. Never saved as the parent's answer until they confirm it.
// What the child knows. Each part is left out when they chose "Not sure".
export type Told = { bp?: "yes" | "no"; diabetes?: "yes" | "no"; diabetesType?: "1" | "2"; insulin?: "yes" | "no"; kidneyHeart?: "yes" | "no"; age?: number };

export const isYes = (t: string) => /^(yes|y|yeah|yep|ok|okay|correct|right|i agree|agree)[.! ]*$/i.test(t);
export const isNo = (t: string) => /^(no|n|nope|wrong|wrong number|not correct|i do not agree|don'?t agree)[.! ]*$/i.test(t);
const unsure = (t: string) => /\b(not sure|unsure|don'?t know|do not know|no idea)\b/i.test(t);
const yesNo = (t: string): Answer | undefined => (unsure(t) ? "unsure" : isYes(t) ? "yes" : isNo(t) ? "no" : undefined);
const YN = ["Yes", "No", "Not sure"];

type Question = { key: keyof Profile; applies?: (p: Profile) => boolean; ask: Out; read: (t: string) => unknown };

export const QUESTIONS: Question[] = [
  { key: "bp", ask: { text: "Has a doctor told you that you have hypertension (BP)?", buttons: YN }, read: yesNo },
  { key: "bpKind", applies: p => p.bp === "yes", ask: { text: "What word did your doctor use: hypertension, or borderline?", buttons: ["Hypertension", "Borderline", "Not sure"] },
    read: t => (unsure(t) ? "unsure" : /borderline|pre[- ]?hypertension/i.test(t) ? "borderline" : /^(hypertension|high bp)\b/i.test(t) ? "hypertension" : undefined) },
  { key: "diabetes", ask: { text: "Has a doctor told you that you have diabetes (sugar)?", buttons: YN }, read: yesNo },
  { key: "diabetesType", applies: p => p.diabetes === "yes", ask: { text: "Which type of diabetes is it? Your prescription may say.\n\nIf your doctor said borderline, type BORDERLINE.", buttons: ["Type 1", "Type 2", "Not sure"] },
    read: t => (unsure(t) ? "unsure" : /borderline|pre[- ]?diabet/i.test(t) ? "borderline" : /gestational|pregnan/i.test(t) ? "other" : /^(type\s*)?(1|one)$/i.test(t) ? "1" : /^(type\s*)?(2|two)$/i.test(t) ? "2" : undefined) },
  { key: "insulin", applies: p => p.diabetes === "yes", ask: { text: "Do you take insulin injections?", buttons: YN }, read: yesNo },
  { key: "kidneyHeart", ask: { text: "Has a doctor told you that you have kidney or heart disease?", buttons: YN }, read: yesNo },
  { key: "age", ask: { text: "Last one. How old are you? The right BP target can depend on age. Please type the number, such as 64." },
    read: t => { if (unsure(t)) return "unsure"; const n = Number(t.match(/^(?:i am |i'?m )?(\d{2,3})(?: years?(?: old)?)?[.]?$/i)?.[1]); return n >= 18 && n <= 115 ? n : undefined; } },
];

export const nextQuestion = (p: Profile) => QUESTIONS.find(q => p[q.key] === undefined && (!q.applies || q.applies(p)));
export const question = (key: keyof Profile) => QUESTIONS.find(q => q.key === key)!;
