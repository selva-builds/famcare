import { defineApp } from "convex/server";
import { v } from "convex/values";

// SITE_ORIGIN: the addresses allowed to use the form, split by commas, for example https://famcare.example
export default defineApp({ env: { SITE_ORIGIN: v.optional(v.string()) } });
