// Two parents added together, end to end on the TEST copy (watchful-chameleon-507). Made-up family, removed at the end.
// Also tries the form's server checks (Mom only, Dad only, old shape, bad phone/age, same names). Secrets are read here and never printed.
// Run from ~/famcare:  node qa/tools/e2e-two.mjs
import { execFileSync } from "node:child_process"; import { createHmac, createHash } from "node:crypto"; import { readFileSync } from "node:fs";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const ACCESS = readFileSync("/Users/selva/famcare/.env.access", "utf8").match(/FAMILY_ACCESS_CODES=([^\s,]+)/)[1];
const secret = cx("env", "get", "WHATSAPP_APP_SECRET"), U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239";
const ORIGIN = "https://famcareapp.vercel.app";
const { readUpdate } = await import("/Users/selva/famcare/convex/telegramFormat.ts"); const { codeIn } = await import("/Users/selva/famcare/convex/secrets.ts");
const results = []; const ok = (id, name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + String(detail).replace(/[0-9a-f]{64}/g, "(key)").replace(/invitation code is \w+/g, "invitation code is (hidden)").replace(/start=\w+/g, "start=(hidden)").slice(0, 300)}`); };
const made = []; // child page keys to remove at the end
let n = 0;
async function post(from, msg) {
  const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: NUM }, messages: [{ id: `t${Date.now()}-${n++}`, from, timestamp: String(Math.floor(Date.now() / 1000)), ...msg }] } }] }] });
  return (await fetch(U + "/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } })).status;
}
const text = (from, t) => post(from, { type: "text", text: { body: t } });
const chats = () => cx("data", "chats", "--limit", "100");
const state = from => { const row = chats().split("\n").find(l => l.includes(from)); return row ? JSON.parse(JSON.parse(row.slice(row.lastIndexOf("| ") + 2).trim())) : {}; };
const invite = async (body, origin = ORIGIN) => { const r = await fetch(U + "/invite", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ access: ACCESS, ...body }) }); const d = await r.json().catch(() => ({})); if (d.childPageKey) made.push(d.childPageKey); return { status: r.status, ...d }; };
const page = async key => { const r = await fetch(U + "/family", { method: "POST", headers: { Origin: ORIGIN, Authorization: "Bearer " + key } }); return { status: r.status, ...(r.status === 200 ? await r.json() : {}) }; };
const startText = link => readUpdate({ update_id: 1, message: { message_id: 1, chat: { id: 1, type: "private" }, date: 1, text: "/start " + new URL(link).searchParams.get("start") } })?.text ?? "";
const wait = (ms = 1500) => new Promise(r => setTimeout(r, ms));

try {
  // ---- Both parents ----
  const MOM = { parent: "Mom", phone: "98765 43210", age: "64", bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", kidneyHeart: "check", lang: "en" };
  const DAD = { parent: "Dad", phone: "", age: "", bp: "check", diabetes: "no", kidneyHeart: "no", lang: "en" };
  const both = await invite({ child: "Asha", parents: [MOM, DAD] });
  ok("ADD-020", "both: one request gives 2 Telegram links and 1 page key", both.status === 200 && both.parents?.length === 2 && both.parents[0].telegramLink !== both.parents[1].telegramLink && /^https:\/\/telegram\.me\/\w+\?start=[A-HJ-NP-Z2-9]{8}$/.test(both.parents[0].telegramLink) && !!both.childPageKey, JSON.stringify({ ...both, childPageKey: "(key)" }));
  ok("ADD-021", "both: names come back in order Mom, Dad", both.parents?.map(p => p.parent).join() === "Mom,Dad");
  let v = await page(both.childPageKey);
  ok("PAGE-020", "shared page lists two parents, both waiting to agree", v.many?.length === 2 && v.many.every(x => x.view === "consent") && v.many[0].parent === "Mom" && v.many[1].parent === "Dad", JSON.stringify(v));
  ok("PAGE-021", "Mom's phone kept as +91 and 10 digits; Dad has none", v.many?.[0].phone === "+919876543210" && v.many?.[1].phone === undefined, JSON.stringify(v.many?.map(x => x.phone)));
  const fam = cx("data", "families", "--limit", "100");
  ok("PRIV-020", "no invitation code or page key stored in plain form", !fam.includes(both.childPageKey) && !both.parents.some(p => fam.includes(new URL(p.telegramLink).searchParams.get("start"))));

  const fromMom = "9100001" + String(Date.now()).slice(-6), fromDad = "9100002" + String(Date.now()).slice(-6);
  const tMom = startText(both.parents[0].telegramLink), tDad = startText(both.parents[1].telegramLink);
  ok("TG-001", "Telegram /start CODE is read as the invitation code", !!codeIn(tMom) && !!codeIn(tDad) && codeIn(tMom) !== codeIn(tDad));
  await text(fromMom, tMom); await text(fromDad, tDad); await wait();
  let sm = state(fromMom), sd = state(fromDad);
  ok("CHAT-040", "each parent's code opens their own chat (asks to agree)", sm.step?.at === "agree-save" && sd.step?.at === "agree-save" && sm.parent === "Mom" && sd.parent === "Dad" && sm.child === "Asha", JSON.stringify([sm.step, sm.parent, sd.step, sd.parent]));
  for (const t of ["I agree", "I agree"]) { await text(fromMom, t); await text(fromDad, t); }
  await wait(); sm = state(fromMom); sd = state(fromDad);
  ok("CHAT-041", "after agreeing twice: Mom is asked to check what Asha said", sm.step?.at === "told" && sm.profile?.bp === undefined, JSON.stringify(sm.step));
  ok("CHAT-042", "Mom's told holds all of Asha's answers (BP yes, diabetes yes, type 2, insulin no, age 64; kidney/heart left out)", JSON.stringify(Object.entries(sm.told ?? {}).sort()) === JSON.stringify(Object.entries({ bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 }).sort()), JSON.stringify(sm.told));
  ok("CHAT-043", "Dad's told: diabetes no, kidney/heart no only", JSON.stringify(Object.entries(sd.told ?? {}).sort()) === JSON.stringify(Object.entries({ diabetes: "no", kidneyHeart: "no" }).sort()) && sd.step?.at === "told", JSON.stringify([sd.told, sd.step]));
  await text(fromMom, "Yes, that's right"); await text(fromDad, "Yes, that's right"); await wait();
  sm = state(fromMom); sd = state(fromDad);
  ok("CHAT-044", "Mom confirms: the 5 answers saved; next asks kind of hypertension", sm.profile?.bp === "yes" && sm.profile?.diabetes === "yes" && sm.profile?.diabetesType === "2" && sm.profile?.insulin === "no" && sm.profile?.age === 64 && sm.step?.key === "bpKind", JSON.stringify([sm.profile, sm.step]));
  ok("CHAT-045", "Dad confirms: next question is hypertension (left blank by Asha)", sd.profile?.diabetes === "no" && sd.profile?.kidneyHeart === "no" && sd.step?.key === "bp", JSON.stringify([sd.profile, sd.step]));
  await text(fromMom, "Hypertension"); await wait(); sm = state(fromMom);
  ok("CHAT-046", "Mom: after kind of hypertension, only kidney/heart is asked (no repeats)", sm.step?.key === "kidneyHeart", JSON.stringify(sm.step));
  await text(fromMom, "No"); await wait(); sm = state(fromMom);
  ok("CHAT-047", "Mom: questions finished, age not asked again", sm.step?.at === "ready" && sm.profile?.age === 64, JSON.stringify(sm.step));
  await text(fromDad, "No"); await wait(); sd = state(fromDad);
  ok("CHAT-048", "Dad: after BP, age is the only one left", sd.step?.key === "age", JSON.stringify(sd.step));
  await text(fromDad, "70"); await wait(); sd = state(fromDad);
  ok("CHAT-049", "Dad: questions finished", sd.step?.at === "ready" && sd.profile?.age === 70, JSON.stringify(sd.step));
  await text(fromMom, "BP 128/78"); await wait(); await text(fromMom, "Yes");
  await text(fromDad, "sugar 112 before food"); await wait(); await text(fromDad, "Yes"); await wait(2500);
  v = await page(both.childPageKey);
  const m = v.many?.[0], d = v.many?.[1];
  ok("PAGE-022", "Mom's BP 128/78 shows under Mom only", m?.parent === "Mom" && m?.readings?.length === 1 && m.readings[0].shown?.startsWith("128/78"), JSON.stringify(m?.readings));
  ok("PAGE-023", "Dad's sugar 112 shows under Dad only", d?.parent === "Dad" && d?.readings?.length === 1 && d.readings[0].type === "sugar" && String(d.readings[0].shown).startsWith("112"), JSON.stringify(d?.readings));
  ok("PAGE-024", "phone still on Mom after readings", m?.phone === "+919876543210");
  // STOP for one parent does not stop the other
  await text(fromDad, "STOP"); await wait(); v = await page(both.childPageKey);
  ok("PAGE-025", "Dad's STOP: Dad's view stopped, Mom's readings still shown", v.many?.[1].view === "stopped" && v.many?.[0].readings?.length === 1, JSON.stringify(v.many?.map(x => x.view)));

  // ---- Mom only / Dad only / old shape ----
  const momOnly = await invite({ child: "Asha", parents: [{ ...MOM, phone: "+91 98765-43210" }] });
  v = await page(momOnly.childPageKey);
  ok("ADD-022", "Mom only: one link; page is a single parent (no switch)", momOnly.status === 200 && momOnly.parents?.length === 1 && !v.many && v.parent === "Mom" && v.phone === "+919876543210", JSON.stringify({ s: momOnly.status, v }));
  const dadOnly = await invite({ child: "Asha", parents: [DAD] });
  v = await page(dadOnly.childPageKey);
  ok("ADD-023", "Dad only: one link, page for Dad, no phone", dadOnly.status === 200 && dadOnly.parents?.length === 1 && v.parent === "Dad" && !v.phone, JSON.stringify({ s: dadOnly.status, v }));
  const old = await invite({ child: "Asha", parent: "Mom", bp: "yes", diabetes: "check", lang: "en" });
  v = await page(old.childPageKey);
  ok("ADD-024", "old one-parent shape still accepted (parent, telegramLink at top)", old.status === 200 && old.parent === "Mom" && !!old.telegramLink && v.parent === "Mom", JSON.stringify({ ...old, childPageKey: "(key)" }));

  // ---- Refusals (should save nothing) ----
  let before = cx("data", "families", "--limit", "200").split("\n").length;
  const cases = [
    ["ADD-030", "phone 9 digits", { parents: [{ ...MOM, phone: "987654321" }] }, 400, "phone", 0],
    ["ADD-031", "phone starting 5", { parents: [{ ...MOM, phone: "5876543210" }] }, 400, "phone", 0],
    ["ADD-032", "phone with letters", { parents: [{ ...MOM, phone: "98765abcde" }] }, 400, "phone", 0],
    ["ADD-033", "UK number", { parents: [{ ...MOM, phone: "+44 7700 900123" }] }, 400, "phone", 0],
    ["ADD-034", "age 12", { parents: [{ ...MOM, age: "12" }] }, 400, "age", 0],
    ["ADD-035", "age 64.5", { parents: [{ ...MOM, age: "64.5" }] }, 400, "age", 0],
    ["ADD-036", "age 'sixty'", { parents: [{ ...MOM, age: "sixty" }] }, 400, "age", 0],
    ["ADD-037", "age 200", { parents: [{ ...MOM, age: "200" }] }, 400, "age", 0],
    ["ADD-038", "both named Mom", { parents: [MOM, { ...DAD, parent: "mom " }] }, 400, "parent", 1],
    ["ADD-039", "Dad's bad phone points to Dad", { parents: [MOM, { ...DAD, phone: "12345" }] }, 400, "phone", 1],
    ["ADD-040", "three parents", { parents: [MOM, DAD, { ...DAD, parent: "Appa" }] }, 400, "parents", undefined],
    ["ADD-041", "empty parents list", { parents: [] }, 400, "parents", undefined],
    ["ADD-042", "Dad missing diabetes answer", { parents: [MOM, { ...DAD, diabetes: undefined }] }, 400, "diabetes", 1],
    ["ADD-044", "diabetes yes, type '3'", { parents: [{ ...MOM, diabetesType: "3" }] }, 400, "diabetesType", 0],
  ];
  for (const [id, name, body, st, field, index] of cases) {
    const r = await invite({ child: "Asha", ...body });
    ok(id, `refused: ${name}`, r.status === st && r.field === field && r.index === index && !r.childPageKey, JSON.stringify(r));
  }
  // Since 22 Dec (decision P22) the form is open: an old "access" field is ignored, not refused.
  const oldAccess = await invite({ child: "Asha", access: "WRONGCODE1", parents: [MOM] });
  ok("ADD-043", "old access field ignored (form open since 22 Dec)", oldAccess.status === 200 && !!oldAccess.childPageKey, oldAccess.status);
  ok("ADD-045", "refusals saved nothing", cx("data", "families", "--limit", "200").split("\n").length === before + 1);
  const other = await fetch(U + "/invite", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ access: ACCESS, child: "Asha", parents: [MOM] }) });
  ok("ADD-046", "other websites refused", other.status === 403);
  const local = await invite({ child: "Asha", parents: [DAD] }, "http://localhost:4322");
  ok("ADD-047", "local website (localhost:4322) accepted by the test copy", local.status === 200, local.status);
  // Diabetes "no" with a stray type is ignored
  const stray = await invite({ child: "Asha", parents: [{ ...DAD, diabetesType: "1", insulin: "yes" }] });
  ok("ADD-048", "type/insulin ignored when diabetes is No", stray.status === 200, JSON.stringify(stray.field));
} finally {
  // ---- Clean up: every family made here ----
  for (const key of made) cx("run", "families:remove", JSON.stringify({ childPageKey: key }));
  const fam = cx("data", "families", "--limit", "200");
  const left = made.filter(k => fam.includes(createHash("sha256").update(k).digest("hex")));
  const gone = await Promise.all(made.map(k => page(k)));
  ok("CLEAN", `all ${made.length} test families removed (both parents of the shared key too)`, gone.every(g => g.status === 401), `${left.length} hashes left; statuses ${gone.map(g => g.status)}`);
  console.log(`\npassed ${results.filter(Boolean).length} / ${results.length}`);
}
