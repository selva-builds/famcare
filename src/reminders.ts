// Gentle reminders, checked once a day. A plain function, so the rules are tested without a clock or a database.
// Proposal, not checked by a doctor: a nudge after 3 days without a reading, at most every 3 days, and the day before a doctor visit.
// HbA1c: for someone with diabetes, 3 months after their last saved HbA1c, at most once a month.
import { indiaDate, niceDate, type Chat } from "./conversation.ts";
import { say, type Out } from "./messages.ts";
import { daysBetween } from "./rules.ts";

export const QUIET_DAYS = 3, HBA1C_DAYS = 90, HBA1C_AGAIN = 30;

export function dueReminder(chat: Chat, lastReadingOn: string | undefined, now: Date, lastHba1cOn?: string): { chat: Chat; reply: Out } | undefined {
  const today = indiaDate(now), tomorrow = indiaDate(new Date(now.getTime() + 86_400_000));
  // Only when setup is finished, nothing is being asked, reminders are on, and none was sent today.
  if (chat.step.at !== "ready" || !chat.welcomed || chat.reminders === "off" || chat.remindedOn === today || chat.queue.length) return undefined;
  if (chat.visit === tomorrow && chat.visitReminded !== chat.visit)
    return { chat: { ...chat, remindedOn: today, visitReminded: chat.visit }, reply: say.remindVisit(chat.parent, niceDate(chat.visit, now)) };
  if (chat.profile.diabetes === "yes" && lastHba1cOn && daysBetween(lastHba1cOn, today) >= HBA1C_DAYS && (!chat.hba1cRemindedOn || daysBetween(chat.hba1cRemindedOn, today) >= HBA1C_AGAIN))
    return { chat: { ...chat, remindedOn: today, hba1cRemindedOn: today }, reply: say.remindHba1c(chat.parent, niceDate(lastHba1cOn, now)) };
  const since = lastReadingOn ?? (chat.lastAt ? indiaDate(new Date(chat.lastAt)) : today);
  const quiet = daysBetween(since, today) >= QUIET_DAYS, rested = !chat.readingRemindedOn || daysBetween(chat.readingRemindedOn, today) >= QUIET_DAYS;
  if (quiet && rested) return { chat: { ...chat, remindedOn: today, readingRemindedOn: today }, reply: say.remindReading(chat.parent, chat.child, chat.profile) };
  return undefined;
}
