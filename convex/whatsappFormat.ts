// Plain functions for WhatsApp messages: no database and no network, so they can be tested on their own.
import type { Out } from "../src/messages.ts";

export type Incoming = { id: string; from: string; name: string; text: string; hasPhoto: boolean; sentAt: number; turn?: number };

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
      const turn = /^t(\d+)-\d$/.exec(tap?.id ?? "")?.[1];
      const name = list(value.contacts).find(c => c?.wa_id === m.from)?.profile?.name;
      found.push({
        id: m.id, from: m.from, name: typeof name === "string" ? name.slice(0, 60) : "",
        text: String(m.text?.body ?? tap?.title ?? m.image?.caption ?? m.document?.caption ?? "").slice(0, 1000),
        hasPhoto: m.type === "image" || m.type === "document", sentAt: Number(m.timestamp) * 1000,
        ...(turn ? { turn: Number(turn) } : {}),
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

// The turn number in each button lets us ignore a tap on an old message.
export function toWhatsApp(to: string, out: Out, turn: number) {
  const base = { messaging_product: "whatsapp", recipient_type: "individual", to };
  if (!out.buttons) return { ...base, type: "text", text: { body: out.text, preview_url: false } };
  return { ...base, type: "interactive", interactive: {
    type: "button", body: { text: out.text },
    action: { buttons: out.buttons.map((title, i) => ({ type: "reply", reply: { id: `t${turn}-${i}`, title } })) },
  } };
}
