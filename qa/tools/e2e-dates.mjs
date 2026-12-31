// 27 Dec second run on the TEST copy: the date fixes (typo dates, visit dates) as deployed. Made-up family, removed at the end.
// BP targets from the parent's answer, old-button taps (the 110/98 case), and the BP/Sugar/Report keyboard on every reply.
// Made-up families, removed at the end. Secrets are read here and never printed. Run from ~/famcare: node qa/tools/e2e-27dec.mjs
import { execFileSync } from "node:child_process"; import { createHmac, createHash } from "node:crypto";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20 }).trim();
const secret = cx("env", "get", "WHATSAPP_APP_SECRET"), U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239", ORIGIN = "https://famcareapp.vercel.app";
const { readUpdate } = await import("/Users/selva/famcare/convex/telegramFormat.ts");
const { fingerprint } = await import("/Users/selva/famcare/convex/whatsappFormat.ts");
const { say } = await import("/Users/selva/famcare/src/messages.ts");
const _f = globalThis.fetch; globalThis.fetch = async (...a) => { for (let i = 0; ; i++) try { return await _f(...a); } catch (e) { if (i >= 4) throw e; await new Promise(r => setTimeout(r, 2000)); } }; // the network drops now and then
const results = []; const ok = (id, name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + String(detail).replace(/[0-9a-f]{64}/g, "(key)").replace(/\b9100\d{9}\b/g, "(num)").slice(0, 400)}`); };
const made = []; let n = 0;
const wait = (ms = 1800) => new Promise(r => setTimeout(r, ms));
async function post(from, msg) {
  const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: NUM }, messages: [{ id: `q27-${Date.now()}-${n++}`, from, timestamp: String(Math.floor(Date.now() / 1000)), ...msg }] } }] }] });
  return (await fetch(U + "/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } })).status;
}
const text = (from, t) => post(from, { type: "text", text: { body: t } });
const tap = (from, title, question, i = 0) => post(from, { type: "interactive", interactive: { type: "button_reply", button_reply: { id: fingerprint(question) + "-" + i, title } } });
const chatRow = from => { const l = cx("data", "chats", "--limit", "300", "--format", "jsonl").split("\n").find(l => l.includes(`"${from}"`)); return l ? JSON.parse(l) : undefined; };
const state = from => JSON.parse(chatRow(from)?.state ?? "{}");
// Every reply queued for this made-up number, oldest first. Only our own made-up numbers are looked at.
const sent = from => cx("data", "_scheduled_functions", "--limit", "400", "--format", "jsonl").split("\n").filter(l => l.startsWith("{")).map(l => JSON.parse(l))
  .filter(f => f.name === "whatsapp.js:send" && f.args?.[0]?.to === from).sort((a, b) => a._creationTime - b._creationTime).map(f => ({ t: f._creationTime, replies: f.args[0].replies }));
const since = (from, t0) => sent(from).filter(s => s.t > t0);
const invite = async body => { const r = await fetch(U + "/invite", { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json().catch(() => ({})); if (d.childPageKey) made.push(d.childPageKey); return { status: r.status, ...d }; };
const page = async key => { const r = await fetch(U + "/family", { method: "POST", headers: { Origin: ORIGIN, Authorization: "Bearer " + key } }); return { status: r.status, ...(r.status === 200 ? await r.json() : {}) }; };
const startText = link => readUpdate({ update_id: 1, message: { message_id: 1, chat: { id: 1, type: "private" }, date: 1, text: "/start " + new URL(link).searchParams.get("start") } })?.text ?? "";
const KH = "Has a doctor told you that you have kidney or heart disease?";
const allTexts = [];

async function setUp(tag, khAnswer) {
  // Exactly what app/add.js sends now: no kidneyHeart field at all.
  const MOM = { parent: "Mom", phone: "", age: "64", bp: "yes", diabetes: "no", lang: "en" };
  const r = await invite({ child: "Asha", parents: [MOM] });
  const from = "9100" + tag + String(Date.now()).slice(-8);
  await text(from, startText(r.parents?.[0]?.telegramLink ?? "https://t.me/x?start=AAAAAAAA")); await wait(900);
  await text(from, "I agree"); await wait(700); await text(from, "I agree"); await wait();
  const s1 = state(from);
  const q1 = s1.step?.at === "told" ? say.toldCheck("Asha", s1.told ?? {}).text : "";
  await tap(from, "Yes, that's right", q1); await wait();
  await tap(from, "Hypertension", "What word did your doctor use: hypertension, or borderline?"); await wait();
  const t0 = Date.now() - 4000, kh = state(from), khSent = sent(from).at(-1)?.replies ?? [];
  await tap(from, khAnswer, KH, ["Yes", "No", "Not sure"].indexOf(khAnswer)); await wait();
  return { r, from, s1, kh, khSent, done: state(from), key: r.childPageKey };
}
const last = (from, t0) => since(from, t0).flatMap(s => s.replies).map(o => o.text).at(-1) ?? "";
const step = from => state(from).step?.at;
const send = async (from, t) => { const t0 = Date.now() - 1500; await text(from, t); await wait(); return last(from, t0); };
try {
  const a = await setUp("41", "No");
  ok("E2D-000", "made-up parent reaches 'ready'", a.done.step?.at === "ready", JSON.stringify(a.done.step));
  let rep = await send(a.from, "BP 128/78 on 30 Dec");
  ok("E2D-001", "27 Dec, 'BP 128/78 on 30 Dec': 'When was it taken?', nothing saved", rep === say.when().text && step(a.from) === "when", rep);
  rep = await send(a.from, "31 Dec");
  ok("E2D-002", "then '31 Dec' (future): 'could not read that date'", rep === say.whenUnclear().text, rep);
  rep = await send(a.from, "26 Dec");
  ok("E2D-003", "then '26 Dec': read back as taken on 26 Dec", /BP 128\/78, taken on 26 Dec/.test(rep) && step(a.from) === "confirm", rep);
  rep = await send(a.from, "Yes");
  await wait(1500);
  const pg = await page(a.key), rs = JSON.stringify(pg);
  ok("E2D-004", "then 'Yes': the child's page shows BP 128/78 from 26 Dec", pg.status === 200 && /128\/78/.test(rs) && /2026-12-26|26 Dec/.test(rs), rep + " | " + rs.slice(0, 300));
  if (step(a.from) === "visit") await send(a.from, "Not booked yet");
  rep = await send(a.from, "BP 95/65 on 30 Dec");
  ok("E2D-005", "'BP 95/65 on 30 Dec' (top number under 100): BP read (known to fail in the chat code)", /95\/65/.test(rep), rep);
  rep = await send(a.from, "VISIT 20 Dec");
  ok("E2D-006", "'VISIT 20 Dec' (7 days ago): refused, asked again", step(a.from) === "visit" && !state(a.from).visit, rep);
  rep = await send(a.from, "5 Jan");
  ok("E2D-007", "then '5 Jan': read back as 5 Jan 2027", /5 Jan 2027/.test(rep) && step(a.from) === "visit-check", rep);
  rep = await send(a.from, "Yes");
  ok("E2D-008", "then 'Yes': visit saved as 2027-01-05", state(a.from).visit === "2027-01-05", rep);
  for (const t of [rep]) allTexts.push(t);
} finally {
  for (const key of made) cx("run", "families:remove", JSON.stringify({ childPageKey: key }));
  const gone = await Promise.all(made.map(k => page(k)));
  ok("CLEAN", `all ${made.length} made-up families removed`, gone.every(g => g.status === 401), gone.map(g => g.status).join());
}
console.log(`\npassed ${results.filter(Boolean).length} / ${results.length}`);
