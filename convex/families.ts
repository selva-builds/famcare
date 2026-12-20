import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { childView, type ChildView } from "../src/childView.ts";
import type { Chat } from "../src/conversation.ts";
import { newCode, newKey, scramble } from "./secrets";

// Makes an invitation. Run by us only:  npx convex run families:invite '{"parent":"Mom","child":"Asha"}'
// The message and the private key are shown once and cannot be looked up later.
export const invite = internalAction({
  args: { parent: v.string(), child: v.string() },
  returns: v.object({ messageForParentToSend: v.string(), childPageKey: v.string() }),
  handler: async (ctx, { parent, child }) => {
    const code = newCode(), key = newKey();
    await ctx.runMutation(internal.families.add, { parent: parent.trim().slice(0, 60), child: child.trim().slice(0, 60), codeHash: await scramble(code), keyHash: await scramble(key) });
    return { messageForParentToSend: `Hello FamCare, my invitation code is ${code}`, childPageKey: key };
  },
});

export const add = internalMutation({
  args: { parent: v.string(), child: v.string(), codeHash: v.string(), keyHash: v.string() },
  returns: v.null(),
  handler: async (ctx, family) => { await ctx.db.insert("families", family); return null; },
});

// The child's page. `null` means the key is wrong.
export const page = internalQuery({
  args: { keyHash: v.string(), now: v.number() },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, { keyHash, now }) => {
    const family = await ctx.db.query("families").withIndex("by_key", q => q.eq("keyHash", keyHash)).unique();
    if (!family) return null;
    const row = await ctx.db.query("chats").withIndex("by_family", q => q.eq("family", family._id)).first();
    if (!row) return JSON.stringify({ parent: family.parent, child: family.child, today: "", view: "consent" });
    const readings = await ctx.db.query("readings").withIndex("by_family", q => q.eq("family", family._id)).order("desc").take(300);
    const notes = await ctx.db.query("notes").withIndex("by_family", q => q.eq("family", family._id)).order("desc").take(50);
    const view: ChildView = childView(JSON.parse(row.state) as Chat, readings, notes, new Date(now));
    return JSON.stringify(view);
  },
});
