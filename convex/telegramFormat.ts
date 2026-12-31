// Plain functions for Telegram messages: no database and no network, so they can be tested on their own.
import { MENU, type Out } from "../src/messages.ts";
import { scramble } from "./secrets.ts";
import { fingerprint, type Incoming } from "./whatsappFormat.ts";

// Telegram chats are stored next to WhatsApp ones, so their address starts with "tg:".
export const isTelegram = (address: string) => address.startsWith("tg:");

// Telegram repeats this password with every message, so we know the message came from Telegram.
// It is worked out from the bot token, so there is no second secret to look after.
export const hookSecret = (token: string) => scramble(`famcare telegram webhook ${token}`);
export const fromTelegram = async (header: string | null, token: string | undefined) => !!token && !!header && (await scramble(header)) === (await scramble(await hookSecret(token)));

// An invitation link opens the chat and sends "/start CODE". "/stop" means the same as "STOP".
const plain = (text: string) => text.replace(/^\/start(?:@\w+)?\s+([A-HJ-NP-Z2-9]{8})$/i, "my invitation code is $1").replace(/^\/([a-z]+)(?:@\w+)?$/i, "$1");

// Private chats only: groups, edited messages and anything else are left out.
export function readUpdate(body: any): (Incoming & { tapId?: string }) | undefined {
  const tap = body?.callback_query, m = tap?.message ?? body?.message;
  if (!Number.isSafeInteger(body?.update_id) || m?.chat?.type !== "private" || !Number.isSafeInteger(m.chat.id)) return undefined;
  const base = { id: `tg:${body.update_id}`, from: `tg:${m.chat.id}` };
  if (tap) {
    const data = String(tap.data ?? ""), rows = Array.isArray(m.reply_markup?.inline_keyboard) ? m.reply_markup.inline_keyboard.flat() : [];
    const title = String(rows.find((b: any) => b?.callback_data === data)?.text ?? "");
    // The date here belongs to the question, not the tap, so 0 means "now".
    return { ...base, text: title, hasPhoto: false, sentAt: 0, tapOf: data.split("-")[0], tapId: String(tap.id) };
  }
  const image = /^(image\/|application\/pdf)/.test(String(m.document?.mime_type ?? ""));
  // Telegram sends a photo in several sizes, smallest first. The largest is easiest to read.
  const file = Array.isArray(m.photo) ? { photoId: String(m.photo.at(-1)?.file_id ?? ""), photoMime: "image/jpeg" } : image ? { photoId: String(m.document.file_id ?? ""), photoMime: String(m.document.mime_type) } : {};
  return { ...base, text: plain(String(m.text ?? m.caption ?? "").slice(0, 1000)), hasPhoto: Array.isArray(m.photo) || image, sentAt: Number(m.date) * 1000 || 0, ...(file.photoId ? file : {}) };
}

export function toTelegram(address: string, out: Out) {
  const base = { chat_id: Number(address.slice(3)), text: out.text, link_preview_options: { is_disabled: true } };
  // The BP / Sugar / Report buttons stay under the typing box until replaced. Telegram allows one set per message,
  // so they ride on messages without question buttons, and stay put while those questions are asked.
  if (!out.buttons) return out.menu ? { ...base, reply_markup: { keyboard: [MENU.map(text => ({ text }))], resize_keyboard: true, is_persistent: true } } : base;
  return { ...base, reply_markup: { inline_keyboard: out.buttons.map((text, i) => [{ text, callback_data: `${fingerprint(out.text)}-${i}` }]) } };
}
