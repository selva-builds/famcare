// The chat, as one plain function: (chat so far, new message) -> (chat, replies, readings to save).
// Safety promise: `save` is filled in only after consent AND a "yes" to the exact reading shown.

import { bpIsLikely, describe, findFood, findUnit, parseReadings, sugarIsLikely, type Reading, type Sugar } from "./readings.ts";
import { say, type Out } from "./messages.ts";

type Step =
  | { at: "new" } | { at: "agree-save" } | { at: "agree-share" } | { at: "stopped" }
  | { at: "ready" }
  | { at: "which-type"; value: number }
  | { at: "bottom"; top: number }
  | { at: "unit" } | { at: "food" } | { at: "confirm" } | { at: "retype" } | { at: "when" };

export type Chat = { parent: string; child: string; step: Step; queue: Reading[] };
export type Incoming = { text?: string; hasPhoto?: boolean; now: Date };
export type Saved = { reading: Reading; takenOn: string; savedAt: string; source: "typed"; takenJustNow: boolean };
export type Result = { chat: Chat; replies: Out[]; save: Saved[] };

export const newChat = (parent: string, child: string): Chat => ({ parent, child, step: { at: "new" }, queue: [] });

const SIGNS = /chest pain|(can'?t|cannot|trouble|difficulty|hard to) breath|breathless|faint(ed|ing)?\b|unconscious|sudden(ly)? weak|slurred|(can'?t|cannot|trouble) speak|severe headache|\bfits?\b|seizure|face droop/i;
const isYes = (t: string) => /^(yes|y|yeah|yep|ok|okay|correct|right|i agree|agree)[.! ]*$/i.test(t);
const isNo = (t: string) => /^(no|n|nope|wrong|wrong number|not correct|i do not agree|don'?t agree)[.! ]*$/i.test(t);

export function indiaDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// Returns YYYY-MM-DD, or undefined when unclear, impossible or in the future.
export function parsePastDate(text: string, now: Date): string | undefined {
  const today = indiaDate(now);
  if (/\btoday\b/i.test(text)) return today;
  if (/\byesterday\b/i.test(text)) return indiaDate(new Date(now.getTime() - 86_400_000));
  const m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?(?:\s+(\d{4}))?\b/i);
  if (!m) return undefined;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  if (month < 0) return undefined;
  const build = (year: number) => {
    const d = new Date(Date.UTC(year, month, Number(m[1])));
    return d.getUTCMonth() === month && d.getUTCDate() === Number(m[1]) ? d.toISOString().slice(0, 10) : undefined;
  };
  const year = m[3] ? Number(m[3]) : Number(today.slice(0, 4));
  let date = build(year);
  if (date && date > today && !m[3]) date = build(year - 1); // "28 Dec" typed in January means last year
  return date && date <= today ? date : undefined;
}

