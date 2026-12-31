// The chat, as plain functions: (chat so far, new message or timer) -> (chat, replies, readings to save, notes for the child).
// Safety promises:
//  - `save` is filled in only after both agreements AND a "yes" to the exact reading shown.
//  - Help for an urgent number, or for warning signs, never waits for that "yes".
import { bpIsLikely, describe, findFood, findUnit, parseReadings, sugarIsLikely, type Reading, type Sugar } from "./readings.ts";
import { mid, say, tell, type Out } from "./messages.ts";
import { isNo, isYes, nextQuestion, question, type Profile, type Told } from "./profile.ts";
import { DISTRESS, MEDICINE, plain, saysFine, signsIn, someoneElse, TOOK_SUGAR } from "./words.ts";
import { lowDays, routine, urgentKind, type Past, type RuleId, type UrgentKind } from "./rules.ts";
import type { Report } from "./photo.ts";

type Step =
  | { at: "new" } | { at: "agree-save" } | { at: "agree-share" } | { at: "stopped"; erase?: boolean; active?: boolean }
  | { at: "ready" } | { at: "paused" } // paused: something important was said. Wait for the parent before asking more.
  | { at: "setup"; key: keyof Profile } | { at: "told" } | { at: "lang" }
  | { at: "which-type"; value: number; since?: string } | { at: "bottom"; top: number }
  | { at: "signs" } | { at: "whose" }
  | { at: "unit" } | { at: "food" } | { at: "confirm" } | { at: "when"; checked?: boolean }
  | { at: "retype"; since?: string; was?: string; tries?: number } // tries: unclear replies so far. A second one lets go.
  | { at: "expect"; kind: Pick }                                    // the parent tapped BP, Sugar or Report
  | { at: "urgent"; kind: UrgentKind; since: string; again?: boolean }
  | { at: "recheck"; since: string } | { at: "unwell" }
  | { at: "visit" } | { at: "visit-check"; date: string }
  | { at: "report"; report: Report };

// A reading waiting for "yes". `sentAt` is when the parent sent it. `takenOn` is set only when it is from an earlier time.
// askDate: typed with a date we could not use, so "When was it taken?" is asked before it is read back.
export type Pending = { reading: Reading; sentAt: string; takenOn?: string; helped?: boolean; whose?: boolean; others?: boolean; photo?: boolean; askDate?: boolean };
export type Chat = {
  parent: string; child: string; step: Step; queue: Pending[]; profile: Profile; told?: Told; toldChecked?: boolean;
  lastAt?: string; welcomed?: boolean; visit?: string; visitAsked?: boolean; visitAdvisedOn?: string;
  low?: { at: string; round: number };
  lang?: Lang; reminders?: "off"; remindedOn?: string; readingRemindedOn?: string; visitReminded?: string; hba1cRemindedOn?: string;
};
// fromPhoto: the text was read from a photo by the AI. It still has to be confirmed like typed numbers.
// report: a blood test report the AI read from a photo or PDF, waiting for the parent to check it.
export type Incoming = { text?: string; hasPhoto?: boolean; fromPhoto?: boolean; report?: Report; now: Date; past?: Past[] };
export type Saved = { reading: Reading; takenOn: string; takenAt?: string; savedAt: string; source: "typed" | "photo"; takenJustNow: boolean };
export type Note = { level: "now" | "today" | "week" | "info"; text: string; rule?: RuleId; confirmed: boolean };
export type Timer = { kind: "no-reply" | "recheck" | "expire"; since: string; minutes: number };
export type Result = { chat: Chat; replies: Out[]; save: Saved[]; notes: Note[]; timers: Timer[]; erase?: boolean; reports?: Report[] };

// The languages a parent can choose. Only English messages exist so far: Tamil is saved so we know who is waiting for it.
export type Lang = "en" | "ta";
export const newChat = (parent: string, child: string, told?: Told, lang?: Lang): Chat => ({ parent, child, step: { at: "new" }, queue: [], profile: {}, ...(told && Object.keys(told).length ? { told } : {}), ...(lang ? { lang } : {}) });

// BP, Sugar or Report: a tap on the buttons under the typing box, or the word typed alone ("sugar", "I want to send BP").
type Pick = "bp" | "sugar" | "report";
const SEND = "^(i want to |i'?d like to |i would like to |let me |can i |please )?(send |add |enter |upload |share |give )?(my |a |the |your )?";
const PICKS: [Pick, RegExp][] = [
  ["bp", new RegExp(`${SEND}(bp|b\\.p\\.?|blood pressure)( reading| value| number)?[.! ]*$`, "i")],
  ["sugar", new RegExp(`${SEND}(sugar|blood sugar|glucose|sugar level)( reading| value| number| level)?[.! ]*$`, "i")],
  ["report", new RegExp(`${SEND}(report|blood (test )?report|lab report|test report|blood test( results?)?)[.! ]*$`, "i")],
];
const pickIn = (t: string) => PICKS.find(([, re]) => re.test(t))?.[0];
const GREETING = /^(start|hi+|hello|hey|hai|vanakkam|namaste|good (morning|afternoon|evening|night))\b/i;
// The buttons start with a picture ("🩺 BP"). It is left out before the words are read.
const withoutIcon = (t: string) => t.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "");

