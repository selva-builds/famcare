import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { childView, type ChildView } from "../src/childView.ts";
import type { Chat } from "../src/conversation.ts";
import type { Told } from "../src/profile.ts";
import { newCode, newKey, scramble } from "./secrets";
import { lang, told } from "./schema";

const BOT = "famcareagent_bot"; // the Telegram bot parents write to

// Makes an invitation. Run by us only:  npx convex run families:invite '{"parent":"Mom","child":"Asha","told":{"bp":"yes"},"lang":"ta"}'
// lang: the language the child chose for the parent, "en" or "ta". Messages are in English until Tamil is checked.
// told: what the child knows. Leave a condition out when they chose "Check with my parents".
// The message and the private key are shown once and cannot be looked up later.
export const invite = internalAction({
  args: { parent: v.string(), child: v.string(), told: v.optional(told), lang: v.optional(lang) },
  returns: v.object({ messageForParentToSend: v.string(), telegramLink: v.string(), childPageKey: v.string() }),
  handler: async (ctx, args) => newFamily(ctx, args),
});

// Used by the command above and by the "Add your parent" form. The code and key are returned once and never stored.
// key: pass the same one for a second parent, so the child keeps one private page for both.
export async function newFamily(ctx: { runMutation: ActionCtx["runMutation"] }, { parent, child, told, lang, phone, key = newKey() }: { parent: string; child: string; told?: Told; lang?: "en" | "ta"; phone?: string; key?: string }) {
  const code = newCode();
  await ctx.runMutation(internal.families.add, { parent: parent.trim().slice(0, 60), child: child.trim().slice(0, 60), codeHash: await scramble(code), keyHash: await scramble(key), ...(told && Object.keys(told).length ? { told } : {}), ...(lang ? { lang } : {}), ...(phone ? { phone } : {}) });
  return { messageForParentToSend: `Hello FamCare, my invitation code is ${code}`, telegramLink: `https://telegram.me/${BOT}?start=${code}`, childPageKey: key };
}

export const add = internalMutation({
  args: { parent: v.string(), child: v.string(), codeHash: v.string(), keyHash: v.string(), told: v.optional(told), lang: v.optional(lang), phone: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, family) => { await ctx.db.insert("families", family); return null; },
});

// Removes a family and everything about them. Run by us only:  npx convex run families:remove '{"childPageKey":"..."}'
export const remove = internalAction({
  args: { childPageKey: v.string() }, returns: v.null(),
  handler: async (ctx, { childPageKey }) => { const keyHash = await scramble(childPageKey); while (await ctx.runMutation(internal.families.removeSome, { keyHash })); return null; },
});
export const removeSome = internalMutation({
  args: { keyHash: v.string() }, returns: v.boolean(), // true when there is more to delete
  handler: async (ctx, { keyHash }) => {
    const family = await ctx.db.query("families").withIndex("by_key", q => q.eq("keyHash", keyHash)).first(); // two parents can share a key
    if (!family) return false;
    for (const table of ["chats", "readings", "notes", "reports"] as const) {
      const rows = await ctx.db.query(table).withIndex("by_family", q => q.eq("family", family._id)).take(200);
      for (const x of rows) await ctx.db.delete(table, x._id as never);
      if (rows.length === 200) return true;
    }
    await ctx.db.delete("families", family._id);
    return true; // look again: the other parent may share this key
  },
});

// The child's page. `null` means the key is wrong.
export const page = internalQuery({
  args: { keyHash: v.string(), now: v.number() },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, { keyHash, now }) => {
    // One parent: their page, as before. Two parents added together: { many: [Mom's page, Dad's page] }.
    const families = await ctx.db.query("families").withIndex("by_key", q => q.eq("keyHash", keyHash)).take(2);
    if (!families.length) return null;
    const views = [];
    for (const family of families) {
      const phone = family.phone ? { phone: family.phone } : {};
      const row = await ctx.db.query("chats").withIndex("by_family", q => q.eq("family", family._id)).first();
      if (!row) { views.push({ parent: family.parent, child: family.child, today: "", view: "consent", ...phone }); continue; }
      const readings = await ctx.db.query("readings").withIndex("by_family", q => q.eq("family", family._id)).order("desc").take(300);
      const notes = await ctx.db.query("notes").withIndex("by_family", q => q.eq("family", family._id)).order("desc").take(50);
      const reports = await ctx.db.query("reports").withIndex("by_family", q => q.eq("family", family._id)).order("desc").take(20);
      const view: ChildView = childView(JSON.parse(row.state) as Chat, readings, notes, new Date(now), reports);
      views.push({ ...view, ...phone });
    }
    return JSON.stringify(views.length === 1 ? views[0] : { many: views });
  },
});
