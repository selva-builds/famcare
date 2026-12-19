import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const reading = v.union(
  v.object({ type: v.literal("bp"), top: v.number(), bottom: v.number(), pulse: v.optional(v.number()) }),
  v.object({
    type: v.literal("sugar"), value: v.union(v.number(), v.literal("HI"), v.literal("LO")),
    unit: v.optional(v.union(v.literal("mg/dL"), v.literal("mmol/L"))),
    food: v.optional(v.union(v.literal("before"), v.literal("after"), v.literal("unknown"))),
  }),
);

export default defineSchema({
  // People waiting to join. Only contact details: never readings or anything about the parent's health.
  waitlist: defineTable({ name: v.string(), phone: v.string() }).index("by_phone", ["phone"]),

  // WhatsApp test. MADE-UP READINGS ONLY until we decide where real ones are stored (Decision log, O11).
  // state: where the chat is up to, including a reading still waiting for "yes".
  chats: defineTable({ phone: v.string(), state: v.string(), turn: v.number() }).index("by_phone", ["phone"]),
  readings: defineTable({ phone: v.string(), reading, takenOn: v.string(), savedAt: v.string(), source: v.literal("typed"), takenJustNow: v.boolean() }).index("by_phone", ["phone"]),
  seenMessages: defineTable({ messageId: v.string() }).index("by_message", ["messageId"]),
});
