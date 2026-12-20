import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { handle, newChat } from "../src/conversation.ts";
// @ts-ignore plain script that sets globalThis.FAM
await import("../designs/shared/data.js");
const F = (globalThis as any).FAM, root = join(import.meta.dirname, "../designs"), dirs = ["quiet-confidence", "close-to-home", "clear-signals", "close-to-home-blue"];
const files = dirs.flatMap(d => readdirSync(join(root, d)).filter(f => /\.(html|js|css)$/.test(f)).map(f => [`${d}/${f}`, readFileSync(join(root, d, f), "utf8")] as const));

test("every BP number written on a page is in the sample data", () => {
  const known = new Set([...F.scenarios.ready.bp.map((r: any) => `${r.top}/${r.bottom}`), "130/80", "128/78"]);
  for (const [name, text] of files) for (const m of text.matchAll(/\b(\d{2,3}\/\d{2,3})\b(?!vw|rem|px)/g)) if (name.endsWith("html")) assert.ok(known.has(m[1]), `${name}: ${m[1]}`);
});
test("no sample reading is in the future, and all are in date order", () => {
  for (const s of Object.values<any>(F.scenarios)) for (const list of [s.bp, s.sugar]) {
    const d = list.map((r: any) => r.date); assert.deepEqual(d, [...d].sort()); assert.ok(d.every((x: string) => x <= F.today));
  }
});
test("the On target sample really is on target", () => {
  const s = F.scenarios.ontarget, t = F.targets;
  assert.ok(s.bp.every((r: any) => r.top < t.bp.top && r.bottom < t.bp.bottom));
  assert.ok(s.sugar.every((r: any) => r.food === "before" ? r.value >= t.before.low && r.value <= t.before.high : r.value < t.after.high));
});
test("the Needs attention sample meets the draft rule: above target on more than half of at least 4 days", () => {
  const b = F.scenarios.attention.bp, high = b.filter((r: any) => r.top >= 130 || r.bottom >= 80);
  assert.ok(b.length >= 4 && high.length > b.length / 2);
});
test("nothing is shown before consent, or after it is withdrawn", () => {
  for (const k of ["consent", "first", "loading", "error", "stopped"]) { const s = F.scenarios[k]; assert.deepEqual([s.bp, s.sugar, s.hba1c, s.visit], [[], [], null, null]); }
});
test("design B's sample chats match what the real chat code says", async () => {
  // @ts-ignore plain script that sets globalThis.FAM
  await import("../designs/close-to-home/data.js"); const B = (globalThis as any).FAM;
  const now = new Date("2026-12-19T08:10:00+05:30");
  const run = (key: string, agreed: boolean) => {
    let chat = newChat("Meena", "Arun"); const send = (text: string) => { const r = handle(chat, { text, now }); chat = r.chat; return r.replies; };
    const first = send("Hi"); if (agreed) { send("I agree"); send("I agree"); for (const _ of [1, 2, 3, 4]) send("Not sure"); chat.visitAsked = true; }
    const said = B.chats[key].messages, out: any[] = agreed ? [] : [...first.map(o => ({ from: "famcare", ...o }))];
    for (const m of said) if (m.from === "parent") out.push(m, ...send(m.text).map(o => ({ from: "famcare", ...o })));
    assert.deepEqual(JSON.parse(JSON.stringify(out)), said);
  };
  run("consent", false); run("typed", true); run("unclear", true);
});
test("no banned wording on any page", () => {
  const all = [...files.map(f => f[1]), readFileSync(join(root, "shared/data.js"), "utf8"), readFileSync(join(root, "shared/core.js"), "utf8")].join("\n");
  for (const w of [/\bhealthy\b/i, /\byou have (high|diabetes)/i, /\bcrisis\b/i, /clinically approved/i, /24\/7/, /peace of mind/i, /lorem/i, /\bamma should/i]) assert.doesNotMatch(all, w);
});
test("links between pages work, and no page loads anything from outside", () => {
  for (const [name, text] of files) if (name.endsWith("html")) {
    assert.doesNotMatch(text, /(src|href)="https?:/, name);
    for (const m of text.matchAll(/(?:src|href)="([^"#:]+?)(?:\?[^"]*)?"/g)) readFileSync(join(root, name.split("/")[0], m[1]));
  }
});
test("design B keeps the same sample data as the others, and none of its old wording", async () => {
  // @ts-ignore plain script that sets globalThis.FAM
  await import("../designs/close-to-home/data.js");
  const { faq: _b, chats: _c, ...b } = (globalThis as any).FAM, { faq: _a, chats: _d, ...a } = F;
  assert.notEqual((globalThis as any).FAM, F);
  assert.equal(JSON.stringify(b), JSON.stringify(a));
  for (const [name, text] of files) if (name.startsWith("close-to-home/")) assert.doesNotMatch(text.replace(/\/\/.*$/gm, ""), /early access|waitlist(?!["`])|high BP|health card|until now|\bAmma\b/i, name);
});
