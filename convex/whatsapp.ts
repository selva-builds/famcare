import { v } from "convex/values";
import { env, internalAction, internalMutation, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { handle, newChat, onTimer, type Chat, type Result } from "../src/conversation.ts";
import { say, tell, type Out } from "../src/messages.ts";
import { mayTakeReadings, RULES_VERSION } from "../src/rules.ts";
import { DISTRESS, signsIn } from "../src/words.ts";
import { meterText, reportFrom, type PhotoRead } from "../src/photo.ts";
import { indiaDate } from "../src/conversation.ts";
import { callTelegram } from "./telegram";
import { isTelegram, toTelegram } from "./telegramFormat";
import { openAfter, readTap, toWhatsApp } from "./whatsappFormat";

const DAY = 86_400_000;
const out = v.object({ text: v.string(), buttons: v.optional(v.array(v.string())), menu: v.optional(v.boolean()) });

// One message in, from WhatsApp or Telegram ("from" starts with "tg:"): work out the reply, save what the parent confirmed, then send the replies.
export const receive = internalMutation({
  args: { id: v.string(), from: v.string(), text: v.string(), hasPhoto: v.boolean(), sentAt: v.number(), tapOf: v.optional(v.string()), codeHash: v.optional(v.string()), photoId: v.optional(v.string()), photoMime: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, m) => {
    // Meta can deliver the same message again for up to 7 days. Handle it once.
    if (await ctx.db.query("seenMessages").withIndex("by_message", q => q.eq("messageId", m.id)).first()) return null;
    await ctx.db.insert("seenMessages", { messageId: m.id });
    for (const old of await ctx.db.query("seenMessages").withIndex("by_creation_time", q => q.lt("_creationTime", Date.now() - 8 * DAY)).take(20)) await ctx.db.delete("seenMessages", old._id);

    const reply = (replies: Out[]) => ctx.scheduler.runAfter(0, internal.whatsapp.send, { to: m.from, replies });
    if (!mayTakeReadings(env.FAMCARE_MODE)) { await reply([say.notOpen()]); return null; }

    let row = await ctx.db.query("chats").withIndex("by_phone", q => q.eq("phone", m.from)).first(), text = m.text;
    if (!row) {
      const family = m.codeHash ? await ctx.db.query("families").withIndex("by_code", q => q.eq("codeHash", m.codeHash)).first() : null;
      if (!family) { await reply([say.needInvite()]); return null; } // nothing about this person is kept
      await ctx.db.patch("families", family._id, { codeHash: undefined }); // a code works once
      const id = await ctx.db.insert("chats", { family: family._id, phone: m.from, state: JSON.stringify(newChat(family.parent, family.child, family.told, family.lang)) });
      row = (await ctx.db.get("chats", id))!; text = "Hi";
    }
    const past = await ctx.db.query("readings").withIndex("by_family", q => q.eq("family", row.family)).order("desc").take(300);
    const now = new Date(m.sentAt > 0 ? Math.min(m.sentAt, Date.now()) : Date.now());
    // A photo is read by the AI in the background. Anything worrying written with it is answered at once instead.
    const chat = JSON.parse(row.state) as Chat;
    if (m.hasPhoto && m.photoId && env.ANTHROPIC_API_KEY && sharing(chat) && !signsIn(text) && !DISTRESS.test(text)) {
      await ctx.scheduler.runAfter(0, internal.photos.read, { chat: row._id, to: row.phone, photoId: m.photoId, photoMime: m.photoMime ?? "image/jpeg", caption: text, sentAt: now.getTime() });
      await reply(withMenu([say.photoReading()])); return null;
    }
    const tapped = readTap(text, m.tapOf, row.open);
    // A tap on a button from an earlier, already answered message: say so, and change nothing.
    if (m.tapOf !== undefined && !tapped) { await reply(sharing(chat) ? withMenu([say.oldButton()]) : [say.oldButton()]); return null; }
    await keep(ctx, row, handle(JSON.parse(row.state) as Chat, { text: tapped, hasPhoto: m.hasPhoto, now, past }), now);
    return null;
  },
});

// A waiting time has passed, such as 15 minutes after a low sugar.
export const timer = internalMutation({
  args: { chat: v.id("chats"), kind: v.union(v.literal("no-reply"), v.literal("recheck"), v.literal("expire")), since: v.string() },
  returns: v.null(),
  handler: async (ctx, { chat, kind, since }) => {
    const row = await ctx.db.get("chats", chat), now = new Date();
    const r = row && onTimer(JSON.parse(row.state) as Chat, { kind, since }, now);
    if (row && r) await keep(ctx, row, r, now);
    return null;
  },
});

const sharing = (chat: Chat) => !["new", "agree-save", "agree-share", "stopped"].includes(chat.step.at);

// What the AI read from a photo. Numbers go through the chat exactly like typed ones, so the parent confirms them first.
export const photoDone = internalMutation({
  args: { chat: v.id("chats"), read: v.union(v.null(), v.any()), caption: v.string(), sentAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { chat: id, read, caption, sentAt }) => {
    const row = await ctx.db.get("chats", id);
    if (!row) return null;
    const chat = JSON.parse(row.state) as Chat;
    if (!sharing(chat)) return null; // they stopped while we were reading
    const text = read ? meterText(read as PhotoRead, caption) : undefined, report = read ? reportFrom(read as PhotoRead, indiaDate(new Date())) : undefined;
    if (report) { await keep(ctx, row, handle(chat, { report, now: new Date() }), new Date()); return null; }
    // A report cannot be typed in, so ask for a clearer photo of it instead.
    if (!text) { await ctx.scheduler.runAfter(0, internal.whatsapp.send, { to: row.phone, replies: withMenu([(read as PhotoRead | null)?.kind === "lab_report" ? say.reportUnclear() : say.photoUnclear()]) }); return null; }
    const past = await ctx.db.query("readings").withIndex("by_family", q => q.eq("family", row.family)).order("desc").take(300), now = new Date(sentAt);
    const r = handle(chat, { text, fromPhoto: true, now, past });
    await keep(ctx, row, { ...r, replies: [say.photoRead(), ...r.replies] }, now);
    return null;
  },
});

async function keep(ctx: MutationCtx, row: Doc<"chats">, r: Result, now: Date) {
  const was = (JSON.parse(row.state) as Chat).step.at, { family } = row;
  if (r.erase) await erase(ctx, family);
  await ctx.db.patch("chats", row._id, { state: JSON.stringify(r.chat), open: openAfter(r.replies, was === r.chat.step.at ? row.open : undefined) });
  for (const s of r.save) await ctx.db.insert("readings", { family, ...s });
  for (const rep of r.reports ?? []) await ctx.db.insert("reports", { family, ...rep, savedAt: now.toISOString() });
  for (const n of r.notes) await ctx.db.insert("notes", { family, ...n, rulesVersion: RULES_VERSION, at: now.toISOString() });
  for (const t of r.timers) await ctx.scheduler.runAfter(t.minutes * 60_000, internal.whatsapp.timer, { chat: row._id, kind: t.kind, since: t.since });
  // After setup, every message without its own buttons also brings back BP / Sugar / Report, so they return even if the parent cleared the chat.
  if (r.replies.length) await ctx.scheduler.runAfter(0, internal.whatsapp.send, { to: row.phone, replies: sharing(r.chat) ? withMenu(r.replies) : r.replies });
}

const withMenu = (replies: Out[]) => replies.map(o => (o.buttons ? o : { ...o, menu: true }));

// Deletes readings and notes in batches. Only what exists now goes: anything saved after a new START stays.
async function erase(ctx: MutationCtx, family: Id<"families">, before = Date.now()) {
  let full = false;
  for (const table of ["readings", "notes", "reports"] as const) {
    const rows = await ctx.db.query(table).withIndex("by_family", q => q.eq("family", family).lte("_creationTime", before)).take(200);
    for (const x of rows) await ctx.db.delete(table, x._id as never);
    full ||= rows.length === 200;
  }
  if (full) await ctx.scheduler.runAfter(0, internal.whatsapp.eraseMore, { family, before });
}
export const eraseMore = internalMutation({
  args: { family: v.id("families"), before: v.number() }, returns: v.null(),
  handler: async (ctx, { family, before }) => { await erase(ctx, family, before); return null; },
});

export const send = internalAction({
  args: { to: v.string(), replies: v.array(out) },
  returns: v.null(),
  handler: async (ctx, { to, replies }) => {
    const app = isTelegram(to) ? "Telegram" : "WhatsApp";
    if (isTelegram(to) ? !env.TELEGRAM_TOKEN : !env.WHATSAPP_TOKEN || !env.WHATSAPP_NUMBER_ID) { console.error(`${app} is not set up: a token or number ID is missing`); return null; }
    let missed = false;
    for (const reply of replies) { // one at a time, so they arrive in order
      const error = await deliver(to, reply);
      if (error === undefined) continue;
      missed = true;
      console.error(`${app} did not accept a reply: ${error}${error.endsWith("code 190") ? " (the access token has expired or is wrong)" : ""}`);
    }
    if (missed) await ctx.runMutation(internal.whatsapp.undelivered, { phone: to });
    return null;
  },
});

// Tries up to 3 times when the problem may pass. Returns what went wrong, or undefined when WhatsApp accepted it.
// "Accepted" does not mean the parent has received or read it.
async function deliver(to: string, reply: Out): Promise<string | undefined> {
  let problem = "";
  for (const wait of [0, 1000, 4000]) {
    if (wait) await new Promise(r => setTimeout(r, wait));
    try {
      const res = isTelegram(to) ? await callTelegram("sendMessage", toTelegram(to, reply)) : await fetch(`https://graph.facebook.com/v26.0/${env.WHATSAPP_NUMBER_ID}/messages`, {
        method: "POST", headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(toWhatsApp(to, reply)),
      });
      if (res.ok) return undefined;
      problem = `status ${res.status}, code ${await res.json().then(e => e?.error?.code ?? e?.error_code, () => undefined)}`;
      if (res.status !== 429 && res.status < 500) return problem; // trying again would not help
    } catch { problem = "no connection"; }
  }
  return problem;
}

// Tells the child's page that a message may not have arrived, at most once an hour.
export const undelivered = internalMutation({
  args: { phone: v.string() }, returns: v.null(),
  handler: async (ctx, { phone }) => {
    const row = await ctx.db.query("chats").withIndex("by_phone", q => q.eq("phone", phone)).first();
    const chat = row && (JSON.parse(row.state) as Chat);
    if (!row || !chat || ["new", "agree-save", "agree-share", "stopped"].includes(chat.step.at)) return null;
    const text = tell.undelivered(chat.parent), recent = await ctx.db.query("notes").withIndex("by_family", q => q.eq("family", row.family).gt("_creationTime", Date.now() - 3_600_000)).take(50);
    if (!recent.some(n => n.text === text)) await ctx.db.insert("notes", { family: row.family, level: "today", text, rulesVersion: RULES_VERSION, confirmed: true, at: new Date().toISOString() }); // about a message, not a number: nothing to confirm
    return null;
  },
});