const STOP = /^(please )?(stop|unsubscribe)( it| now| please| messages| messaging| famcare)?[.! ]*$/i;
const OK = /^ok(ay)?[.! ]*$/i; // polite, but not a yes to anything important
const HOLD_HOURS = 24;         // an unconfirmed reading is dropped after this (proposal)
const EPISODE_MINUTES = 120;   // a new low within this time belongs to the same episode (proposal)
const RECHECK_MINUTES = 15, EARLY_MINUTES = 10;
const NO_REPLY: Record<UrgentKind, number> = { "very-high-bp": 5, "low-sugar": 5, "low-bp": 15, "very-high-sugar": 15 }; // proposal

export function indiaDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
const couldBeLow = (n: number) => Number.isInteger(n) && n >= 20 && n < 70;
const minutes = (from: string, to: Date) => (to.getTime() - Date.parse(from)) / 60_000;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY_MONTH = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}\\b\\.?(?:\\s+(\\d{4})\\b)?`, "i");
const build = (year: number, month: number, day: number) => {
  const d = new Date(Date.UTC(year, month, day));
  return d.getUTCMonth() === month && d.getUTCDate() === day ? d.toISOString().slice(0, 10) : undefined;
};
const inDays = (now: Date, n: number) => indiaDate(new Date(now.getTime() + n * 86_400_000));

export function niceDate(date: string, now: Date): string {
  const [y, m, d] = date.split("-").map(Number), name = MONTHS[m - 1];
  return `${d} ${name[0].toUpperCase()}${name.slice(1)}${String(y) === indiaDate(now).slice(0, 4) ? "" : ` ${y}`}`;
}

const longDate = (date: string, now: Date) => `${new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"))}, ${niceDate(date, now)}`;
// Day first, as in India: "28/12", "28/12/2026". A BP never looks like this: its numbers are bigger.
// A dot only counts after "on" ("on 2.11") or with a year ("2.11.2026"), so "sugar 5.6" and "HbA1c 7.2" stay numbers.
const NUMERIC = /(?<![\d/.])(?:(?<=\b[Oo][Nn]\s+)|(?=\d{1,2}\/)|(?=\d{1,2}\.\d{1,2}\.\d{4}))(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?(?![\d/]|\.\d)/;

// The first "day/month" that could be a date: day 1 to 31, month 1 to 12. "86/54" or "95/65" is a BP, never a date.
const dayMonth = (d: string, mo: string) => Number(d) >= 1 && Number(d) <= 31 && Number(mo) >= 1 && Number(mo) <= 12;
const numericDate = (text: string) => [...text.matchAll(new RegExp(NUMERIC.source, "g"))].find(m => dayMonth(m[1], m[2]));
// True when the text holds something written as a date, such as "28 Dec", "28/12" or "31 Feb", even an impossible one.
const looksDated = (text: string) => DAY_MONTH.test(text) || numericDate(text) !== undefined;
const TYPO_DAYS = 31; // a date this close on the wrong side is treated as a mistake, not as another year
// A day and month typed without a year: of last year, this year and next year, the one nearest to today.
// "past": a reading date. A date only weeks ahead is a typo (undefined); one far ahead means last year.
// "coming": a visit date. A date only weeks back is a typo, or a visit that already happened (undefined); one long past means next year.
function nearestYear(month: number, day: number, now: Date, way: "past" | "coming"): string | undefined {
  const today = indiaDate(now), y = Number(today.slice(0, 4)), gap = (d: string) => Math.abs(Date.parse(d) - Date.parse(today));
  const all = [y - 1, y, y + 1].map(year => build(year, month, day)).filter((d): d is string => d !== undefined);
  const near = [...all].sort((a, b) => gap(a) - gap(b))[0];
  if (!near) return undefined;
  if (way === "past") return near <= today ? near : near <= inDays(now, TYPO_DAYS) ? undefined : all.filter(d => d <= today).at(-1);
  return near >= today ? near : near >= inDays(now, -TYPO_DAYS) ? undefined : all.find(d => d > today);
}

// Returns YYYY-MM-DD, or undefined when unclear, impossible or in the future.
export function parsePastDate(text: string, now: Date): string | undefined {
  const today = indiaDate(now);
  if (/\btoday\b/i.test(text)) return today;
  if (/\b(yesterday|last night)\b/i.test(text)) return inDays(now, -1);
  const ago = text.match(/\b(\d{1,2}) days? (ago|back)\b/i); if (ago) return inDays(now, -Number(ago[1]));
  const w = text.match(DAY_MONTH), m = w ?? numericDate(text);
  if (!m) return undefined;
  const month = w ? MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) : Number(m[2]) - 1, day = Number(m[1]);
  if (!m[3]) return nearestYear(month, day, now, "past"); // "28 Dec" typed in January means last year
  const date = build(Number(m[3]), month, day);
  return date && date <= today ? date : undefined;
}

// A coming date, up to a year ahead: "28 Dec", "28/12", "28/12/2026" (day first, as in India) or "tomorrow".
export function parseComingDate(text: string, now: Date): string | undefined {
  const today = indiaDate(now);
  if (/\btoday\b/i.test(text)) return today;
  if (/\btomorrow\b/i.test(text)) return inDays(now, 1);
  const w = text.match(DAY_MONTH), n = w ? null : text.trim().match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/);
  if (!w && !n) return undefined;
  const day = Number((w ?? n)![1]), month = w ? MONTHS.indexOf(w[2].slice(0, 3).toLowerCase()) : Number(n![2]) - 1, typed = (w ?? n)![3];
  if (month < 0 || month > 11) return undefined;
  const date = typed ? build(Number(typed), month, day) : nearestYear(month, day, now, "coming");
  return date && date >= today && date <= inDays(now, 366) ? date : undefined;
}

