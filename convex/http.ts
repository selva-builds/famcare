import { httpRouter } from "convex/server";
import { env, httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { checkDetails } from "./details";
import { checkInvite } from "./inviteForm";
import { newFamily } from "./families";
import { codeIn, newKey, scramble } from "./secrets";
import { callTelegram } from "./telegram";
import { fromTelegram, readUpdate } from "./telegramFormat";
import { failedDeliveries, shapeOf, readMessages, signedByMeta } from "./whatsappFormat";

// Nothing is allowed until SITE_ORIGIN is set, so a new copy starts closed.
const allowed = (origin: string | null) => origin !== null && (env.SITE_ORIGIN ?? "").split(",").includes(origin);
const headers = (origin: string) => ({ "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type, Authorization", Vary: "Origin" });

const http = httpRouter();

for (const path of ["/waitlist", "/family", "/invite"]) http.route({
  path, method: "OPTIONS",
  handler: httpAction(async (_ctx, request) => {
    const origin = request.headers.get("Origin");
    return allowed(origin) ? new Response(null, { status: 204, headers: headers(origin!) }) : new Response(null, { status: 403 });
  }),
});

// The child's private page. The key travels in a header, never in the web address.
http.route({
  path: "/family", method: "POST",
  handler: httpAction(async (ctx, request) => {
    const origin = request.headers.get("Origin");
    if (!allowed(origin)) return new Response(null, { status: 403 });
    const key = request.headers.get("Authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    const page = key ? await ctx.runQuery(internal.families.page, { keyHash: await scramble(key), now: Date.now() }) : null;
    return new Response(page ?? "{}", { status: page ? 200 : 401, headers: { ...headers(origin!), "Content-Type": "application/json", "Cache-Control": "no-store" } });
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

// The "Add your parent" form. Open to everyone since 22 Dec.
http.route({
  path: "/invite", method: "POST",
  handler: httpAction(async (ctx, request) => {
    const origin = request.headers.get("Origin");
    if (!allowed(origin)) return new Response(null, { status: 403 });
    const reply = (status: number, body: object) => Response.json(body, { status, headers: { ...headers(origin!), "Cache-Control": "no-store" } });
    const text = await request.text();
    let body: unknown = null;
    if (text.length <= 4000) try { body = JSON.parse(text); } catch { /* handled as missing details */ } // two parents need more room than one
    const d = checkInvite(body);
    if (!d.ok) return reply(400, { field: d.field, ...(d.index === undefined ? {} : { index: d.index }), message: d.message });
    // One private page for the child, one Telegram link per parent.
    const key = newKey(), parents = [];
    for (const p of d.form.parents) {
      const made = await newFamily(ctx, { ...p, child: d.form.child, key });
      parents.push({ parent: p.parent, telegramLink: made.telegramLink, message: made.messageForParentToSend });
    }
    return reply(200, { ...parents[0], parents, childPageKey: key });
  }),
});

// Meta calls this once, when the address is added, to check that it is ours.
http.route({
  path: "/whatsapp", method: "GET",
  handler: httpAction(async (_ctx, request) => {
    const q = new URL(request.url).searchParams;
    const ok = !!env.WHATSAPP_VERIFY_TOKEN && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === env.WHATSAPP_VERIFY_TOKEN;
    return ok ? new Response(q.get("hub.challenge")) : new Response(null, { status: 403 });
  }),
});

http.route({
  path: "/whatsapp", method: "POST",
  handler: httpAction(async (ctx, request) => {
    const text = await request.text();
    if (!(await signedByMeta(text, request.headers.get("X-Hub-Signature-256"), env.WHATSAPP_APP_SECRET))) { console.warn("WhatsApp delivery refused: the signature does not match"); return new Response(null, { status: 403 }); }
    let body: unknown = null;
    try { body = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
    console.log(`WhatsApp delivery: ${shapeOf(body, env.WHATSAPP_NUMBER_ID)}`);
    for (const code of failedDeliveries(body)) console.error(`WhatsApp could not deliver a reply: code ${code}`);
    for (const message of readMessages(body, env.WHATSAPP_NUMBER_ID)) {
      const code = codeIn(message.text);
      await ctx.runMutation(internal.whatsapp.receive, { ...message, ...(code ? { codeHash: await scramble(code) } : {}) });
    }
    return new Response(null, { status: 200 });
  }),
});

http.route({
  path: "/telegram", method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!(await fromTelegram(request.headers.get("X-Telegram-Bot-Api-Secret-Token"), env.TELEGRAM_TOKEN))) return new Response(null, { status: 403 });
    let body: unknown = null;
    try { body = JSON.parse(await request.text()); } catch { return new Response(null, { status: 400 }); }
    const update = readUpdate(body);
    if (!update) return new Response(null, { status: 200 });
    const { tapId, ...message } = update, code = codeIn(message.text);
    await ctx.runMutation(internal.whatsapp.receive, { ...message, ...(code ? { codeHash: await scramble(code) } : {}) });
    if (tapId) try { await callTelegram("answerCallbackQuery", { callback_query_id: tapId }); } catch { /* only stops the button's loading sign */ }
    return new Response(null, { status: 200 });
  }),
});

export default http;
