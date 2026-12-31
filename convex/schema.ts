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

// What the child said about the parent's health when inviting. Checked with the parent before it counts.
export const lang = v.union(v.literal("en"), v.literal("ta"));
export const told = v.object({ bp: v.optional(v.union(v.literal("yes"), v.literal("no"))), diabetes: v.optional(v.union(v.literal("yes"), v.literal("no"))), diabetesType: v.optional(v.union(v.literal("1"), v.literal("2"))), insulin: v.optional(v.union(v.literal("yes"), v.literal("no"))), kidneyHeart: v.optional(v.union(v.literal("yes"), v.literal("no"))), age: v.optional(v.number()) });

export default defineSchema({
  // People waiting to join. Only contact details: never readings or anything about the parent's health.
  waitlist: defineTable({ name: v.string(), phone: v.string() }).index("by_phone", ["phone"]),

  // Everything below is for testing. MADE-UP READINGS ONLY until we decide where real ones are stored (Decision log, O11).
  // Two parents added together share one keyHash, so the child has one private page for both. phone: for the child's Call button only.
  families: defineTable({ parent: v.string(), child: v.string(), phone: v.optional(v.string()), codeHash: v.optional(v.string()), keyHash: v.string(), told: v.optional(told), lang: v.optional(lang) }).index("by_code", ["codeHash"]).index("by_key", ["keyHash"]),
  // state: where the chat is up to, with the health answers, visit date and any reading still waiting for "yes".
  // open: the last question that had buttons, so a tap on an older one cannot answer it.
  chats: defineTable({ family: v.id("families"), phone: v.string(), state: v.string(), open: v.optional(v.string()) }).index("by_phone", ["phone"]).index("by_family", ["family"]),
  readings: defineTable({ family: v.id("families"), reading, takenOn: v.string(), takenAt: v.optional(v.string()), savedAt: v.string(), source: v.union(v.literal("typed"), v.literal("photo")), takenJustNow: v.boolean() }).index("by_family", ["family"]),
  // What the child's page says to do, with the rule and version behind it. Nothing here is sent to a phone.
  notes: defineTable({ family: v.id("families"), level: v.union(v.literal("now"), v.literal("today"), v.literal("week"), v.literal("info")), text: v.string(), rule: v.optional(v.string()), rulesVersion: v.string(), confirmed: v.boolean(), at: v.string() }).index("by_family", ["family"]),
  // Blood test reports the parent confirmed. "outside": the value is outside the lab's own printed range, worked out by fixed code.
  reports: defineTable({ family: v.id("families"), date: v.string(), tests: v.array(v.object({ test: v.union(v.literal("hba1c"), v.literal("fasting"), v.literal("after_food"), v.literal("random")), value: v.number(), unit: v.string(), low: v.optional(v.number()), high: v.optional(v.number()), range: v.string(), outside: v.boolean() })), savedAt: v.string() }).index("by_family", ["family"]),
  seenMessages: defineTable({ messageId: v.string() }).index("by_message", ["messageId"]),
});
