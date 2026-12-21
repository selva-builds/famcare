import { v } from "convex/values";
import Anthropic from "@anthropic-ai/sdk";
import { env, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { PHOTO_MODEL, PHOTO_PROMPT, PHOTO_SCHEMA, type PhotoRead } from "../src/photo.ts";
import { callTelegram } from "./telegram";
import { isTelegram } from "./telegramFormat";

const MAX_BYTES = 5_000_000; // Claude accepts images up to 5 MB

// Downloads the photo, asks the AI to copy the numbers, and hands them to the chat. The photo is never stored by us.
// Nothing from the photo is written to the logs.
export const read = internalAction({
  args: { chat: v.id("chats"), to: v.string(), photoId: v.string(), photoMime: v.string(), caption: v.string(), sentAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { chat, to, photoId, photoMime, caption, sentAt }) => {
    let read: PhotoRead | null = null;
    try {
      const bytes = await download(to, photoId);
      if (bytes && bytes.byteLength <= MAX_BYTES) read = await askAI(bytes, photoMime);
      else console.error(bytes ? "Photo too large to read" : "Could not download the photo");
    } catch (e) { console.error(`Could not read the photo: ${e instanceof Error ? e.name : "error"}`); }
    await ctx.runMutation(internal.whatsapp.photoDone, { chat, read, caption, sentAt });
    return null;
  },
});

async function download(to: string, id: string): Promise<ArrayBuffer | undefined> {
  if (isTelegram(to)) {
    const info = await (await callTelegram("getFile", { file_id: id })).json();
    if (!info.ok || !info.result?.file_path) return undefined;
    const res = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_TOKEN}/${info.result.file_path}`);
    return res.ok ? res.arrayBuffer() : undefined;
  }
  const auth = { Authorization: `Bearer ${env.WHATSAPP_TOKEN}` };
  const meta = await (await fetch(`https://graph.facebook.com/v26.0/${encodeURIComponent(id)}`, { headers: auth })).json();
  if (!meta?.url) return undefined;
  const res = await fetch(meta.url, { headers: auth });
  return res.ok ? res.arrayBuffer() : undefined;
}

function base64(bytes: ArrayBuffer) {
  const all = new Uint8Array(bytes); let s = "";
  for (let i = 0; i < all.length; i += 0x8000) s += String.fromCharCode(...all.subarray(i, i + 0x8000));
  return btoa(s);
}

async function askAI(bytes: ArrayBuffer, mime: string, usage?: (u: { input: number; output: number }) => void): Promise<PhotoRead | null> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const data = base64(bytes), pdf = mime === "application/pdf";
  const type = (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime) ? mime : "image/jpeg") as "image/jpeg";
  // Haiku has no backup model: if it declines, the parent is asked to type the numbers instead.
  const res = await client.messages.create({
    // A short thinking step stays on: without it, glare away from the digits made photos "unclear" (QA, 21 Dec).
    // It adds only about ₹0.003 a photo. A normal answer is under 600 tokens; the cap stops a runaway answer.
    model: PHOTO_MODEL, max_tokens: 800,
    output_config: { effort: "low", format: { type: "json_schema", schema: PHOTO_SCHEMA as unknown as Record<string, unknown> } },
    messages: [{ role: "user", content: [
      pdf ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } } : { type: "image", source: { type: "base64", media_type: type, data } },
      { type: "text", text: PHOTO_PROMPT },
    ] }],
  });
  usage?.({ input: res.usage.input_tokens, output: res.usage.output_tokens });
  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
  const text = res.content.find(b => b.type === "text");
  return text && text.type === "text" ? (JSON.parse(text.text) as PhotoRead) : null;
}

// For our own testing with made-up pictures only. Run by us:  npx convex run photos:tryPhoto '{"data":"<base64>","mime":"image/png"}'
export const tryPhoto = internalAction({
  args: { data: v.string(), mime: v.string() }, returns: v.any(),
  handler: async (_ctx, { data, mime }) => {
    let tokens;
    try { const read = await askAI(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, mime, u => { tokens = u; }); return read ? { ...read, tokens } : { error: "no answer (refused or too long)", tokens }; }
    catch (e) { return { error: e instanceof Error ? `${e.name}: ${e.message}`.replace(/sk-ant-[\w-]+/g, "(hidden)").slice(0, 300) : "error" }; }
  },
});
