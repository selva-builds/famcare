import { defineApp } from "convex/server";
import { v } from "convex/values";

// SITE_ORIGIN: the addresses allowed to use the form, split by commas, for example https://famcare.example
// FAMCARE_MODE: "test" lets readings in, with draft rules and made-up numbers only. Anything else refuses them.
// WHATSAPP_*: set only on the copy that is connected to WhatsApp. Without them, WhatsApp messages are refused.
// TELEGRAM_TOKEN: the bot's password from @BotFather. Without it, Telegram messages are refused.
// FAMILY_ACCESS_CODES: the codes we give the first families, split by commas. Without them, the "Add your parent" form is closed.
// ANTHROPIC_API_KEY: lets the AI read numbers from photos. Without it, the parent is asked to type the numbers.
const text = v.optional(v.string());
export default defineApp({ env: { SITE_ORIGIN: text, FAMCARE_MODE: text, WHATSAPP_NUMBER_ID: text, WHATSAPP_TOKEN: text, WHATSAPP_APP_SECRET: text, WHATSAPP_VERIFY_TOKEN: text, TELEGRAM_TOKEN: text, ANTHROPIC_API_KEY: text, FAMILY_ACCESS_CODES: text } });
