// Plain functions for WhatsApp messages: no database and no network, so they can be tested on their own.
import { MENU, type Out } from "../src/messages.ts";

// photoId: where to download the photo or PDF from (Telegram file id, or WhatsApp media id). photoMime: its type.
export type Incoming = { id: string; from: string; text: string; hasPhoto: boolean; sentAt: number; tapOf?: string; photoId?: string; photoMime?: string };

// A short fingerprint of a question, carried inside its buttons, so we know which question a tap belongs to.
export function fingerprint(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36);
}
const ALWAYS = /^(Sent by mistake|I need help|I cannot call|I called 108|I called doctor|I am going)$/;
// A tap on an older question becomes an empty message, which makes the chat ask its current question again.
// Asking for help always counts, whichever message it came from.
export const readTap = (text: string, tapOf: string | undefined, open: string | undefined) => (tapOf === undefined || tapOf === open || ALWAYS.test(text) ? text : "");
export const openAfter = (replies: Out[], before: string | undefined) => { const asked = replies.filter(r => r.buttons).at(-1); return asked ? fingerprint(asked.text) : before; };

const hex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map(h => parseInt(h, 16)));

// Meta signs each request with our app secret. Anything without the right signature is refused.
export async function signedByMeta(body: string, header: string | null, secret: string | undefined): Promise<boolean> {
  const sent = header?.match(/^sha256=([0-9a-f]{64})$/i)?.[1];
  if (!sent || !secret) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, hex(sent), enc.encode(body));
}

const list = (x: any): any[] => (Array.isArray(x) ? x : []);

// Pulls out messages sent to our own number. Reactions and delivery reports are left out.
export function readMessages(body: any, numberId: string | undefined): Incoming[] {
  const found: Incoming[] = [];
  if (!numberId) return found;
  for (const entry of list(body?.entry)) for (const change of list(entry?.changes)) {
    const value = change?.value;
    if (change?.field !== "messages" || value?.metadata?.phone_number_id !== numberId) continue;
    for (const m of list(value.messages)) {
      if (typeof m?.id !== "string" || typeof m.from !== "string" || m.type === "reaction") continue;
      const tap = m.interactive?.button_reply;
      // A BP / Sugar / Report menu button counts as typed text, as it does on Telegram: it is never an "older button".
      const tapOf = tap && !String(tap.id ?? "").startsWith("menu-") ? String(tap.id ?? "").split("-")[0] : undefined;
      found.push({
        id: m.id, from: m.from,
        text: String(m.text?.body ?? tap?.title ?? m.image?.caption ?? m.document?.caption ?? "").slice(0, 1000),
        hasPhoto: m.type === "image" || m.type === "document", sentAt: Number(m.timestamp) * 1000,
        ...(m.image?.id || m.document?.id ? { photoId: String(m.image?.id ?? m.document?.id), photoMime: String(m.image?.mime_type ?? m.document?.mime_type ?? "image/jpeg") } : {}),
        ...(tapOf === undefined ? {} : { tapOf }),
      });
    }
  }
  return found;
}

// Error numbers only, for our log: never the message or the phone number.
export function failedDeliveries(body: any): number[] {
  return list(body?.entry).flatMap(e => list(e?.changes)).flatMap(c => list(c?.value?.statuses))
    .filter(s => s?.status === "failed").flatMap(s => list(s.errors)).map(e => Number(e?.code));
}

// What kind of delivery this was, for our log. Never the words, names or phone numbers inside it.
export function shapeOf(body: any, numberId: string | undefined): string {
  return list(body?.entry).flatMap(e => list(e?.changes)).map(c => {
    const v = c?.value, word = (x: unknown) => String(x ?? "none").replace(/[^a-z_]/gi, "").slice(0, 40);
    return `${word(c?.field)}: our number ${v?.metadata?.phone_number_id === numberId ? "yes" : "no"}, messages [${list(v?.messages).map(m => word(m?.type))}], receipts [${list(v?.statuses).map(s => word(s?.status))}]`;
  }).join("; ") || "empty";
}

export function toWhatsApp(to: string, out: Out) {
  const base = { messaging_product: "whatsapp", recipient_type: "individual", to };
  // WhatsApp has no lasting menu like Telegram's, so a message that says "tap BP, Sugar or Report below" brings them as buttons.
  if (!out.buttons && out.menu && out.text.length <= 1024) return { ...base, type: "interactive", interactive: {
    type: "button", body: { text: out.text },
    action: { buttons: MENU.map((title, i) => ({ type: "reply", reply: { id: `menu-${i}`, title } })) },
  } };
  if (!out.buttons) return { ...base, type: "text", text: { body: out.text, preview_url: false } };
  return { ...base, type: "interactive", interactive: {
    type: "button", body: { text: out.text },
    action: { buttons: out.buttons.map((title, i) => ({ type: "reply", reply: { id: `${fingerprint(out.text)}-${i}`, title } })) },
  } };
}
