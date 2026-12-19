import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // People waiting to join. Only contact details: never readings or anything about the parent's health.
  waitlist: defineTable({ name: v.string(), phone: v.string() }).index("by_phone", ["phone"]),
});
