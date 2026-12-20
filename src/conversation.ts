// The chat, as plain functions: (chat so far, new message or timer) -> (chat, replies, readings to save, notes for the child).
// Safety promises:
//  - `save` is filled in only after both agreements AND a "yes" to the exact reading shown.
//  - Help for an urgent number, or for warning signs, never waits for that "yes".
import { bpIsLikely, describe, findFood, findUnit, parseReadings, sugarIsLikely, type Reading, type Sugar } from "./readings.ts";
import { mid, say, tell, type Out } from "./messages.ts";
import { isNo, isYes, nextQuestion, question, type Profile } from "./profile.ts";
import { lowDays, routine, urgentKind, type Past, type RuleId, type UrgentKind } from "./rules.ts";

type Step =
  | { at: "new" } | { at: "agree-save" } | { at: "agree-share" } | { at: "stopped"; erase?: boolean }
  | { at: "ready" } | { at: "paused" } // paused: something important was said. Wait for the parent before asking more.
  | { at: "setup"; key: keyof Profile }
  | { at: "which-type"; value: number } | { at: "bottom"; top: number }
  | { at: "unit" } | { at: "food" } | { at: "confirm" } | { at: "when"; checked?: boolean }
  | { at: "retype"; since?: string; was?: string }
  | { at: "urgent"; kind: UrgentKind; since: string; again?: boolean }
  | { at: "recheck"; since: string } | { at: "unwell" }
  | { at: "visit" } | { at: "visit-check"; date: string };

// A reading waiting for "yes". `sentAt` is when the parent sent it. `takenOn` is set only when it is from an earlier time.
export type Pending = { reading: Reading; sentAt: string; takenOn?: string; helped?: boolean };
export type Chat = {
  parent: string; child: string; step: Step; queue: Pending[]; profile: Profile;
  lastAt?: string; welcomed?: boolean; visit?: string; visitAsked?: boolean; visitAdvisedOn?: string;
  low?: { at: string; round: number };
};
export type Incoming = { text?: string; hasPhoto?: boolean; now: Date; past?: Past[] };
export type Saved = { reading: Reading; takenOn: string; takenAt?: string; savedAt: string; source: "typed"; takenJustNow: boolean };
export type Note = { level: "now" | "today" | "week" | "info"; text: string; rule?: RuleId; confirmed: boolean };
export type Timer = { kind: "no-reply" | "recheck" | "expire"; since: string; minutes: number };
export type Result = { chat: Chat; replies: Out[]; save: Saved[]; notes: Note[]; timers: Timer[]; erase?: boolean };

export const newChat = (parent: string, child: string): Chat => ({ parent, child, step: { at: "new" }, queue: [], profile: {} });

const SIGNS = /chest pain|(can'?t|cannot|trouble|difficulty|hard to) (breath|swallow|wake)|breathless|(not|won'?t) (waking|wake)|faint(ed|ing)\b|unconscious|sudden(ly)? weak|slurred|(can'?t|cannot|trouble) (speak|see)|severe headache|\bfits?\b|seizure|face (is )?droop/i;
const STOP = /^(please )?(stop|unsubscribe)( it| now| please| messages| messaging| famcare)?[.! ]*$/i;
const MEDICINE = /\b(tablets?|medicines?|medication|dos(e|age)|insulin|pills?)\b/i;
const HOLD_HOURS = 24;         // an unconfirmed reading is dropped after this (proposal)
const EPISODE_MINUTES = 120;   // a new low within this time belongs to the same episode (proposal)
const RECHECK_MINUTES = 15, EARLY_MINUTES = 10;
const NO_REPLY: Record<UrgentKind, number> = { "very-high-bp": 5, "low-sugar": 5, "low-bp": 15, "very-high-sugar": 15 }; // proposal

export function indiaDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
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

// Returns YYYY-MM-DD, or undefined when unclear, impossible or in the future.
export function parsePastDate(text: string, now: Date): string | undefined {
  const today = indiaDate(now);
  if (/\btoday\b/i.test(text)) return today;
  if (/\byesterday\b/i.test(text)) return inDays(now, -1);
  const m = text.match(DAY_MONTH);
  if (!m) return undefined;
  const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), day = Number(m[1]);
  const year = m[3] ? Number(m[3]) : Number(today.slice(0, 4));
  let date = build(year, month, day);
  if (date && date > today && !m[3]) date = build(year - 1, month, day); // "28 Dec" typed in January means last year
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
  const year = typed ? Number(typed) : Number(today.slice(0, 4));
  let date = build(year, month, day);
  if (!typed && (!date || date < today)) date = build(year + 1, month, day);
  return date && date >= today && date <= inDays(now, 366) ? date : undefined;
}

