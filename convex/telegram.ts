import { v } from "convex/values";
import { env, internalAction } from "./_generated/server";
import { hookSecret } from "./telegramFormat";

export async function callTelegram(method: string, body: object) {
  return fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

// Connects the bot to this copy. Run by us once, and again if the token changes:  npx convex run telegram:connect
export const connect = internalAction({
  args: {}, returns: v.object({ bot: v.string(), connected: v.boolean(), problem: v.optional(v.string()) }),
  handler: async () => {
    if (!env.TELEGRAM_TOKEN) return { bot: "", connected: false, problem: "TELEGRAM_TOKEN is not set" };
    try {
      const me = await (await callTelegram("getMe", {})).json();
      if (!me.ok) return { bot: "", connected: false, problem: `Telegram refused the token: code ${me.error_code}` };
      const set = await (await callTelegram("setWebhook", { url: `${process.env.CONVEX_SITE_URL}/telegram`, secret_token: await hookSecret(env.TELEGRAM_TOKEN), allowed_updates: ["message", "callback_query"], max_connections: 5 })).json();
      return { bot: String(me.result.username), connected: set.ok === true, ...(set.ok ? {} : { problem: String(set.description) }) };
    } catch { return { bot: "", connected: false, problem: "no connection" }; } // the error could contain the token, so it is not shown
  },
});
