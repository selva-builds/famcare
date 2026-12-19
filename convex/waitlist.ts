import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

const PER_MINUTE = 30; // stops a script from filling the list

// Internal: only our own form address can call this. Nothing here lets the public read the list.
export const add = internalMutation({
  args: { name: v.string(), phone: v.string() },
  returns: v.union(v.literal("saved"), v.literal("busy")),
  handler: async (ctx, { name, phone }) => {
    const already = await ctx.db.query("waitlist").withIndex("by_phone", q => q.eq("phone", phone)).first();
    if (already) return "saved"; // same answer, so nobody can use the form to find out who has joined
    const recent = await ctx.db.query("waitlist").withIndex("by_creation_time", q => q.gt("_creationTime", Date.now() - 60_000)).take(PER_MINUTE);
    if (recent.length === PER_MINUTE) return "busy";
    await ctx.db.insert("waitlist", { name, phone });
    return "saved";
  },
});
