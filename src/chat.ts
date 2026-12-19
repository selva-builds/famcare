// Pretend WhatsApp in the terminal. Run: npm run chat
// Test readings go to data/test-readings.jsonl on this computer only.
import { createInterface } from "node:readline";
import { appendFileSync, mkdirSync } from "node:fs";
import { handle, newChat } from "./conversation.ts";
import type { Out } from "./messages.ts";

const file = new URL("../data/test-readings.jsonl", import.meta.url);
mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
let chat = newChat("Amma", "Arun");
let buttons: string[] = [];
const show = (outs: Out[]) => {
  buttons = [];
  for (const o of outs) {
    console.log(`\nFamCare: ${o.text.replaceAll("\n", "\n         ")}`);
    if (o.buttons) { buttons = o.buttons; console.log("         " + o.buttons.map((b, i) => `[${"abc"[i]}] ${b}`).join("   ")); }
  }
};
const send = (text: string) => {
  const r = handle(chat, { text, now: new Date() });
  chat = r.chat;
  for (const s of r.save) { appendFileSync(file, JSON.stringify(s) + "\n"); console.log(`\n   (saved to file: ${JSON.stringify(s.reading)})`); }
  show(r.replies);
};
console.log("Pretend WhatsApp. You are the parent. Type a, b or c to tap a button. Press Ctrl+C to leave. Use made-up readings.");
send("Hi");
const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: "\nYou: " });
rl.prompt();
rl.on("line", line => {
  const pick = /^[abc]$/i.test(line.trim()) ? buttons["abc".indexOf(line.trim().toLowerCase())] : undefined;
  if (line.trim()) send(pick ?? line);
  rl.prompt();
});