export function handle(chat: Chat, msg: Incoming): Result {
  const text = (msg.text ?? "").trim();
  const urgent: Out[] = SIGNS.test(text) ? [say.emergency()] : [];
  const done = (step: Step, replies: Out[], queue = chat.queue, save: Saved[] = []): Result =>
    ({ chat: { ...chat, step, queue }, replies: [...urgent, ...replies], save });

  if (/^stop[.! ]*$/i.test(text)) return done({ at: "stopped" }, [say.stopped()], []);
  if (chat.step.at === "stopped" && !/^start[.! ]*$/i.test(text)) return done(chat.step, urgent.length ? [] : [say.stopped()]);

  // Consent comes before anything is read or saved.
  if (chat.step.at === "new" || chat.step.at === "stopped") return done({ at: "agree-save" }, [say.agreeSave(chat.parent)], []);
  if (chat.step.at === "agree-save") {
    if (isYes(text)) return done({ at: "agree-share" }, [say.agreeShare(chat.child)]);
    if (isNo(text)) return done({ at: "stopped" }, [say.declined()]);
    return done(chat.step, [say.agreeSave(chat.parent)]);
  }
  if (chat.step.at === "agree-share") {
    if (isYes(text)) return done({ at: "ready" }, [say.ready()]);
    if (isNo(text)) return done({ at: "stopped" }, [say.declined()]);
    return done(chat.step, [say.agreeShare(chat.child)]);
  }

  if (msg.hasPhoto) return done(chat.step, [say.photoLater()]);

  const ask = (queue: Reading[], save: Saved[] = [], before: Out[] = []): Result => {
    const next = queue[0];
    if (!next) return done({ at: "ready" }, before, [], save);
    if (next.type === "sugar" && typeof next.value === "number" && !next.unit) return done({ at: "unit" }, [...before, say.unit()], queue, save);
    if (next.type === "sugar" && !next.food) return done({ at: "food" }, [...before, say.food()], queue, save);
    return done({ at: "confirm" }, [...before, say.confirm(describe(next))], queue, save);
  };
  const saveFirst = (takenOn: string, takenJustNow: boolean): Result => {
    const [reading, ...rest] = chat.queue;
    const saved: Saved = { reading, takenOn, savedAt: msg.now.toISOString(), source: "typed", takenJustNow };
    return ask(rest, [saved], [say.saved(describe(reading), takenJustNow ? undefined : takenOn)]);
  };

  const step = chat.step;
  const onlyNumber = text.match(/^\d+(\.\d+)?$/) ? Number(text) : undefined;

  if (step.at === "confirm") {
    if (isYes(text)) return saveFirst(indiaDate(msg.now), true);
    if (isNo(text)) return done({ at: "retype" }, [say.retype()]);
    if (/^taken earlier$/i.test(text)) return done({ at: "when" }, [say.when()]);
  }
  if (step.at === "when") {
    const date = parsePastDate(text, msg.now);
    if (date) return saveFirst(date, false);
    if (!parseReadings(text).readings.length) return done(step, [say.whenUnclear()]);
  }
  if (step.at === "food") {
    const food = findFood(text) ?? (/^before$/i.test(text) ? "before" : /^after$/i.test(text) ? "after" : /not sure/i.test(text) ? "unknown" : undefined);
    if (food && !/\d/.test(text)) return ask([{ ...(chat.queue[0] as Sugar), food }, ...chat.queue.slice(1)]);
  }
  if (step.at === "unit") {
    const unit = findUnit(text);
    const first = chat.queue[0] as Sugar;
    if (/not sure/i.test(text)) return ask(chat.queue.slice(1), [], [say.unitNotSure()]);
    if (unit && !/\d/.test(text)) {
      if (!sugarIsLikely(first.value as number, unit)) return done({ at: "retype" }, [say.unlikely(`${first.value} ${unit}`)]);
      return ask([{ ...first, unit }, ...chat.queue.slice(1)]);
    }
  }
  if (step.at === "which-type") {
    if (/^(bp|blood pressure)$/i.test(text)) return done({ at: "bottom", top: step.value }, [say.bottomMissing(step.value)]);
    if (/^sugar$/i.test(text)) return fromText(`sugar ${step.value}`);
  }
  if (step.at === "bottom" && onlyNumber !== undefined) {
    if (bpIsLikely(step.top, onlyNumber)) return replaceOrAdd([{ type: "bp", top: step.top, bottom: onlyNumber }]);
    return done({ at: "retype" }, [say.unlikely(`${step.top}/${onlyNumber}`)]);
  }
  return fromText(text);

  function replaceOrAdd(readings: Reading[]): Result {
    // While one reading is being checked, a newly typed one replaces it.
    const midReading = ["confirm", "retype", "food", "unit", "when"].includes(step.at);
    return ask([...readings, ...(midReading ? chat.queue.slice(1) : chat.queue)]);
  }
  function fromText(t: string): Result {
    const { readings, issues } = parseReadings(t);
    const issue = issues[0];
    if (issue?.issue === "unlikely") return done({ at: "retype" }, [say.unlikely(issue.text)]); // nothing from an unclear message is used
    const note = issues.some(i => i.issue === "hba1c") ? [say.hba1cLater()] : [];
    if (readings.length) {
      const r = replaceOrAdd(readings);
      return { ...r, replies: [...urgent, ...note, ...r.replies.slice(urgent.length)] };
    }
    if (issue?.issue === "which-type") return done({ at: "which-type", value: issue.value }, [say.whichType(issue.value)]);
    if (issue?.issue === "bottom-missing") return done({ at: "bottom", top: issue.top }, [say.bottomMissing(issue.top)]);
    if (note.length) return done(step, note);
    if (urgent.length) return done(step, []);
    // Not understood: repeat the open question instead of losing the parent's place.
    if (step.at === "confirm" || step.at === "food" || step.at === "unit") return ask(chat.queue);
    if (step.at === "retype") return done(step, [say.retype()]);
    if (step.at === "which-type") return done(step, [say.whichType(step.value)]);
    if (step.at === "bottom") return done(step, [say.bottomMissing(step.top)]);
    return done(step, [say.help()]);
  }
}
