// Pretend WhatsApp in the terminal. Run: npm run chat. Nothing is kept after you leave.
import { createInterface } from "node:readline";
import { Practice } from "./practice.ts";

const p = new Practice("Meena", "Arun", Date.now());
let shown = 0;
const show = () => {
  for (const l of p.lines.slice(shown)) if (l.from === "famcare") { console.log(`\nFamCare: ${l.text.replaceAll("\n", "\n         ")}`); if (l.buttons) console.log("         " + l.buttons.map((b, i) => `[${"abc"[i]}] ${b}`).join("   ")); }
  shown = p.lines.length;
};
console.log("Pretend WhatsApp. You are the parent. Type a, b or c to tap a button, or 'skip 15' to jump 15 minutes ahead. Press Ctrl+C to leave. Use made-up readings.");
p.say("Hi"); show();
const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: "\nYou: " });
rl.prompt();
rl.on("line", line => {
  const t = line.trim(), skip = t.match(/^skip (\d+)$/i), pick = /^[abc]$/i.test(t) ? p.buttons["abc".indexOf(t.toLowerCase())] : undefined;
  if (skip) p.wait(Number(skip[1])); else if (t) p.say(pick ?? t);
  show(); rl.prompt();
});
