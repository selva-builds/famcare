import { v } from "convex/values";
import { env, internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { handle, newChat, type Chat } from "../src/conversation.ts";
import { toWhatsApp } from "./whatsappFormat";

const DAY = 86_400_000;
const out = v.object({ text: v.string(), buttons: v.optional(v.array(v.string())) });

// One message in: work out the reply, save what the parent confirmed, then send the replies.
export const receive = internalMutation({
  args: { id: v.string(), from: v.string(), name: v.string(), text: v.string(), hasPhoto: v.boolean(), sentAt: v.number(), turn: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, m) => {
    // Meta can deliver the same message again for up to 7 days. Handle it once.
    if (await ctx.db.query("seenMessages").withIndex("by_message", q => q.eq("messageId", m.id)).first()) return null;
    await ctx.db.insert("seenMessages", { messageId: m.id });
    for (const old of await ctx.db.query("seenMessages").withIndex("by_creation_time", q => q.lt("_creationTime", Date.now() - 8 * DAY)).take(20)) await ctx.db.delete("seenMessages", old._id);

    const row = await ctx.db.query("chats").withIndex("by_phone", q => q.eq("phone", m.from)).first();
    const chat: Chat = row ? JSON.parse(row.state) : newChat(m.name || "there", "Your son or daughter");
    // A tap on an older message must never answer the newest question, so ask the question again.
    const staleTap = m.turn !== undefined && m.turn !== row?.turn;
    const now = new Date(m.sentAt > 0 ? Math.min(m.sentAt, Date.now()) : Date.now());
    const r = handle(chat, { text: staleTap ? "" : m.text, hasPhoto: m.hasPhoto, now });

    const turn = (row?.turn ?? 0) + 1;
    const state = JSON.stringify(r.chat);
    if (row) await ctx.db.patch("chats", row._id, { state, turn });
    else await ctx.db.insert("chats", { phone: m.from, state, turn });
    for (const s of r.save) await ctx.db.insert("readings", { phone: m.from, ...s });
    await ctx.scheduler.runAfter(0, internal.whatsapp.send, { to: m.from, turn, replies: r.replies });
    return null;
  },
});

export const send = internalAction({
  args: { to: v.string(), turn: v.number(), replies: v.array(out) },
  returns: v.null(),
  handler: async (_ctx, { to, turn, replies }) => {
    if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_NUMBER_ID) { console.error("WhatsApp is not set up: the token or number ID is missing"); return null; }
    for (const reply of replies) { // one at a time, so they arrive in order
      const res = await fetch(`https://graph.facebook.com/v26.0/${env.WHATSAPP_NUMBER_ID}/messages`, {
        method: "POST", headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(toWhatsApp(to, reply, turn)),
      });
      if (!res.ok) {
        const code = (await res.json().catch(() => null))?.error?.code;
        console.error(`WhatsApp did not accept a reply: status ${res.status}, code ${code}${code === 190 ? " (the access token has expired or is wrong)" : ""}`);
        return null;
      }
    }
    return null;
  },
});
