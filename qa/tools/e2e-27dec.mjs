// 27 Dec regression on the TEST copy (watchful-chameleon-507): form without the kidney/heart question, the chat asking it,
// BP targets from the parent's answer, old-button taps (the 110/98 case), and the BP/Sugar/Report keyboard on every reply.
// Made-up families, removed at the end. Secrets are read here and never printed. Run from ~/famcare: node qa/tools/e2e-27dec.mjs
import { execFileSync } from "node:child_process"; import { createHmac, createHash } from "node:crypto";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20 }).trim();
const secret = cx("env", "get", "WHATSAPP_APP_SECRET"), U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239", ORIGIN = "https://famcareapp.vercel.app";
const { readUpdate } = await import("/Users/selva/famcare/convex/telegramFormat.ts");
const { fingerprint } = await import("/Users/selva/famcare/convex/whatsappFormat.ts");
const { say } = await import("/Users/selva/famcare/src/messages.ts");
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

try {
  const a = await setUp("31", "Yes");
  ok("ADD-060", "form without the kidney/heart question makes an invitation", a.r.status === 200 && a.r.parents?.length === 1 && !!a.key, JSON.stringify({ ...a.r, childPageKey: "(key)", parents: a.r.parents?.map(p => p.parent) }));
  ok("ADD-061", "server leaves kidney/heart out of what the child told", a.s1.told && !("kidneyHeart" in a.s1.told) && a.s1.told.bp === "yes" && a.s1.told.diabetes === "no" && a.s1.told.age === 64, JSON.stringify(a.s1.told));
  const rb = sent(a.from).flatMap(s => s.replies).find(o => /Asha told us/.test(o.text));
  ok("CHAT-070", "parent's read-back has no kidney/heart line", rb && !/Kidney/i.test(rb.text), rb?.text);
  ok("CHAT-071", "after Hypertension, the chat asks the kidney/heart question", a.kh.step?.at === "setup" && a.kh.step?.key === "kidneyHeart" && a.khSent.some(o => o.text === KH && o.buttons?.join() === "Yes,No,Not sure"), JSON.stringify([a.kh.step, a.khSent]));
  ok("CHAT-072", "answer Yes saved; setup ends without asking age again", a.done.profile?.kidneyHeart === "yes" && a.done.step?.at === "ready" && a.done.profile?.age === 64, JSON.stringify([a.done.step, a.done.profile]));
  const b = await setUp("32", "No"), c = await setUp("33", "Not sure");
  ok("CHAT-073", "answer No saved; setup ends", b.done.profile?.kidneyHeart === "no" && b.done.step?.at === "ready", JSON.stringify(b.done.profile));
  ok("CHAT-074", "answer Not sure saved as unsure; setup ends", c.done.profile?.kidneyHeart === "unsure" && c.done.step?.at === "ready", JSON.stringify(c.done.profile));
  // Same reading for each: 135/85
  for (const f of [a, b, c]) { await text(f.from, "BP 135/85"); await wait(1000); await tap(f.from, "Yes", say.confirm("BP 135/85").text); }
  await wait(2500);
  const [va, vb, vc] = await Promise.all([page(a.key), page(b.key), page(c.key)]);
  ok("RULE-030", "kidney/heart Yes: target under 130/80, 135/85 above target", va.targets?.bp?.text === "under 130/80" && /Above target/.test(va.readings?.[0]?.result ?? ""), JSON.stringify([va.targets, va.readings?.[0]?.result]));
  ok("RULE-031", "kidney/heart No: target under 140/90, 135/85 not above", vb.targets?.bp?.text === "under 140/90" && !/Above/.test(vb.readings?.[0]?.result ?? "") && vb.readings?.length === 1, JSON.stringify([vb.targets, vb.readings?.[0]?.result]));
  ok("RULE-032", "kidney/heart Not sure: no BP target, reading saved without a judgement", !vc.targets?.bp && vc.readings?.length === 1 && !/Above|Within/i.test(vc.readings?.[0]?.result ?? ""), JSON.stringify([vc.targets, vc.readings?.[0]?.result]));
  ok("RULE-033", "BP 135/85 shown on each page exactly as confirmed", [va, vb, vc].every(v => v.readings?.[0]?.shown?.startsWith("135/85")), JSON.stringify([va, vb, vc].map(v => v.readings?.[0]?.shown)));

  // ---- Old-button taps: the reported 110/98 case, on family b ----
  const f = b.from, confirmQ = say.confirm("BP 110/98").text;
  await text(f, "BP 110/98"); await wait(1200);
  await tap(f, "Yes", confirmQ); await wait(1500);
  const afterSave = state(f), savedCount = (await page(b.key)).readings?.length;
  const tA = Date.now() - 500;
  await tap(f, "Yes", confirmQ); await wait(2000);
  let got = since(f, tA).flatMap(s => s.replies);
  ok("OLD-001", "110/98 then Yes: saved", savedCount === 2, savedCount);
  ok("OLD-002", "Yes again on the old message: exactly one reply, the old-button message", got.length === 1 && got[0].text === say.oldButton().text, JSON.stringify(got));
  ok("OLD-003", "that reply brings back the BP/Sugar/Report keyboard", got[0]?.menu === true && !got[0]?.buttons, JSON.stringify(got[0]));
  ok("OLD-004", "no 'Sorry, I did not understand' after the old tap", !got.some(o => /did not understand/.test(o.text)), JSON.stringify(got));
  const afterOld = state(f);
  ok("OLD-005", "old tap changed nothing (chat state and readings)", JSON.stringify(afterOld) === JSON.stringify(afterSave) && (await page(b.key)).readings?.length === 2, JSON.stringify([afterSave.step, afterOld.step]));
  const tB = Date.now() - 500;
  await tap(f, "Yes", confirmQ); await wait(1000); await tap(f, "Wrong number", confirmQ, 1); await wait(2000);
  got = since(f, tB).flatMap(s => s.replies);
  ok("OLD-006", "two more old taps: two old-button replies, no loop, no 'did not understand'", got.length === 2 && got.every(o => o.text === say.oldButton().text), JSON.stringify(got.map(o => o.text.slice(0, 50))));
  // An old tap while a new number waits for its Yes: the new one is not answered by it, and can still be confirmed
  await text(f, "BP 122/80"); await wait(1200);
  const tC = Date.now() - 500;
  await tap(f, "Yes", confirmQ); await wait(1500);
  got = since(f, tC).flatMap(s => s.replies);
  const pend = state(f);
  ok("OLD-007", "old tap while 122/80 waits: old-button reply, 122/80 still waiting", got.length === 1 && got[0].text === say.oldButton().text && pend.step?.at === "confirm" && (await page(b.key)).readings?.length === 2, JSON.stringify([got, pend.step]));
  await tap(f, "Yes", say.confirm("BP 122/80").text); await wait(2000);
  ok("OLD-008", "Yes on the latest message still saves 122/80", (await page(b.key)).readings?.some(r => r.shown?.startsWith("122/80")), "");
  // An old tap from setup (Hypertension) after setup
  const tD = Date.now() - 500;
  await tap(f, "Hypertension", "What word did your doctor use: hypertension, or borderline?"); await wait(1800);
  got = since(f, tD).flatMap(s => s.replies);
  ok("OLD-009", "old setup button after setup: old-button reply, profile unchanged", got.length === 1 && got[0].text === say.oldButton().text && state(f).profile?.bpKind === "hypertension", JSON.stringify(got));
  // Asking for help from an old message still counts
  const tE = Date.now() - 500;
  await tap(f, "I need help", "some older urgent message"); await wait(1800);
  got = since(f, tE).flatMap(s => s.replies);
  ok("OLD-010", "'I need help' from an old message still gets help (108), not the old-button reply", got.some(o => /108/.test(o.text)) && !got.some(o => o.text === say.oldButton().text), JSON.stringify(got.map(o => o.text.slice(0, 60))));
  await text(f, "I called 108"); await wait(1200);
  // Before agreeing: an old tap gets the old-button reply without the keyboard
  const g = await invite({ child: "Asha", parents: [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }] });
  const gf = "910034" + String(Date.now()).slice(-7);
  await text(gf, startText(g.parents[0].telegramLink)); await wait(1200);
  const tF = Date.now() - 500;
  await tap(gf, "Yes", "an older question"); await wait(1800);
  got = since(gf, tF).flatMap(s => s.replies);
  ok("OLD-011", "before agreeing: old tap gets the old-button reply, no BP/Sugar/Report keyboard, still asked to agree", got.length === 1 && got[0].text === say.oldButton().text && !got[0].menu && state(gf).step?.at === "agree-save", JSON.stringify([got, state(gf).step]));

  // ---- Keyboard on every reply after setup (previous commit) ----
  const all = [a, b, c].flatMap(x => sent(x.from)).flatMap(s => s.replies);
  allTexts.push(...all, ...sent(gf).flatMap(s => s.replies));
  const afterSetup = [a, b, c].flatMap(x => { const s = sent(x.from); const i = s.findIndex(m => m.replies.some(o => /You are all set/.test(o.text))); return i < 0 ? [] : s.slice(i).flatMap(m => m.replies); });
  const noKb = afterSetup.filter(o => !o.buttons && !o.menu);
  ok("MENU-010", "every reply after setup has its own buttons or the BP/Sugar/Report keyboard", afterSetup.length > 10 && !noKb.length, `${afterSetup.length} replies; without: ${JSON.stringify(noKb.map(o => o.text.slice(0, 60)))}`);
  const beforeSetup = sent(gf).flatMap(s => s.replies);
  ok("MENU-011", "before agreeing: no BP/Sugar/Report keyboard", beforeSetup.length && beforeSetup.every(o => !o.menu), JSON.stringify(beforeSetup.map(o => [o.text.slice(0, 40), o.menu])));
  const ready = afterSetup.find(o => /You are all set/.test(o.text));
  ok("W108-020", "real 'all set' message has no 108", ready && !/108/.test(ready.text), ready?.text);
  const bad = allTexts.filter(o => /\b(healthy|normal|safe|danger|dangerous|crisis|amma)\b/i.test(o.text));
  ok("WORD-040", "no banned words in any reply sent on the test copy", !bad.length, bad.map(o => o.text.slice(0, 80)).join(" | "));
  const ord = allTexts.filter(o => /^(Saved: |Thank you\. BP)/.test(o.text) && /108/.test(o.text));
  ok("WORD-041", "no 108 line after an ordinary reading", !ord.length, ord.map(o => o.text.slice(0, 80)).join(" | "));
  const nums = allTexts.filter(o => /BP \d+\/\d+/.test(o.text)).flatMap(o => o.text.match(/\d{2,3}\/\d{2,3}/g)).filter(x => !["135/85", "110/98", "122/80", "130/80", "140/90", "128/78"].includes(x));
  ok("WORD-042", "every BP number shown is one the parent typed (or a target/example)", !nums.length, nums.join());
} finally {
  for (const key of made) cx("run", "families:remove", JSON.stringify({ childPageKey: key }));
  const fam = cx("data", "families", "--limit", "300");
  const left = made.filter(k => fam.includes(createHash("sha256").update(k).digest("hex")));
  const gone = await Promise.all(made.map(k => page(k)));
  ok("CLEAN", `all ${made.length} made-up families removed`, !left.length && gone.every(g => g.status === 401), `${left.length} left; ${gone.map(g => g.status)}`);
  console.log(`\npassed ${results.filter(Boolean).length} / ${results.length}`);
}
