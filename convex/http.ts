import { httpRouter } from "convex/server";
import { env, httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { checkDetails } from "./details";

// Nothing is allowed until SITE_ORIGIN is set, so a new copy starts closed.
const allowed = (origin: string | null) => origin !== null && (env.SITE_ORIGIN ?? "").split(",").includes(origin);
const headers = (origin: string) => ({ "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" });

const http = httpRouter();

http.route({
  path: "/waitlist", method: "OPTIONS",
  handler: httpAction(async (_ctx, request) => {
    const origin = request.headers.get("Origin");
    return allowed(origin) ? new Response(null, { status: 204, headers: headers(origin!) }) : new Response(null, { status: 403 });
  }),
});

http.route({
  path: "/waitlist", method: "POST",
  handler: httpAction(async (ctx, request) => {
    const origin = request.headers.get("Origin");
    if (!allowed(origin)) return new Response(null, { status: 403 });
    const reply = (status: number, body: object) => Response.json(body, { status, headers: headers(origin!) });
    const text = await request.text();
    let body: unknown = null;
    if (text.length <= 1000) try { body = JSON.parse(text); } catch { /* handled as missing details */ }
    const d = checkDetails(body);
    if (!d.ok) return reply(400, { field: d.field, message: d.message });
    const result = await ctx.runMutation(internal.waitlist.add, { name: d.name, phone: d.phone });
    return result === "saved" ? reply(200, { phone: d.phone }) : reply(429, {});
  }),
});

export default http;
