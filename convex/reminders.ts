import { v } from "convex/values";
import { env, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Chat } from "../src/conversation.ts";
import { dueReminder } from "../src/reminders.ts";
import { mayTakeReadings } from "../src/rules.ts";
import { isTelegram } from "./telegramFormat";

// Runs once a day. Telegram only: WhatsApp lets a business write first only with templates Meta has approved.
export const run = internalMutation({
  args: {}, returns: v.number(),
  handler: async (ctx) => {
    if (!mayTakeReadings(env.FAMCARE_MODE)) return 0;
    const now = new Date(); let sent = 0;
    for (const row of await ctx.db.query("chats").take(500)) {
      if (!isTelegram(row.phone)) continue;
      // The newest day among the last few saved, because a reading sent late can be from an earlier day.
      const recent = await ctx.db.query("readings").withIndex("by_family", q => q.eq("family", row.family)).order("desc").take(20);
      const reports = await ctx.db.query("reports").withIndex("by_family", q => q.eq("family", row.family)).order("desc").take(20);
      const lastHba1c = reports.filter(r => r.tests.some(t => t.test === "hba1c")).map(r => r.date).sort().at(-1);
      const due = dueReminder(JSON.parse(row.state) as Chat, recent.map(r => r.takenOn).sort().at(-1), now, lastHba1c);
      if (!due) continue;
      await ctx.db.patch("chats", row._id, { state: JSON.stringify(due.chat) });
      await ctx.scheduler.runAfter(0, internal.whatsapp.send, { to: row.phone, replies: [due.reply] });
      sent++;
    }
    return sent;
  },
});