export function handle(before: Chat, msg: Incoming): Result {
  const text = (msg.text ?? "").trim(), now = msg.now, nowIso = now.toISOString(), today = indiaDate(now);
  const chat: Chat = { ...before, profile: { ...before.profile }, lastAt: nowIso };
  // A reading nobody confirmed for a day is dropped, so a late "yes" cannot save it.
  if (chat.queue.length && before.lastAt && minutes(before.lastAt, now) >= HOLD_HOURS * 60) { chat.queue = []; if (!["stopped", "new"].includes(chat.step.at)) chat.step = { at: "paused" }; }

  const save: Saved[] = [], notes: Note[] = [], timers: Timer[] = [];
  const sharing = !["new", "agree-save", "agree-share", "stopped"].includes(chat.step.at);
  const note = (level: Note["level"], t: string, rule?: RuleId, confirmed = false) => { if (sharing) notes.push({ level, text: t, ...(rule ? { rule } : {}), confirmed }); };
  const signs = SIGNS.test(text), urgent: Out[] = signs ? [say.emergency()] : [];
  const done = (step: Step, replies: Out[] = [], queue = chat.queue): Result => {
    if (queue.length) timers.push({ kind: "expire", since: nowIso, minutes: HOLD_HOURS * 60 });
    return { chat: { ...chat, step, queue }, replies: [...urgent, ...replies], save, notes, timers };
  };
  if (signs) note("now", tell.unwell(chat.parent), "R0");

  // ---------- stopping, deleting and agreeing come before anything else ----------
  if (/^wrong person[.! ]*$/i.test(text)) return erase([say.wrongPerson()]);
  if (STOP.test(text) && chat.step.at !== "stopped") return done({ at: "stopped" }, [chat.step.at === "new" ? say.stillStopped() : say.stopped(chat.child)], []);
  if (/^delete( my)?( data| readings| details)?[.! ]*$/i.test(text) && chat.step.at !== "new") return done({ at: "stopped", erase: true }, [say.eraseCheck()], []);
  if (chat.step.at === "stopped") {
    if (chat.step.erase && (isYes(text) || /^yes,? delete/i.test(text))) return erase([say.erased()]);
    if (!/^start[.! ]*$/i.test(text)) return done({ at: "stopped" }, signs ? [] : [say.stillStopped()]);
  }
  if (chat.step.at === "new" || chat.step.at === "stopped") return done({ at: "agree-save" }, [say.agreeSave(chat.parent, invitedBy())], []);
  if (chat.step.at === "agree-save") {
    if (isYes(text)) return done({ at: "agree-share" }, [say.agreeShare(chat.child)]);
    if (isNo(text)) return done({ at: "stopped" }, [say.declined()]);
    return done(chat.step, [say.agreeSave(chat.parent, invitedBy())]);
  }
  if (chat.step.at === "agree-share") {
    if (isYes(text)) return idle(nextQuestion(chat.profile) ? [say.questionsFirst()] : []);
    if (isNo(text)) return done({ at: "stopped" }, [say.declined()]);
    return done(chat.step, [say.agreeShare(chat.child)]);
  }

  const step = chat.step;
  if (msg.hasPhoto) return done(step, [say.photoLater()]);

  // ---------- words and buttons that work at any point ----------
  if (/^(help|menu|\?)[.! ]*$/i.test(text)) return done(step.at === "setup" ? { at: "paused" } : step, [say.help(chat.profile)]);
  if (/^(i )?(need|want) help\b|^help me\b/i.test(text)) { note("now", tell.asked(chat.parent)); return done({ at: "paused" }, [say.needHelp(chat.child)]); }
  if (/^i cannot call\b/i.test(text)) { note("now", tell.cannotCall(chat.parent), "R0"); return done({ at: "paused" }, [say.cannotCall(chat.child)]); }
  if (/^(i called (108|doctor|my doctor)|i am going)[.! ]*$/i.test(text)) return done({ at: "paused" }, [say.noted()]);
  const visitWord = text.match(/^(?:my )?(?:next )?(?:doctor'?s? )?visit\b(?: is)?(?: on)?\s*(.*)$/i);
  if (visitWord && step.at !== "urgent") {
    const date = parseComingDate(visitWord[1], now);
    return date ? done({ at: "visit-check", date }, [say.visitCheck(niceDate(date, now))]) : done({ at: "visit" }, [say.visit()]);
  }

  // ---------- urgent help in progress ----------
  if (step.at === "urgent") {
    const first = chat.queue[0], shown = describe(first.reading);
    if (/^wrong number[.! ]*$/i.test(text)) {
      note("info", tell.wrongNumber(chat.parent)); timers.push({ kind: "no-reply", since: nowIso, minutes: 5 });
      if (chat.low?.at === step.since) chat.low = undefined;
      return done({ at: "retype", since: nowIso, was: shown }, [say.retypeUrgent()]);
    }
    if (/\b(earlier|yesterday)\b/i.test(text) && !/\d/.test(text)) return done({ at: "when" }, [say.when()]);
    if (step.kind === "low-sugar") {
      if (/\b(took|had) (the )?sugar\b|^i took|^done\b/i.test(text) || isYes(text)) {
        timers.push({ kind: "recheck", since: step.since, minutes: RECHECK_MINUTES });
        return ask(chat.queue, [say.tookSugar()]);
      }
    } else if (isYes(text) || isNo(text)) return answered(step.kind, shown, isYes(text));
    if (!parseReadings(text).readings.length) return done(step, signs ? [] : [urgentMessage(step.kind, shown, step.again)]);
  }
  if (step.at === "recheck" && /^i cannot check\b/i.test(text)) return done({ at: "unwell" }, [say.stillUnwell()]);
  if (step.at === "unwell") {
    if (isNo(text)) { note("today", tell.noRecheck(chat.parent), "S1"); return done({ at: "paused" }, [say.stayWithSomeone(chat.child)]); }
    if (isYes(text) || /not sure/i.test(text)) { note("now", tell.noRecheck(chat.parent), "S1"); return done({ at: "paused" }, [say.takeSugarAgain()]); }
  }

  // ---------- health questions ----------
  if (step.at === "setup") {
    const value = question(step.key).read(text);
    if (value !== undefined) { chat.profile = { ...chat.profile, [step.key]: value }; return idle([]); }
  }

  // ---------- next doctor visit ----------
  if (step.at === "visit") {
    if (isNo(text) || /not booked|no date|skip|not yet|don'?t know/i.test(text)) return done({ at: "ready" }, [say.visitNone()]);
    const date = parseComingDate(text, now);
    if (date) return done({ at: "visit-check", date }, [say.visitCheck(niceDate(date, now))]);
    if (!parseReadings(text).readings.length) return done(step, [say.visitUnclear()]);
  }
  if (step.at === "visit-check") {
    if (isYes(text)) { chat.visit = step.date; return done({ at: "ready" }, [say.visitSaved(niceDate(step.date, now), chat.child)]); }
    if (isNo(text) || /^wrong date/i.test(text)) return done({ at: "visit" }, [say.visit()]);
    const date = parseComingDate(text, now);
    if (date) return done({ at: "visit-check", date }, [say.visitCheck(niceDate(date, now))]);
  }

  // ---------- checking one reading ----------
  if (step.at === "confirm") {
    if (isYes(text)) return saveFirst();
    if (/^wrong date/i.test(text) || /^taken earlier/i.test(text)) return done({ at: "when", checked: true }, [say.when()]); // the number itself was not in doubt
    if (isNo(text)) return done({ at: "retype" }, [say.retype()]);
  }
  if (step.at === "when") {
    const date = parsePastDate(text, now);
    if (date && !parseReadings(withoutDate(text)).readings.length) {
      chat.queue = [{ ...chat.queue[0], takenOn: date }, ...chat.queue.slice(1)];
      return step.checked ? saveFirst() : ask(chat.queue);
    }
    if (!parseReadings(text).readings.length) return done(step, [say.whenUnclear()]);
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
    if (/^(bp|blood pressure)$/i.test(text)) return done({ at: "bottom", top: step.value }, [say.bottomMissing(step.value)]);
    if (/^sugar$/i.test(text)) return fromText(`sugar ${step.value}`);
  }
  if (step.at === "bottom" && /^\d+(\.\d+)?$/.test(text)) {
    const bottom = Number(text);
    if (bpIsLikely(step.top, bottom)) return take([{ type: "bp", top: step.top, bottom }]);
    return done({ at: "retype" }, [say.unlikely(`${step.top}/${bottom}`)]);
  }
  return fromText(text);

  // ==================== helpers ====================
  function invitedBy() { return chat.child.startsWith("Your ") ? undefined : chat.child; }
  function withReading(reading: Reading): Pending { return { ...chat.queue[0], reading }; }
  function erase(replies: Out[]): Result {
    return { chat: { ...newChat(chat.parent, chat.child), step: { at: "stopped" }, lastAt: nowIso }, replies: [...urgent, ...replies], save: [], notes: [], timers: [], erase: true };
  }

  // Nothing is being checked: carry on with the health questions, then show how to send a reading.
  function idle(replies: Out[]): Result {
    const q = nextQuestion(chat.profile);
    if (q) return done({ at: "setup", key: q.key }, [...replies, q.ask], []);
    if (!chat.welcomed) { chat.welcomed = true; return done({ at: "ready" }, [...replies, say.ready(chat.parent, chat.child, chat.profile)], []); }
    return done({ at: "ready" }, replies, []);
  }

  // Ask the next thing about the first reading in the queue. Urgent readings go first, and get help before any question.
  function ask(queue: Pending[], replies: Out[] = []): Result {
    const isUrgent = (p: Pending) => !p.helped && !p.takenOn && urgentKind(p.reading) !== undefined;
    const at = queue.findIndex(isUrgent);
    if (at >= 0) return startUrgent([queue[at], ...queue.filter((_, i) => i !== at)], replies);
    const next = queue[0];
    if (!next) return idle(replies);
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

  function urgentMessage(kind: UrgentKind, shown: string, again = false): Out {
    return kind === "low-sugar" ? say.lowSugar(shown, again) : kind === "low-bp" ? say.lowBp(shown) : kind === "very-high-bp" ? say.veryHighBp(shown) : say.veryHighSugar(shown);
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
      return done({ at: "urgent", kind, since: nowIso, again: round > 1 }, [...replies, say.lowSugar(shown, round > 1)], q);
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
    save.push({ reading: r, takenOn, ...(first.takenOn ? {} : { takenAt: first.sentAt }), savedAt: nowIso, source: "typed", takenJustNow: !first.takenOn });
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

  function withoutDate(t: string) { return t.replace(DAY_MONTH, " ").replace(/\b(yesterday|today)\b/gi, " "); }
  function take(readings: Reading[], takenOn?: string, replies: Out[] = []): Result {
    // While one reading is being checked, a newly typed one replaces it.
    const midReading = ["confirm", "retype", "food", "unit", "when", "urgent", "paused"].includes(step.at);
    const added = readings.map(reading => ({ reading, sentAt: nowIso, ...(takenOn ? { takenOn } : {}) }));
    return ask([...added, ...(midReading ? chat.queue.slice(1) : chat.queue)], replies);
  }
  function fromText(t: string): Result {
    const past = /\btoday\b/i.test(t) ? undefined : parsePastDate(t, now);
    const { readings, issues } = parseReadings(past ? withoutDate(t) : t), issue = issues[0];
    if (issue?.issue === "unlikely") return done({ at: "retype" }, [say.unlikely(issue.text)]); // nothing from an unclear message is used
    const before = issues.some(i => i.issue === "hba1c") ? [say.hba1cLater()] : [];
    if (readings.length) return take(readings, past, before);
    if (issue?.issue === "which-type") return done({ at: "which-type", value: issue.value }, [say.whichType(issue.value)]);
    if (issue?.issue === "bottom-missing") return done({ at: "bottom", top: issue.top }, [say.bottomMissing(issue.top)]);
    if (before.length) return done(step, before);
    if (signs) return done(chat.queue.length || step.at !== "ready" ? step : { at: "paused" }, []);
    if (MEDICINE.test(t)) return done(step, [say.medicine()]);
    // Not understood: repeat the open question instead of losing the parent's place.
    if (step.at === "setup") return done(step, [question(step.key).ask]);
    if (["confirm", "food", "unit"].includes(step.at)) return ask(chat.queue);
    if (step.at === "retype") return done(step, [step.since ? say.retypeUrgent() : say.retype()]);
    if (step.at === "which-type") return done(step, [say.whichType(step.value)]);
    if (step.at === "bottom") return done(step, [say.bottomMissing(step.top)]);
    if (step.at === "visit-check") return done(step, [say.visitCheck(niceDate(step.date, now))]);
    if (step.at === "recheck") return done(step, [say.recheck()]);
    if (step.at === "unwell") return done(step, [say.stillUnwell()]);
    if (step.at === "paused" && chat.queue.length) return ask(chat.queue);
    if (step.at === "paused" && (nextQuestion(chat.profile) || !chat.welcomed)) return idle([]);
    if (isYes(t) || isNo(t) || /^(thanks?|thank you|hi|hello|good (morning|evening|night))\b/i.test(t)) return done({ at: "ready" }, [say.thanks()]);
    return done({ at: "ready" }, [say.help(chat.profile)]);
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
  if (step.at === "retype") return result(chat, [], [{ level: "now", text: tell.noReply(chat.parent, step.was ?? "a reading"), confirmed: false }]);
  if (step.at !== "urgent") return undefined;
  const shown = describe(chat.queue[0].reading), rule = ({ "very-high-bp": "B2", "low-bp": "B3", "very-high-sugar": "S4", "low-sugar": "S1" } as const)[step.kind];
  return result(chat, step.kind === "low-sugar" ? [say.lowSugar(shown, step.again ?? false)] : [], [{ level: "now", text: tell.noReply(chat.parent, shown), rule, confirmed: false }]);
}
