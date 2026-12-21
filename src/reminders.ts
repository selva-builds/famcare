// Gentle reminders, checked once a day. A plain function, so the rules are tested without a clock or a database.
// Proposal, not checked by a doctor: a nudge after 3 days without a reading, at most every 3 days, and the day before a doctor visit.
import { indiaDate, niceDate, type Chat } from "./conversation.ts";
import { say, type Out } from "./messages.ts";
import { daysBetween } from "./rules.ts";

export const QUIET_DAYS = 3;

export function dueReminder(chat: Chat, lastReadingOn: string | undefined, now: Date): { chat: Chat; reply: Out } | undefined {
  const today = indiaDate(now), tomorrow = indiaDate(new Date(now.getTime() + 86_400_000));
  // Only when setup is finished, nothing is being asked, reminders are on, and none was sent today.
  if (chat.step.at !== "ready" || !chat.welcomed || chat.reminders === "off" || chat.remindedOn === today || chat.queue.length) return undefined;
  if (chat.visit === tomorrow && chat.visitReminded !== chat.visit)
    return { chat: { ...chat, remindedOn: today, visitReminded: chat.visit }, reply: say.remindVisit(chat.parent, niceDate(chat.visit, now)) };
  const since = lastReadingOn ?? (chat.lastAt ? indiaDate(new Date(chat.lastAt)) : today);
  const quiet = daysBetween(since, today) >= QUIET_DAYS, rested = !chat.readingRemindedOn || daysBetween(chat.readingRemindedOn, today) >= QUIET_DAYS;
  if (quiet && rested) return { chat: { ...chat, remindedOn: today, readingRemindedOn: today }, reply: say.remindReading(chat.parent, chat.child, chat.profile) };
  return undefined;
}
