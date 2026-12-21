// What the child's private page shows. One function, used by the demo and by the database, so both always agree.
import { indiaDate, type Chat, type Note, type Saved } from "./conversation.ts";
import { describe } from "./readings.ts";
import type { Report } from "./photo.ts";
import { TEST_NAMES } from "./photo.ts";
import { aboveTarget, daysBetween, mgdl, targetsFor, urgentKind, type Targets } from "./rules.ts";

type StoredNote = Note & { at: string };
const time = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso)).toLowerCase();
const NOTE_DAYS = { now: 1, today: 1, info: 1, week: 7 };

function result(s: Saved, t: Targets): string {
  const kind = urgentKind(s.reading), r = s.reading;
  if (kind) return { "very-high-bp": "Very high", "very-high-sugar": "Very high", "low-bp": "Low", "low-sugar": "Low" }[kind];
  if (r.type === "sugar" && (mgdl(r) ?? 99) < 80) return "Close to low";
  const above = aboveTarget(r, t);
  if (above === undefined) return "";
  const target = r.type === "bp" ? t.bp!.text : t.sugar![r.food as "before" | "after"].text;
  return `${above ? "Above" : "Within"} target (${target})`;
}

export function childView(chat: Chat, saved: Saved[], notes: StoredNote[], now: Date, reports: Report[] = []) {
  const at = chat.step.at, today = indiaDate(now), base = { parent: chat.parent, child: chat.child, today };
  // Nothing about the parent's health is shown before they agree to share, or after they stop.
  if (["new", "agree-save", "agree-share"].includes(at)) return { ...base, view: "consent" as const };
  if (at === "stopped") return { ...base, view: "stopped" as const };

  const t = targetsFor(chat.profile);
  const sorted = [...saved].sort((a, b) => a.takenOn.localeCompare(b.takenOn) || (a.takenAt ?? "").localeCompare(b.takenAt ?? ""));
  const readings = sorted.map(s => {
    const r = s.reading, number = r.type === "bp" ? undefined : mgdl(r);
    return { type: r.type, date: s.takenOn, time: s.takenAt ? time(s.takenAt) : "", shown: describe(r).replace(/^(BP|sugar) /, ""), result: result(s, t), how: `${s.source === "photo" ? "Photo" : s.takenAt ? "Typed" : "Sent later"}, confirmed`,
      ...(r.type === "bp" ? { top: r.top, bottom: r.bottom } : { food: r.food ?? "unknown", ...(number === undefined ? {} : { value: Math.round(number) }) }) };
  });
  const kindOf = (r: { type: string; food?: string }) => (r.type === "bp" ? "bp" : r.food);
  // Readings on the same day sit slightly apart on the graph, so none is hidden behind another.
  const points = readings.map((r, i) => ({ ...r, nudge: 0 - 13 * readings.slice(i + 1).filter(x => x.date === r.date && kindOf(x) === kindOf(r)).length }));
  const last = readings.at(-1);
  return {
    ...base, view: readings.length ? "page" as const : "first" as const, readings: points,
    stale: last !== undefined && daysBetween(last.date, today) >= 35,
    targets: { ...(t.bp ? { bp: t.bp } : {}), ...(t.sugar ?? {}) },
    // Newest first. Only what the parent confirmed. "outside" compares with the lab's own printed range, nothing else.
    reports: [...reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map(r => ({ date: r.date, tests: r.tests.map(t => ({ name: TEST_NAMES[t.test], shown: `${t.value}${t.unit === "%" ? "%" : ` ${t.unit}`}`, range: t.range, outside: t.outside })) })),
    visit: chat.visit && chat.visit >= today ? { date: chat.visit, days: daysBetween(today, chat.visit) } : null,
    notes: notes.filter(n => now.getTime() - Date.parse(n.at) < NOTE_DAYS[n.level] * 86_400_000).sort((a, b) => b.at.localeCompare(a.at)).map(n => ({ level: n.level, text: n.text, confirmed: n.confirmed, when: `${indiaDate(new Date(n.at)) === today ? "Today" : "Earlier"}, ${time(n.at)}` })),
  };
}
export type ChildView = ReturnType<typeof childView>;