export function handle(before: Chat, msg: Incoming): Result {
  const text = plain(msg.text ?? ""), bare = withoutIcon(text), now = msg.now, nowIso = now.toISOString(), today = indiaDate(now);
  const chat: Chat = { ...before, profile: { ...before.profile }, lastAt: nowIso };
  // A reading nobody confirmed for a day is dropped, so a late "yes" cannot save it.
  if (chat.queue.length && before.lastAt && minutes(before.lastAt, now) >= HOLD_HOURS * 60) { chat.queue = []; if (!["stopped", "new"].includes(chat.step.at)) chat.step = { at: "paused" }; }

  const save: Saved[] = [], notes: Note[] = [], timers: Timer[] = [];
  const sharing = !["new", "agree-save", "agree-share", "stopped"].includes(chat.step.at);
  const note = (level: Note["level"], t: string, rule?: RuleId, confirmed = false) => { if (sharing) notes.push({ level, text: t, ...(rule ? { rule } : {}), confirmed }); };
  const distress = DISTRESS.test(text), signs = signsIn(text) === "hard", soft = signsIn(text) === "soft", urgent: Out[] = signs ? [say.emergency()] : [];
  const done = (step: Step, replies: Out[] = [], queue = chat.queue): Result => {
    if (queue.length) timers.push({ kind: "expire", since: nowIso, minutes: HOLD_HOURS * 60 });
    return { chat: { ...chat, step, queue }, replies: signs ? urgent : replies, save, notes, timers }; // the 108 message is always sent alone
  };
  if (signs) note("now", tell.unwell(chat.parent), "R0");

  // ---------- help, at any point, even before agreeing. Nothing is kept or shared unless the parent has agreed ----------
  const hold: Step = sharing ? { at: "paused" } : chat.step;
  if (distress) { note("now", tell.distress(chat.parent)); return done(hold, [say.distress()]); }
  if (/^(i )?(need|want) help\b|^help me\b/i.test(text)) { note("now", tell.asked(chat.parent)); return done(hold, [say.needHelp(chat.child)]); }
  if (/^i cannot call\b/i.test(text)) { note("now", tell.cannotCall(chat.parent), "R0"); return done(hold, [say.cannotCall(chat.child)]); }
  if (/^(i called (108|doctor|my doctor)|i am going)[.! ]*$/i.test(text)) return done(hold, [say.noted()]);
  if (/^sent by mistake[.! ]*$/i.test(text)) { note("info", tell.byMistake(chat.parent)); return done(hold, [say.byMistake()]); }

  // ---------- stopping, deleting and agreeing come before anything else ----------
  if (/^wrong person[.! ]*$/i.test(text)) return erase([say.wrongPerson()]);
  if (STOP.test(text) && chat.step.at !== "stopped") return done({ at: "stopped" }, [chat.step.at === "new" ? say.stillStopped() : say.stopped(chat.child)], []);
  if (/^delete( my)?( data| readings| details)?[.! ]*$/i.test(text) && chat.step.at !== "new") return done({ at: "stopped", erase: true, ...(sharing ? { active: true } : {}) }, [say.eraseCheck()], []);
  if (chat.step.at === "stopped") {
    if (chat.step.erase && (isYes(text) || /^yes,? delete/i.test(text))) return erase([say.erased()]);
    // "No, keep" after asking to delete while FamCare was running: carry on, nothing stops.
    if (chat.step.erase && chat.step.active && (isNo(text) || /^no,? keep/i.test(text))) { chat.step = { at: "paused" }; return chat.queue.length ? ask(chat.queue, [say.kept()]) : idle([say.kept()]); }
    if (!/^start[.! ]*$/i.test(text)) return done({ at: "stopped" }, signs ? [] : [say.stillStopped()]);
  }
  if (chat.step.at === "new" || chat.step.at === "stopped") return done({ at: "agree-save" }, [say.agreeSave(chat.parent, invitedBy())], []);
  if (chat.step.at === "agree-save") {
    if (isYes(text) && !OK.test(text)) return done({ at: "agree-share" }, [say.agreeShare(chat.child)]);
    if (isNo(text)) return done({ at: "stopped" }, [say.declined()]);
    return done(chat.step, [say.agreeSave(chat.parent, invitedBy())]);
  }
  if (chat.step.at === "agree-share") {
    if (isYes(text) && !OK.test(text)) {
      const toCheck = chat.told && !chat.toldChecked && chat.profile.bp === undefined && chat.profile.diabetes === undefined;
      if (toCheck) return idle([say.questionsFirstTold(chat.parent, chat.child)]);
      return idle(nextQuestion(chat.profile) ? [say.questionsFirst(chat.parent)] : [say.ready(chat.parent, chat.child, chat.profile)]);
    }
    if (isNo(text)) return done({ at: "stopped" }, [say.declined()]);
    return done(chat.step, [say.agreeShare(chat.child)]);
  }

  const step = chat.step;
  if (msg.hasPhoto) return done(step, [say.photoLater()]);
  if (msg.report) return done({ at: "report", report: msg.report }, [say.reportCheck(msg.report, niceDate(msg.report.date, now))]);
  if (step.at === "report") {
    if (isYes(text) || /^yes,? (that'?s|it is) right[.! ]*$/i.test(text)) {
      chat.step = { at: "paused" };
      const next = chat.queue.length ? ask(chat.queue, [say.reportSaved(chat.child)]) : idle([say.reportSaved(chat.child)]);
      return { ...next, reports: [step.report] };
    }
    if (isNo(text) || /^something is wrong[.! ]*$/i.test(text)) { chat.step = { at: "paused" }; return chat.queue.length ? ask(chat.queue, [say.reportWrong()]) : idle([say.reportWrong()]); }
  }

  // ---------- words and buttons that work at any point ----------
  if (/^(no|stop|turn off) reminders?[.! ]*$/i.test(text)) { chat.reminders = "off"; return done(step, [say.remindersOff()]); }
  if (/^(reminders? on|start reminders?|turn on reminders?)[.! ]*$/i.test(text)) { chat.reminders = undefined; return done(step, [say.remindersOn()]); }
  if (/^(language|change language|மொழி)[.! ]*$/i.test(text)) return done({ at: "lang" }, [say.langAsk()]);
  if (step.at === "lang") {
    const lang: Lang | undefined = /^english[.! ]*$/i.test(text) ? "en" : /^(tamil|தமிழ்)( \(தமிழ்\))?[.! ]*$/i.test(text) ? "ta" : undefined;
    if (lang) { chat.lang = lang; chat.step = { at: "paused" }; return chat.queue.length ? ask(chat.queue, [say.langSaved(lang)]) : idle([say.langSaved(lang)]); }
  }
  if (/^(help|menu|\?)[.! ]*$/i.test(text)) return done(["setup", "told", "report", "lang"].includes(step.at) ? { at: "paused" } : step, [say.help(chat.profile)]);
  // A tap on BP, Sugar or Report starts that kind of reading. A number not yet confirmed is dropped, as with "Wrong number".
  const pick = pickIn(bare);
  if (pick && ["ready", "paused", "expect", "confirm", "food", "unit", "when", "visit", "visit-check"].includes(step.at) || pick && step.at === "retype" && !step.since)
    return done({ at: "expect", kind: pick! }, [pick === "bp" ? say.askBp() : pick === "sugar" ? say.askSugar() : say.askReport()], []);
  const visitWord = text.match(/^(?:my )?(?:next )?(?:doctor'?s? )?visit\b(?: is)?(?: on)?\s*(.*)$/i);
  if (visitWord && step.at !== "urgent") {
    const date = parseComingDate(visitWord[1], now);
    return date ? done({ at: "visit-check", date }, [say.visitCheck(longDate(date, now))]) : done({ at: "visit" }, [say.visit()]);
  }

  // ---------- urgent help in progress ----------
  if (chat.low && lowLately() && TOOK_SUGAR.test(text)) {
    timers.push({ kind: "recheck", since: chat.low.at, minutes: RECHECK_MINUTES });
    return chat.queue.length ? ask(chat.queue, [say.tookSugar()]) : done({ at: "paused" }, [say.tookSugar()]);
  }
  if (step.at === "urgent") {
    const first = chat.queue[0], shown = describe(first.reading);
    if (/^wrong number[.! ]*$/i.test(text)) {
      note("info", tell.wrongNumber(chat.parent)); timers.push({ kind: "no-reply", since: nowIso, minutes: 5 });
      if (chat.low?.at === step.since) chat.low = undefined;
      return done({ at: "retype", since: nowIso, was: shown }, [say.retypeUrgent()]);
    }
    if (/\b(earlier|yesterday)\b/i.test(text) && !/\d/.test(text)) return done({ at: "when" }, [say.when()]);
    if (step.kind !== "low-sugar" && (isYes(text) || isNo(text) || soft)) return answered(step.kind, shown, !isNo(text));
    if (!parseReadings(text).readings.length) return done(step, signs ? [] : [urgentMessage(step.kind, shown, step.again, first.others)]);
  }
  if (step.at === "recheck" && /^i cannot check\b/i.test(text)) return done({ at: "unwell" }, [say.stillUnwell()]);
  if (soft && (step.at === "recheck" || step.at === "unwell")) { note("now", tell.noRecheck(chat.parent), "S1"); return done({ at: "paused" }, [say.takeSugarAgain()]); }
  if (step.at === "signs") {
    if (isYes(text)) { note("now", tell.unwell(chat.parent), "R0"); return done({ at: "paused" }, [say.emergency()]); }
    if (isNo(text)) return ask(chat.queue, [say.noSigns(chat.profile)]);
  }
  if (step.at === "whose") {
    if (/^(mine|my own|me|myself)[.! ]*$/i.test(text)) return ask([{ ...chat.queue[0], whose: undefined }, ...chat.queue.slice(1)]);
    if (/^(someone else|not mine)/i.test(text) || someoneElse(text, chat.parent) && !/\d/.test(text)) return ask(chat.queue.slice(1), [say.notTheirs()]);
  }
  if (step.at === "unwell") {
    if (isNo(text)) { note("today", tell.noRecheck(chat.parent), "S1"); return done({ at: "paused" }, [say.stayWithSomeone(chat.child)]); }
    if (isYes(text) || /not sure/i.test(text)) { note("now", tell.noRecheck(chat.parent), "S1"); return done({ at: "paused" }, [say.takeSugarAgain()]); }
  }

  // ---------- health questions ----------
  if (step.at === "told") {
    if (isYes(text) || /^yes,? that'?s right[.! ]*$/i.test(text)) { chat.toldChecked = true; chat.profile = { ...chat.profile, ...chat.told }; return idle([]); }
    if (isNo(text) || /^(something is wrong|not sure|i don'?t know)[.! ]*$/i.test(text)) { chat.toldChecked = true; return idle([say.toldWrong()]); }
  }
  if (step.at === "setup") {
    const value = question(step.key).read(text);
    if (value !== undefined) { chat.profile = { ...chat.profile, [step.key]: value }; return idle([]); }
  }

  // ---------- next doctor visit ----------
  if (step.at === "visit") {
    if (isNo(text) || /not booked|no date|skip|not yet|don'?t know/i.test(text)) return done({ at: "ready" }, [say.visitNone()]);
    const date = parseComingDate(text, now);
    if (date) return done({ at: "visit-check", date }, [say.visitCheck(longDate(date, now))]);
    if (saysFine(text)) return done(step, [say.visit()]);
    if (!soft && !MEDICINE.test(text) && !parseReadings(text).readings.length) return done(step, [say.visitUnclear()]);
  }
  if (step.at === "visit-check") {
    if (isYes(text)) { chat.visit = step.date; return done({ at: "ready" }, [say.visitSaved(niceDate(step.date, now), chat.child)]); }
    if (isNo(text) || /^wrong date/i.test(text)) return done({ at: "visit" }, [say.visit()]);
    const date = parseComingDate(text, now);
    if (date) return done({ at: "visit-check", date }, [say.visitCheck(longDate(date, now))]);
  }

  // ---------- checking one reading ----------
  if (step.at === "confirm") {
    if (isYes(text)) return saveFirst();
    if (/^wrong date/i.test(text) || /^taken earlier/i.test(text)) return done({ at: "when", checked: true }, [say.when()]); // the number itself was not in doubt
    if (isNo(text)) return done({ at: "retype" }, [say.retype()]);
  }
  if (step.at === "when") {
    const date = parsePastDate(text, now) ?? (/^(just now|right now|now|this (morning|afternoon|evening)|tonight|aaj|abhi)$/i.test(bare) ? indiaDate(now) : undefined);
    if (date && !parseReadings(withoutDate(text)).readings.length) {
      // The date also goes on the other readings typed in that same dated message (they are marked askDate).
      const same = chat.queue[0].askDate;
      chat.queue = chat.queue.map((p, i) => (i === 0 || (same && p.askDate && !p.takenOn) ? { ...p, takenOn: date } : p));
      return step.checked ? saveFirst() : ask(chat.queue);
    }
    if (/^(not sure|don.?t know|dont know|no idea|don.?t remember|i don.?t know)\b/i.test(text)) return ask(chat.queue.slice(1), [say.whenNotSure()]);
    if (!parseReadings(looksDated(text) ? withoutDate(text) : text).readings.length) return done(step, [say.whenUnclear()]);
  }
  if (step.at === "food") {
    const food = findFood(text) ?? (/^before$/i.test(text) ? "before" : /^after$/i.test(text) ? "after" : /not sure/i.test(text) ? "unknown" : undefined);
    if (food && !/\d/.test(text)) return ask([withReading({ ...(chat.queue[0].reading as Sugar), food }), ...chat.queue.slice(1)]);
  }
  if (step.at === "unit") {
    const unit = findUnit(text), first = chat.queue[0].reading as Sugar;
    if (/not sure/i.test(text)) return ask(chat.queue.slice(1), [say.unitNotSure()]);
    if (unit && !/\d/.test(text)) {
      if (!sugarIsLikely(first.value as number, unit)) return done({ at: "retype" }, [say.unlikely(`${first.value} ${unit}`)]);
      return ask([withReading({ ...first, unit }), ...chat.queue.slice(1)]);
    }
  }
  if (step.at === "which-type") {
    if (/^(bp|blood pressure)$/i.test(bare)) return done({ at: "bottom", top: step.value }, [say.bottomMissing(step.value)]);
    if (/^sugar$/i.test(bare)) return take([{ type: "sugar", value: step.value, ...(step.value >= 36 ? { unit: "mg/dL" as const } : {}) }]);
  }
  if (step.at === "bottom" && /^\d+(\.\d+)?$/.test(text)) {
    const bottom = Number(text);
    if (bpIsLikely(step.top, bottom)) return take([{ type: "bp", top: step.top, bottom }]);
    return done({ at: "retype" }, [say.unlikely(`${step.top}/${bottom}`)]);
  }
  if (step.at === "expect" && step.kind !== "report" && /\d/.test(text) && !/\b(bp|b\.p|blood pressure|pressure|sugar|glucose|fasting|pp)\b/i.test(text))
    return fromText(`${step.kind === "bp" ? "BP" : "sugar"} ${text}`); // "140" after tapping Sugar means sugar 140
  return fromText(text);

  // ==================== helpers ====================
  function invitedBy() { return chat.child.startsWith("Your ") ? undefined : chat.child; }
  function withReading(reading: Reading): Pending { return { ...chat.queue[0], reading }; }
  function erase(replies: Out[]): Result {
    return { chat: { ...newChat(chat.parent, chat.child), step: { at: "stopped" }, lastAt: nowIso }, replies: signs ? urgent : replies, save: [], notes: [], timers: [], erase: true };
  }

  // Nothing is being checked: carry on with the health questions, then show how to send a reading.
  function idle(replies: Out[]): Result {
    // What the child told us is checked with the parent once, before the questions it would answer.
    if (chat.told && !chat.toldChecked && chat.profile.bp === undefined && chat.profile.diabetes === undefined) return done({ at: "told" }, [...replies, say.toldCheck(chat.child, chat.told)], []);
    const q = nextQuestion(chat.profile);
    if (q) return done({ at: "setup", key: q.key }, [...replies, q.ask], []);
    if (!chat.welcomed) { chat.welcomed = true; return done({ at: "ready" }, [...replies, say.ready(chat.parent, chat.child, chat.profile), ...(chat.lang === "ta" ? [say.tamilSoon(chat.child)] : [])], []); }
    return done({ at: "ready" }, replies, []);
  }

  // Ask the next thing about the first reading in the queue. Urgent readings go first, and get help before any question.
  function ask(queue: Pending[], replies: Out[] = []): Result {
    const isUrgent = (p: Pending) => !p.helped && !p.takenOn && urgentKind(p.reading) !== undefined;
    const at = queue.findIndex(isUrgent);
    if (at >= 0) return startUrgent([queue[at], ...queue.filter((_, i) => i !== at)], replies);
    const next = queue[0];
    if (!next) return idle(replies);
    if (signs) return done({ at: "paused" }, [], queue); // getting help comes first. The number is kept and asked about later.
    if (soft && !lowLately()) return done({ at: "signs" }, [...replies, say.anySigns()], queue);
    if (next.whose) return done({ at: "whose" }, [...replies, say.whose(chat.parent)], queue);
    if (next.askDate && !next.takenOn) return done({ at: "when" }, [...replies, say.when()], queue);
    const r = next.reading;
    if (r.type === "sugar" && typeof r.value === "number" && !r.unit) return done({ at: "unit" }, [...replies, say.unit()], queue);
    if (r.type === "sugar" && !r.food) {
      // During a low, the food question can wait for good. It would only slow things down.
      if (next.helped || lowLately()) return ask([{ ...next, reading: { ...r, food: "unknown" } }, ...queue.slice(1)], replies);
      return done({ at: "food" }, [...replies, say.food()], queue);
    }
    return done({ at: "confirm" }, [...replies, say.confirm(describe(r), next.takenOn && niceDate(next.takenOn, now))], queue);
  }
  function lowLately() { return chat.low !== undefined && minutes(chat.low.at, now) < EPISODE_MINUTES; }

  function urgentMessage(kind: UrgentKind, shown: string, again = false, others = false): Out {
    return kind === "low-sugar" ? say.lowSugar(shown, again, others) : kind === "low-bp" ? say.lowBp(shown) : kind === "very-high-bp" ? say.veryHighBp(shown) : say.veryHighSugar(shown);
  }
  function startUrgent(queue: Pending[], replies: Out[]): Result {
    const first = { ...queue[0], helped: true }, kind = urgentKind(first.reading)!, shown = describe(first.reading), q = [first, ...queue.slice(1)];
    if (kind === "low-sugar") {
      const again = lowLately(), round = !again ? 1 : minutes(chat.low!.at, now) >= EARLY_MINUTES ? chat.low!.round + 1 : chat.low!.round;
      chat.low = { at: nowIso, round };
      // Someone who may not be able to swallow must never be told to take sugar.
      if (signs) return done({ at: "paused" }, replies, q);
      if (round >= 3) { note("now", tell.stillLow(chat.parent, shown), "S1"); return done({ at: "paused" }, [...replies, say.lowSugarHospital(shown)], q); }
      note("now", tell.low(chat.parent, shown), "S1");
      timers.push({ kind: "no-reply", since: nowIso, minutes: NO_REPLY[kind] });
      return done({ at: "urgent", kind, since: nowIso, again: round > 1 }, [...replies, say.lowSugar(shown, round > 1, first.others)], q);
    }
    if (signs) return done({ at: "paused" }, replies, q); // 108 has already been said, and the child told
    timers.push({ kind: "no-reply", since: nowIso, minutes: NO_REPLY[kind] });
    return done({ at: "urgent", kind, since: nowIso }, [...replies, urgentMessage(kind, shown)], q);
  }
  function answered(kind: Exclude<UrgentKind, "low-sugar">, shown: string, sign: boolean): Result {
    const p = chat.parent;
    const [level, told, rule, reply]: [Note["level"], string, RuleId, Out] = ({
      "very-high-bp": sign ? ["now", tell.bpSign(p, shown), "B1", say.veryHighBpSign(shown)] : ["today", tell.bpNoSign(p, shown), "B2", say.veryHighBpNoSign(shown)],
      "low-bp": sign ? ["now", tell.lowBpSign(p, shown), "B3", say.lowBpSign(shown)] : ["today", tell.lowBpNoSign(p, shown), "B3", say.lowBpNoSign(shown)],
      "very-high-sugar": sign ? ["now", tell.sugarSign(p, shown), "S3", say.veryHighSugarSign()] : ["today", tell.sugarNoSign(p, shown), "S4", say.veryHighSugarNoSign(shown)],
    } as Record<typeof kind, [Note["level"], string, RuleId, Out]>)[kind];
    note(level, told, rule);
    return sign ? done({ at: "paused" }, [reply]) : ask(chat.queue, [reply]); // with a sign, getting help comes before checking the number
  }

  function saveFirst(): Result {
    const [first, ...rest] = chat.queue, r = first.reading, shown = describe(r), sentOn = indiaDate(new Date(first.sentAt));
    const past = msg.past ?? [], takenOn = first.takenOn ?? sentOn;
    save.push({ reading: r, takenOn, ...(first.takenOn ? {} : { takenAt: first.sentAt }), savedAt: nowIso, source: first.photo ? "photo" : "typed", takenJustNow: !first.takenOn });
    if (first.takenOn && urgentKind(r) && first.takenOn >= inDays(now, -7)) {
      const date = niceDate(first.takenOn, now), kind = urgentKind(r)!; note("today", tell.old(chat.parent, shown, date), undefined, true);
      return ask(rest, [say.savedOld(shown, date, kind.startsWith("low"))]);
    }
    if (first.takenOn) return ask(rest, [say.saved(shown, niceDate(first.takenOn, now))]);
    if (urgentKind(r)) return rest.length ? ask(rest, [say.saved(shown)]) : done({ at: "paused" }, [say.saved(shown)], []); // help was already given

    if (r.type === "sugar" && lowLately()) {
      const value = typeof r.value === "number" && r.unit;
      if (value) {
        const o = routine(r, chat.profile, past, takenOn);
        if (o.rule === "S5") { note("info", `${chat.parent}'s ${shown} is close to low. We asked them to check again in 15 minutes.`, "S5", true); timers.push({ kind: "recheck", since: chat.low!.at, minutes: RECHECK_MINUTES }); return done({ at: "paused" }, [say.closeToLow(shown)], rest); }
        chat.low = undefined; note("info", tell.recovered(chat.parent, shown), "S1", true);
        const n = lowDays(past, takenOn);
        if (n >= 2) { note("week", tell.lowTwice(chat.parent, n), "S9", true); return done({ at: "paused" }, [say.afterLow(shown), say.lowTwice(n)], rest); }
        return done({ at: "paused" }, [say.afterLow(shown)], rest);
      }
    }
    const o = routine(r, chat.profile, past, takenOn, chat.visitAdvisedOn), bp = r.type === "bp", what = bp ? "BP" : "sugar", p = chat.parent;
    const important = (reply: Out): Result => (rest.length ? ask(rest, [reply]) : done({ at: "paused" }, [reply], []));
    switch (o.rule) {
      case "B4": note("today", tell.tomorrow(p, shown), o.rule, true); return important(say.doctorTomorrow(shown));
      case "B5": note("week", tell.week(p, shown), o.rule, true); return important(say.doctorThisWeek(shown));
      case "B6": case "S6": chat.visitAdvisedOn = takenOn; note("week", tell.planVisit(p, what, o.aboveDays!, o.days!), o.rule, true); return important(say.planVisit(shown, what, o.aboveDays!, o.days!));
      case "S5": return important(say.closeToLow(shown));
      case "N1": return important(say.askDoctorToCheck(shown));
    }
    const reply = o.rule === "B8" || o.rule === "S8" ? say.onTarget(shown, o.target!) : o.rule ? say.checkTomorrow(shown, o.target!, bp) : say.saved(shown);
    if (rest.length || nextQuestion(chat.profile) || !chat.welcomed) return ask(rest, [reply]);
    if (!chat.visitAsked && !chat.visit) { chat.visitAsked = true; return done({ at: "visit" }, [reply, say.visit()], []); }
    return done({ at: "ready" }, [reply], []);
  }

  function dropFirst(reply: Out): Result { const rest = chat.queue.slice(1); return rest.length ? ask(rest, [reply]) : done({ at: "ready" }, [reply], []); }
  function withoutDate(t: string) { const nd = numericDate(t); return (nd ? t.slice(0, nd.index) + " " + t.slice(nd.index! + nd[0].length) : t).replace(DAY_MONTH, " ").replace(/\b(yesterday|today|last night|\d{1,2} days? (ago|back))\b/gi, " "); }
  function withNew(readings: Reading[], takenOn?: string, extra: Partial<Pending> = {}): Pending[] {
    // While one reading is being checked, a newly typed one of the same kind replaces it. A different kind waits its turn.
    const midReading = ["confirm", "retype", "food", "unit", "when", "urgent", "paused", "signs", "whose"].includes(step.at);
    const replaces = midReading && (step.at === "retype" || readings.some(x => x.type === chat.queue[0]?.reading.type));
    const added = readings.map(reading => ({ reading, sentAt: nowIso, ...(takenOn ? { takenOn } : {}), ...(msg.fromPhoto ? { photo: true } : {}), ...extra }));
    // While "When was it taken?" is waiting, the reading being dated stays first; another kind waits behind it.
    if (step.at === "when" && !replaces && chat.queue.length) return [chat.queue[0], ...added, ...chat.queue.slice(1)];
    return [...added, ...(replaces ? chat.queue.slice(1) : chat.queue)];
  }
  function take(readings: Reading[], takenOn?: string, replies: Out[] = [], extra: Partial<Pending> = {}): Result {
    return ask(withNew(readings, takenOn, extra), replies);
  }
  function fromText(t: string): Result {
    const past = /\btoday\b/i.test(t) ? undefined : parsePastDate(t, now);
    // A date we could not use (in the future, or a few weeks off) must not quietly become "just now".
    const badDate = !past && !/\btoday\b/i.test(t) && looksDated(t);
    const { readings, issues, others } = parseReadings(past || badDate ? withoutDate(t) : t), issue = issues[0];
    if (issue?.issue === "unlikely") return done({ at: "retype" }, [say.unlikely(issue.text)]); // nothing from an unclear message is used
    const before = issues.some(i => i.issue === "hba1c") ? [say.hba1cLater()] : [];
    if (readings.length && badDate && !readings.some(r => urgentKind(r) !== undefined)) {
      const extra = { ...(others ? { others } : {}), ...(someoneElse(t, chat.parent) ? { whose: true } : {}) };
      return take(readings, undefined, before, { ...extra, askDate: true });
    }
    if (readings.length) return take(readings, past, before, { ...(others ? { others } : {}), ...(someoneElse(t, chat.parent) ? { whose: true } : {}) });
    if (issue?.issue === "which-type") {
      if (!couldBeLow(issue.value)) return done({ at: "which-type", value: issue.value }, [say.whichType(issue.value)]);
      timers.push({ kind: "no-reply", since: nowIso, minutes: NO_REPLY["low-sugar"] });
      return done({ at: "which-type", value: issue.value, since: nowIso }, [say.whichTypeLow(issue.value)]);
    }
    if (issue?.issue === "bottom-missing") return done({ at: "bottom", top: issue.top }, [say.bottomMissing(issue.top)]);
    if (before.length) return done(step, before);
    if (signs) return done(chat.queue.length || step.at !== "ready" ? step : { at: "paused" }, []);
    if (soft) return done({ at: "signs" }, [say.anySigns()]);
    if (MEDICINE.test(t)) return done(step, [say.medicine()]);
    // Not understood: repeat the open question instead of losing the parent's place.
    if (step.at === "setup") return done(step, [question(step.key).ask]);
    if (step.at === "told") return done(step, [say.toldCheck(chat.child, chat.told ?? {})]);
    if (step.at === "lang") return done(step, [say.langAsk()]);
    if (step.at === "report") return done(step, [say.reportCheck(step.report, niceDate(step.report.date, now))]);
    if (["confirm", "food", "unit", "whose"].includes(step.at)) return ask(chat.queue);
    if (step.at === "retype") {
      if (step.since) return done(step, [say.retypeUrgent()]); // after an urgent number, keep asking: the child is told if no reply comes
      // A greeting, or a second unclear reply, lets go of the wrong number instead of asking again and again.
      if (GREETING.test(t)) return dropFirst(say.hi(chat.parent, true));
      if ((step.tries ?? 0) >= 1) return dropFirst(say.retypeDropped());
      return done({ ...step, tries: (step.tries ?? 0) + 1 }, [say.retype()]);
    }
    if (step.at === "which-type") return done(step, [couldBeLow(step.value) ? say.whichTypeLow(step.value) : say.whichType(step.value)]);
    if (step.at === "bottom") return done(step, [say.bottomMissing(step.top)]);
    if (step.at === "visit-check") return done(step, [say.visitCheck(longDate(step.date, now))]);
    if (step.at === "signs") return done(step, [say.anySigns()]);
    if (step.at === "recheck") return done(step, [say.recheck()]);
    if (step.at === "unwell") return done(step, [say.stillUnwell()]);
    if (step.at === "paused" && chat.queue.length) return ask(chat.queue);
    if (step.at === "paused" && (nextQuestion(chat.profile) || !chat.welcomed)) return idle([]);
    // "You are welcome" only answers a thank-you; a greeting or a stray yes/no keeps the usual reply.
    if (/^(thanks?|thank you|thank u|thx)\b/i.test(t)) return done({ at: "ready" }, [say.welcome()]);
    if (GREETING.test(t)) return done({ at: "ready" }, [say.hi(chat.parent)]);
    if (isYes(t) || isNo(t)) return done({ at: "ready" }, [say.thanks()]);
    if (saysFine(t)) return done({ at: "ready" }, [say.fine()]);
    return done({ at: "ready" }, [say.unclear(chat.profile)]);
  }
}

// A waiting time has passed. Returns nothing when the parent has already moved on or stopped.
export function onTimer(chat: Chat, timer: Pick<Timer, "kind" | "since">, now: Date): Result | undefined {
  const step = chat.step, nowIso = now.toISOString();
  const result = (next: Chat, replies: Out[], notes: Note[] = [], timers: Timer[] = []): Result => ({ chat: next, replies, notes, timers, save: [] });
  if (["new", "agree-save", "agree-share", "stopped"].includes(step.at)) return undefined;
  if (timer.kind === "expire") {
    if (!chat.queue.length || chat.lastAt !== timer.since) return undefined;
    return result({ ...chat, queue: [], step: { at: "paused" } }, []);
  }
  if (timer.kind === "recheck") {
    if (chat.low?.at !== timer.since) return undefined;
    return result({ ...chat, step: { at: "recheck", since: nowIso } }, [say.recheck()], [], [{ kind: "no-reply", since: nowIso, minutes: 5 }]);
  }
  if (!("since" in step) || step.since !== timer.since) return undefined;
  if (step.at === "recheck") return result(chat, [], [{ level: "now", text: tell.noRecheck(chat.parent), rule: "S1", confirmed: false }]);
  if (step.at === "which-type") return result(chat, [say.whichTypeLow(step.value)], [{ level: "now", text: tell.noReply(chat.parent, String(step.value)), confirmed: false }]);
  if (step.at === "retype") return result(chat, [], [{ level: "now", text: tell.noReply(chat.parent, step.was ?? "a reading"), confirmed: false }]);
  if (step.at !== "urgent") return undefined;
  const shown = describe(chat.queue[0].reading), rule = ({ "very-high-bp": "B2", "low-bp": "B3", "very-high-sugar": "S4", "low-sugar": "S1" } as const)[step.kind];
  return result(chat, step.kind === "low-sugar" ? [say.lowSugar(shown, step.again ?? false, chat.queue[0].others)] : [], [{ level: "now", text: tell.noReply(chat.parent, shown), rule, confirmed: false }]);
}
