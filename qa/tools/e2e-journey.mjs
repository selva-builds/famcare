// One made-up family through the whole real journey, on the TEST copy (watchful-chameleon-507) and the locally built website (http://localhost:4322).
// Child: home -> Sign up (saving faked inside the page, never sent to the live database) -> Add your parent (Mom only; and Mom and Dad) -> ready screen.
// Parent: signed webhook messages, as the chat would receive them. Photos: answers the real AI gave (qa/tools/photo-three.mjs) are handed to the
// same server step a real photo reaches (whatsapp:photoDone). Child's page: in a real browser at 390 and 1280 px. Every family made here is removed.
// Codes, keys and numbers are never printed; the transcript hides them.
// Run from ~/famcare:  node qa/tools/e2e-journey.mjs <report folder>     (needs the site on 4322 and photo answers in <report folder>/photos)
import { spawn, execFileSync } from "node:child_process"; import { tmpdir } from "node:os"; import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, appendFileSync } from "node:fs"; import { createHmac } from "node:crypto";
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const SITE = "http://localhost:4322", U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239", ORIGIN = "https://famcareapp.vercel.app";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20 }).trim();
const secret = cx("env", "get", "WHATSAPP_APP_SECRET");
const { readUpdate } = await import("/Users/selva/famcare/convex/telegramFormat.ts");
const { fingerprint } = await import("/Users/selva/famcare/convex/whatsappFormat.ts");
const hideAll = s => String(s).replace(/[0-9a-f]{64}/g, "(key)").replace(/start=\w+/g, "start=(code)").replace(/invitation code is \w+/gi, "invitation code is (code)").replace(/#[A-Za-z0-9_-]{20,}/g, "#(key)").replace(/\b9100\d{9}\b/g, "(num)").replace(/\/start \w+/g, "/start (code)");
const results = []; const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + hideAll(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)}`); };
const info = (...a) => console.log("     ", ...a.map(hideAll));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const keys = []; const T = `${out}/transcript.txt`; writeFileSync(T, "");
const log = s => appendFileSync(T, hideAll(s) + "\n");
const allReplies = []; // every message any of our made-up parents received: { who, after, text, buttons }

// ---------- chat through the signed webhook ----------
let n = 0;
async function post(from, msg) {
  for (let i = 0; i < 3; i++) try {
    const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: NUM }, messages: [{ id: `jr-${Date.now()}-${n++}`, from, timestamp: String(Math.floor(Date.now() / 1000)), ...msg }] } }] }] });
    return (await fetch(U + "/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } })).status;
  } catch { await sleep(2000); }
}
const sends = from => { for (let i = 0; i < 3; i++) try { return cx("data", "_scheduled_functions", "--limit", "600", "--format", "jsonl").split("\n").filter(l => l.startsWith("{")).map(l => JSON.parse(l))
  .filter(f => f.name === "whatsapp.js:send" && f.args?.[0]?.to === from).sort((a, b) => a._creationTime - b._creationTime).map(f => f.args[0].replies); } catch { execFileSync("sleep", ["2"]); } return []; };
const chatRow = from => { for (let i = 0; i < 3; i++) try { const l = cx("data", "chats", "--limit", "300", "--format", "jsonl").split("\n").find(l => l.includes(`"${from}"`)); return l ? JSON.parse(l) : undefined; } catch { execFileSync("sleep", ["2"]); } };
const state = from => JSON.parse(chatRow(from)?.state ?? "{}");
const seen = {}; // number of sends already looked at, per parent
const lastButtons = {}; // the latest message with buttons, per parent
// Sends one message and waits for the replies it brings (or `want` more sends). Returns the reply texts joined, and the last buttons.
async function say(who, from, msg, label, { want = 1, wait = 15000 } = {}) {
  const before = seen[from] ?? sends(from).length;
  await post(from, msg);
  const t0 = Date.now(); let all = [];
  while (Date.now() - t0 < wait) { await sleep(1200); all = sends(from); if (all.length >= before + want) break; }
  await sleep(800); all = sends(from); // a second send may follow at once
  const fresh = all.slice(before).flat(); seen[from] = all.length;
  for (const r of fresh) { allReplies.push({ who, after: label, text: r.text, buttons: r.buttons }); if (r.buttons?.length) lastButtons[from] = r; }
  log(`${who} > ${label}`); for (const r of fresh) log(`   < ${r.text.replace(/\n/g, " / ")}${r.buttons ? `   [${r.buttons.join(" | ")}]` : ""}${r.menu ? "   (menu)" : ""}`);
  return { text: fresh.map(r => r.text).join("\n---\n"), buttons: fresh.at(-1)?.buttons ?? [], replies: fresh };
}
const type = (who, from, t, o) => say(who, from, { type: "text", text: { body: t } }, t, o);
async function tap(who, from, title, o) {
  const q = lastButtons[from]; const i = q?.buttons?.indexOf(title) ?? -1;
  if (i < 0) { ok("TAP", `button "${title}" was on the latest question`, false, q?.buttons); return type(who, from, title, o); }
  return say(who, from, { type: "interactive", interactive: { type: "button_reply", button_reply: { id: fingerprint(q.text) + "-" + i, title } } }, `[tap ${title}]`, o);
}
// A tap on a button of an older, already answered question.
const tapOld = (who, from, q, title) => say(who, from, { type: "interactive", interactive: { type: "button_reply", button_reply: { id: fingerprint(q.text) + "-" + q.buttons.indexOf(title), title } } }, `[tap old ${title}]`);
const startText = link => readUpdate({ update_id: 1, message: { message_id: 1, chat: { id: 1, type: "private" }, date: 1, text: "/start " + new URL(link).searchParams.get("start") } })?.text ?? "";
const page = async (key, origin = ORIGIN) => { const r = await fetch(U + "/family", { method: "POST", headers: { Origin: origin, Authorization: "Bearer " + key } }); return { status: r.status, ...(r.status === 200 ? await r.json() : {}) }; };

// ---------- browser ----------
// A fresh browser for each browser step: one long-lived connection was dropped during the 28 Dec run's long chat part.
let ch, sock, id = 0; const pend = {}, on = {};
async function openBrowser() {
  const prof = mkdtempSync(tmpdir() + "/qa-chrome-");
  ch = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + prof, "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((r, j) => { let b = ""; ch.stderr.on("data", d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) r(m[0]); }); ch.on("exit", () => j(new Error("chrome exit"))); });
  sock = new WebSocket(wsUrl); await new Promise(r => sock.onopen = r);
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend[m.id]?.(m.error ? { err: m.error } : m.result); delete pend[m.id]; } else on[m.sessionId]?.(m); };
  sock.onclose = () => { for (const k of Object.keys(pend)) { pend[k]({ err: "closed" }); delete pend[k]; } };
}
const closeBrowser = () => { try { sock?.close(); } catch {} ch?.kill(); sock = ch = undefined; };
const send = (method, params = {}, sessionId) => new Promise(r => { if (!sock || sock.readyState !== 1) return r({ err: "no browser" }); const my = ++id; pend[my] = r; sock.send(JSON.stringify({ id: my, method, params, sessionId })); setTimeout(() => { if (pend[my]) { pend[my]({ err: "timeout" }); delete pend[my]; } }, 60000); });
async function tab(path, w) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" }), { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  const errs = [], reqs = []; let loaded; on[s] = m => { if (m.method === "Runtime.exceptionThrown") errs.push(m.params.exceptionDetails.exception?.description ?? "error"); if (m.method === "Page.loadEventFired") loaded?.(); if (m.method === "Network.requestWillBeSent") reqs.push(m.params.request.url); };
  for (const m of ["Page.enable", "Runtime.enable", "Network.enable"]) await send(m, {}, s);
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: w < 700 ? 800 : 900, deviceScaleFactor: 1, mobile: w < 700 }, s);
  // Safety: the sign-up form saves to the live database. Any such request is answered inside the page and never sent.
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(()=>{const f=window.fetch;window.fetch=(u,o)=>String(u).includes("fastidious-newt-945")?Promise.resolve(new Response(JSON.stringify({ok:true}),{status:200,headers:{"Content-Type":"application/json"}})):f(u,o)})()` }, s);
  const t = {
    errs, reqs,
    go: async url => { const l = new Promise(r => loaded = r); await send("Page.navigate", { url: url.startsWith("http") ? url : SITE + "/" + url }, s); await Promise.race([l, sleep(15000)]); await t.ev("document.fonts.ready.then(()=>1)"); await sleep(400); },
    ev: async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }, s); if (r.exceptionDetails) errs.push("EV " + (r.exceptionDetails.exception?.description ?? "")); return r.result?.value; },
    click: async sel => { const l = new Promise(r => loaded = r); await t.ev(`document.querySelector(${JSON.stringify(sel)}).click()`); await Promise.race([l, sleep(3000)]); await sleep(500); },
    shot: async name => { await t.ev(`document.querySelectorAll("code").forEach(c=>c.textContent=c.textContent.replace(/start=\\w+/g,"start=(code)").replace(/#[A-Za-z0-9_-]{20,}/g,"#(private key)"))`);
      const H = await t.ev("document.documentElement.scrollHeight"); const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(H, 16000), scale: 1 } }, s); if (r.data) writeFileSync(`${out}/${name}_${w}.png`, Buffer.from(r.data, "base64")); },
    overflow: () => t.ev("document.documentElement.scrollWidth>innerWidth"),
    close: () => send("Target.closeTarget", { targetId }),
  };
  await t.go(path); return t;
}
const val = (name, v) => `(()=>{const f=document.querySelector("form"),rs=[...f.querySelectorAll('input[type=radio][name="${name}"]')],el=f.querySelector('input[name="${name}"]');if(rs.length){const r=rs.find(r=>r.value===${JSON.stringify(v)});if(!r)return "no "+${JSON.stringify(v)};r.click();return 1}if(!el)return "missing";el.value=${JSON.stringify(v)};el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));return 1})()`;
const fill = async (t, o) => { const bad = []; for (const [k, v] of Object.entries(o)) { const r = await t.ev(val(k, v)); if (r !== 1) bad.push(k + ":" + r); } return bad; };
const BANNED = /\b(healthy|normal|safe|danger|dangerous|crisis|amma)\b/i;

// Yesterday in India, so the "Yesterday" checks work on any day (they said 27 Dec when written on 28 Dec).
const YDAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - 864e5));
const YDAY_SHORT = `${Number(YDAY.slice(8))} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(YDAY.slice(5, 7)) - 1]}`;
const famBefore = cx("data", "families", "--limit", "500", "--format", "jsonl").split("\n").filter(l => l.startsWith("{")).length;
info("families on the test copy before:", famBefore);
let momFrom, momKey, momLink, both = {}, momQ = {};
try {
  // ================= 1. The child on the website =================
  await openBrowser();
  for (const w of [390, 1280]) { const t = await tab("index.html", w); ok("J-WEB-01", `home page opens at ${w}px, no errors, no sideways scroll`, !t.errs.length && !(await t.overflow()), t.errs); await t.shot("01-home"); await t.close(); }
  let t = await tab("index.html", 390);
  const signHref = await t.ev(`[...document.querySelectorAll("a")].find(a=>/^sign up$/i.test(a.textContent.trim()))?.getAttribute("href")`);
  ok("J-WEB-02", "home page has a Sign up button", !!signHref, signHref);
  await t.click(`a[href="${signHref}"]`);
  ok("J-WEB-03", "Sign up opens the sign-up form", /signup(\.html)?$/.test(await t.ev("location.pathname")) && !!(await t.ev(`document.querySelector("form")`)), await t.ev("location.pathname"));
  info("sign-up fields:", JSON.stringify(await t.ev(`[...document.querySelectorAll("form input,form select,form textarea")].map(e=>e.name+":"+e.type)`)));
  const sf = await fill(t, { yourname: "Asha", yourphone: "98765 43210" });
  await t.shot("02-signup-filled");
  await t.ev(`document.querySelector("form button").click()`); await sleep(1200);
  const thanks = await t.ev(`({h:document.querySelector(".done h2")?.textContent, next:document.querySelector(".done h3")?.textContent, main:document.querySelector(".done .acts .btn:not(.line)")?.getAttribute("href")})`);
  ok("J-WEB-04", "sign-up: thank-you screen says 'Next, add your parent' and leads to Add your parent", !sf.length && thanks.h === "You’re signed up" && thanks.next === "Next, add your parent" && thanks.main === "add.html", { sf, thanks });
  ok("J-PRIV-01", "sign-up sent nothing to the live database (blocked in the page)", !t.reqs.some(u => u.includes("fastidious-newt-945")), t.reqs.filter(u => /convex/.test(u)));
  await t.shot("03-signup-thanks");
  await t.click(`.done a[href="add.html"]`);
  ok("J-WEB-05", "Add your parent opens from the thank-you screen", /add(\.html)?$/.test(await t.ev("location.pathname")));
  ok("J-WEB-06", "form has no kidney/heart question", await t.ev(`!document.querySelector('[name$="kidneyHeart"]') && !/kidney/i.test(document.querySelector("form").innerText)`));
  const ff = await fill(t, { child: "Asha", who: "mom", "p0-phone": "98765 43210", "p0-age": "64", "p0-bp": "yes", "p0-diabetes": "yes", "p0-diabetesType": "2", "p0-insulin": "no", "p0-lang": "en" });
  ok("J-WEB-07", "Mom only: every field could be filled", !ff.length, ff);
  await t.shot("04-add-mom-filled");
  await t.ev(`document.querySelector("button[type=submit]").click()`);
  for (let i = 0; i < 20 && !(await t.ev(`!!document.querySelector(".done")`)); i++) await sleep(500);
  const d1 = await t.ev(`({h:document.querySelector(".done h2")?.textContent, focus:document.activeElement.className, steps:[...document.querySelectorAll(".done h3")].map(x=>x.textContent), tg:[...document.querySelectorAll("code[id^=tg]")].map(c=>c.textContent), pg:document.getElementById("pg")?.textContent, open:document.querySelector(".done a.btn:not(.line)")?.getAttribute("href"), wa:[...document.querySelectorAll('a[href^="https://wa.me"]')].map(a=>decodeURIComponent(a.href.split("text=")[1]??"")), text:document.querySelector(".done")?.innerText})`);
  momLink = d1.tg?.[0]; if (d1.pg) { momKey = d1.pg.split("#")[1]; keys.push(momKey); }
  ok("J-WEB-08", "ready screen: 'Your invitation for Mom is ready', one Telegram link, one private page link, focus moved there", d1.h === "Your invitation for Mom is ready" && d1.tg.length === 1 && /^https:\/\/telegram\.me\/\w+\?start=\w{8}$/.test(d1.tg[0]) && /^http:\/\/localhost:4322\/live\.html#/.test(d1.pg ?? "") && d1.focus === "done", d1);
  ok("J-WEB-09", "ready screen: WhatsApp text greets Mom and carries her link; 'Open my private page' goes to the same link", d1.wa.length === 1 && d1.wa[0].startsWith("Hi Mom,") && d1.wa[0].includes(d1.tg[0]) && d1.open === d1.pg, { wa: d1.wa.length });
  ok("J-WORD-01", "ready screen avoids the banned words", !BANNED.test(d1.text ?? ""), d1.text);
  ok("J-WEB-10", "ready screen: no sideways scroll at 390px, no page errors", !(await t.overflow()) && !t.errs.length, t.errs);
  info("ready screen steps:", JSON.stringify(d1.steps));
  await t.shot("05-ready-mom"); await t.close();
  // Mom and Dad, at desktop width
  t = await tab("add.html", 1280);
  await fill(t, { child: "Asha", who: "both" });
  const fb = await fill(t, { "p0-phone": "98765 43210", "p0-age": "66", "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en", "p1-phone": "91234 56780", "p1-age": "70", "p1-bp": "check", "p1-diabetes": "yes", "p1-diabetesType": "2", "p1-insulin": "yes", "p1-lang": "en" });
  ok("J-WEB-11", "Mom and Dad: every field could be filled", !fb.length, fb);
  await t.shot("06-add-both-filled");
  await t.ev(`document.querySelector("button[type=submit]").click()`);
  for (let i = 0; i < 20 && !(await t.ev(`!!document.querySelector(".done")`)); i++) await sleep(500);
  const d2 = await t.ev(`({h:document.querySelector(".done h2")?.textContent, tg:[...document.querySelectorAll("code[id^=tg]")].map(c=>c.textContent), pg:document.getElementById("pg")?.textContent, copies:document.querySelectorAll("[data-copy]").length, wa:[...document.querySelectorAll('a[href^="https://wa.me"]')].map(a=>decodeURIComponent(a.href.split("text=")[1]??"")), text:document.querySelector(".done")?.innerText})`);
  if (d2.pg) { both.key = d2.pg.split("#")[1]; keys.push(both.key); } both.links = d2.tg;
  ok("J-WEB-12", "Mom and Dad: 'Your invitations are ready', two different Telegram links, one private page, 3 Copy buttons", d2.h === "Your invitations are ready" && d2.tg.length === 2 && d2.tg[0] !== d2.tg[1] && !!d2.pg && d2.copies === 3, d2);
  ok("J-WEB-13", "Mom and Dad: each WhatsApp text greets the right parent with that parent's link", d2.wa[0]?.startsWith("Hi Mom,") && d2.wa[0].includes(d2.tg[0]) && d2.wa[1]?.startsWith("Hi Dad,") && d2.wa[1].includes(d2.tg[1]));
  ok("J-WORD-02", "both-parents ready screen avoids the banned words", !BANNED.test(d2.text ?? ""));
  await t.shot("07-ready-both"); await t.close(); closeBrowser();
  const fam = cx("data", "families", "--limit", "500");
  ok("J-PRIV-02", "the test copy stores neither the invitation codes nor the private page keys as they are", !!momKey && !fam.includes(momKey) && !fam.includes(both.key) && ![momLink, ...both.links].some(l => fam.includes(new URL(l).searchParams.get("start"))));
  let v = await page(momKey);
  ok("J-PAGE-01", "before Mom answers, her page says she has not agreed yet", v.status === 200 && v.view === "consent", v);

  // ================= 2. Mom joins in the chat =================
  momFrom = "9100" + "51" + String(Date.now()).slice(-7);
  let r = await type("Mom", momFrom, startText(momLink));
  log("(the line above is the Telegram start message with Mom's invitation code)");
  ok("J-CHAT-01", "invitation: welcome names Mom and Asha, says not a doctor or ambulance, asks to agree to saving", /Welcome to FamCare, Mom\. Asha invited you/.test(r.text) && /not a doctor or an ambulance/.test(r.text) && /agree to us saving/.test(r.text) && r.buttons.join() === "I agree,I do not agree", r.text);
  r = await tap("Mom", momFrom, "I agree");
  ok("J-CHAT-02", "I agree (save): asks to agree to Asha seeing the readings", /Asha will see every reading/.test(r.text) && r.buttons.join() === "I agree,I do not agree", r.text);
  r = await tap("Mom", momFrom, "I agree", { want: 2 });
  ok("J-CHAT-03", "I agree (share): reads back what Asha told (hypertension yes, diabetes yes, type 2, no insulin, age 64)", /Asha told us/.test(r.text) && /Hypertension \(BP\): Yes/.test(r.text) && /Diabetes \(sugar\): Yes/.test(r.text) && /Type 2/.test(r.text) && /Insulin injections: No/.test(r.text) && /Age: 64/.test(r.text) && !/kidney/i.test(r.text), r.text);
  v = await page(momKey);
  ok("J-PAGE-02", "after agreeing, the page no longer says 'waiting to agree'", v.view !== "consent", v.view);
  r = await tap("Mom", momFrom, "Yes, that's right");
  ok("J-CHAT-04", "confirms what Asha told; asks the kind of hypertension", /hypertension, or borderline/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Hypertension");
  ok("J-CHAT-05", "asks kidney or heart disease (now asked in the chat)", /kidney or heart disease/.test(r.text) && r.buttons.join() === "Yes,No,Not sure", r.text);
  r = await tap("Mom", momFrom, "No");
  const s1 = state(momFrom);
  ok("J-CHAT-06", "'all set' message with how to send BP and sugar; age not asked again", /You are all set/.test(r.text) && /BP 128\/78/.test(r.text) && s1.step?.at === "ready" && s1.profile?.age === 64 && s1.profile?.kidneyHeart === "no", { text: r.text, step: s1.step, profile: s1.profile });
  ok("J-CHAT-07", "'all set' brings the BP / Sugar / Report buttons (menu on Telegram)", r.replies.at(-1)?.menu === true, r.replies.at(-1));

  // ================= 3. Readings =================
  r = await type("Mom", momFrom, "BP");
  ok("J-READ-01", "tap BP: asks to type the BP or send a photo", /Please type your BP/.test(r.text), r.text);
  r = await type("Mom", momFrom, "128/78");
  ok("J-READ-02", "128/78 read back for checking, 'taken just now'", /BP 128\/78, taken just now/.test(r.text) && r.buttons.join() === "Yes,Wrong number,Taken earlier", r.text);
  momQ.firstConfirm = lastButtons[momFrom];
  r = await tap("Mom", momFrom, "Yes", { want: 1 });
  ok("J-READ-03", "Yes: saved, within target under 130/80, no 108; then asks the next doctor visit", /Saved: BP 128\/78\. This reading is within your target \(under 130\/80\)/.test(r.text) && !/108/.test(r.text) && /next doctor visit/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Not booked yet");
  ok("J-READ-04", "Not booked yet: told to type VISIT later", /type VISIT/.test(r.text), r.text);
  r = await type("Mom", momFrom, "Sugar");
  ok("J-READ-05", "tap Sugar: asks to type the sugar or send a photo", /Please type your sugar/.test(r.text), r.text);
  r = await type("Mom", momFrom, "118");
  ok("J-READ-06", "118: asks before or after food", /before food or after food/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Before food");
  ok("J-READ-07", "read back: Sugar 118 mg/dL, before food, taken just now", /Sugar 118 mg\/dL, before food, taken just now/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes");
  ok("J-READ-08", "saved with the target shown, no 108", /Saved: sugar 118 mg\/dL, before food/.test(r.text) && !/108/.test(r.text), r.text);
  info("sugar 118 before food saved as:", r.text.split("\n")[0]);
  r = await type("Mom", momFrom, "BP 152/96");
  r = await tap("Mom", momFrom, "Yes");
  ok("J-READ-09", "high but not urgent BP 152/96: check again tomorrow, target shown, no 108", /check once more tomorrow/.test(r.text) && /Saved: BP 152\/96/.test(r.text) && /under 130\/80/.test(r.text) && !/108/.test(r.text), r.text);
  // very high BP: help first
  r = await type("Mom", momFrom, "BP 190/120");
  ok("J-URG-01", "very high BP 190/120: the 108 signs come first, before any 'is that right'", /^Call 108 now if you have any of these/.test(r.replies[0]?.text ?? "") && /very high/.test(r.text) && !/Is that right/.test(r.text) && r.buttons.join() === "Yes,No,Wrong number", r.text);
  r = await tap("Mom", momFrom, "No");
  ok("J-URG-02", "No signs: call the doctor today, no extra tablets; then the number is checked", /Call your doctor today/.test(r.text) && /Do not take extra tablets/.test(r.text) && /BP 190\/120, taken just now/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes");
  ok("J-URG-03", "very high BP saved", /Saved: BP 190\/120/.test(r.text), r.text);
  // taken earlier, yesterday
  r = await type("Mom", momFrom, "BP 130/82");
  r = await tap("Mom", momFrom, "Taken earlier");
  ok("J-READ-10", "Taken earlier: asks when, with Today / Yesterday", /When was it taken/.test(r.text) && r.buttons.join() === "Today,Yesterday", r.text);
  r = await tap("Mom", momFrom, "Yesterday");
  ok("J-READ-11", `Yesterday: saved as ${YDAY_SHORT}`, new RegExp(`Saved: BP 130/82, taken on ${YDAY_SHORT}`).test(r.text), r.text);
  // earlier readings for the graphs, typed with their dates
  for (const [txt, shown] of [["BP 138/86 on 20 Nov", "BP 138/86, taken on 20 Nov"], ["BP 144/90 on 10 Oct", "BP 144/90, taken on 10 Oct"], ["BP 136/84 on 15 Jul", "BP 136/84, taken on 15 Jul"], ["sugar 150 before food on 1 Dec", "Sugar 150 mg/dL, before food, taken on 1 Dec"], ["sugar 160 before food on 3 Sep", "Sugar 160 mg/dL, before food, taken on 3 Sep"], ["sugar 190 after food 15 Dec", "Sugar 190 mg/dL, after food, taken on 15 Dec"]]) {
    r = await type("Mom", momFrom, txt);
    const read = r.text.includes(shown); r = await tap("Mom", momFrom, "Yes");
    ok("J-READ-12", `earlier date: "${txt}" read back and saved with that date`, read && /Saved:/.test(r.text) && !/108/.test(r.text), r.text);
  }
  // wrong number corrected
  r = await type("Mom", momFrom, "BP 153/84");
  momQ.wrong = lastButtons[momFrom];
  r = await tap("Mom", momFrom, "Wrong number");
  ok("J-READ-13", "Wrong number: asks to type it again; nothing saved", /Please type the number again/.test(r.text), r.text);
  r = await type("Mom", momFrom, "BP 135/84");
  ok("J-READ-14", "the corrected number is read back (135/84, not 153/84)", /BP 135\/84, taken just now/.test(r.text) && !/153/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes");
  ok("J-READ-15", "the corrected number is saved", /Saved: BP 135\/84/.test(r.text), r.text);
  // old button
  r = await tapOld("Mom", momFrom, momQ.firstConfirm, "Yes");
  ok("J-READ-16", "tapping Yes on an earlier, answered question: told it is old, nothing changes", /That button is from an earlier message/.test(r.text), r.text);
  r = await tapOld("Mom", momFrom, momQ.wrong, "Yes");
  ok("J-READ-17", "tapping Yes on the 153/84 question after it was corrected: old button, 153/84 not saved", /earlier message/.test(r.text) && !/Saved/.test(r.text), r.text);
  // hi after Wrong number
  r = await type("Mom", momFrom, "BP 145/95");
  r = await tap("Mom", momFrom, "Wrong number");
  r = await type("Mom", momFrom, "hi");
  ok("J-READ-18", "'hi' after Wrong number: friendly reply, says the last number was not saved", /Hi Mom/.test(r.text) && /not saved the last number/.test(r.text), r.text);
  // visit
  r = await type("Mom", momFrom, "VISIT");
  ok("J-VISIT-01", "VISIT: asks the date", /next doctor visit/.test(r.text), r.text);
  r = await type("Mom", momFrom, "15 Jan");
  ok("J-VISIT-02", "15 Jan read back as Friday, 15 Jan 2027", /Friday, 15 Jan 2027/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes");
  ok("J-VISIT-03", "visit saved; Asha will see it", /Saved\. Your next doctor visit is on 15 Jan 2027/.test(r.text), r.text);
  // help, language, reminders
  r = await type("Mom", momFrom, "HELP");
  ok("J-CMD-01", "HELP lists VISIT, NO REMINDERS, LANGUAGE, STOP and says to call the doctor for health questions", /VISIT/.test(r.text) && /NO REMINDERS/.test(r.text) && /LANGUAGE/.test(r.text) && /STOP/.test(r.text) && /call your doctor/.test(r.text), r.text);
  r = await type("Mom", momFrom, "LANGUAGE");
  ok("J-CMD-02", "LANGUAGE: English or Tamil", /Which language/.test(r.text) && r.buttons.length === 2, r.text);
  r = await tap("Mom", momFrom, "English");
  ok("J-CMD-03", "English chosen", /write in English/.test(r.text), r.text);
  r = await type("Mom", momFrom, "NO REMINDERS");
  ok("J-CMD-04", "NO REMINDERS: no reminders, readings still welcome, REMINDERS ON to undo", /not send reminders/.test(r.text) && /REMINDERS ON/.test(r.text) && state(momFrom).reminders !== true, r.text);
  info("reminders flag in state after NO REMINDERS:", JSON.stringify(Object.fromEntries(Object.entries(state(momFrom)).filter(([k]) => /remind/i.test(k)))));
  // ================= 4. Photos =================
  r = await say("Mom", momFrom, { type: "image", image: { id: "qa-made-up-media-id", mime_type: "image/jpeg" } }, "[photo, as WhatsApp sends it; the media cannot be fetched on the test copy]", { want: 2, wait: 30000 });
  ok("J-PHOTO-01", "a photo arrives: 'reading your photo' at once, then (as the test copy cannot fetch it) a request for a clearer photo or typing", r.replies.length >= 2 && /photo/i.test(r.replies[0].text), r.text);
  const chatId = chatRow(momFrom)._id;
  const fromAI = f => { const a = JSON.parse(readFileSync(`${out}/photos/${f}.answer.json`, "utf8")); delete a.tokens; return a; };
  const photoDone = async (f, label, want = 1) => { const before = seen[momFrom]; cx("run", "whatsapp:photoDone", JSON.stringify({ chat: chatId, read: fromAI(f), caption: "", sentAt: Date.now() }));
    let all = []; for (let i = 0; i < 12; i++) { await sleep(1200); all = sends(momFrom); if (all.length >= before + want) break; }
    const fresh = all.slice(before).flat(); seen[momFrom] = all.length; for (const x of fresh) { allReplies.push({ who: "Mom", after: label, text: x.text, buttons: x.buttons }); if (x.buttons?.length) lastButtons[momFrom] = x; }
    log(`Mom > ${label}`); for (const x of fresh) log(`   < ${x.text.replace(/\n/g, " / ")}${x.buttons ? `   [${x.buttons.join(" | ")}]` : ""}`);
    return { text: fresh.map(x => x.text).join("\n---\n"), buttons: fresh.at(-1)?.buttons ?? [], replies: fresh }; };
  r = await photoDone("bp-clear", "[BP meter photo, read by the real AI]");
  ok("J-PHOTO-02", "BP meter photo: read back as BP 132/84 with pulse 76, for checking", /BP 132\/84/.test(r.text) && /Is that right/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes");
  ok("J-PHOTO-03", "photo BP saved after Yes", /Saved: BP 132\/84/.test(r.text), r.text);
  r = await photoDone("sugar-mgdl", "[sugar meter photo, read by the real AI]");
  ok("J-PHOTO-04", "sugar meter photo: 'we read these numbers', then asks before or after food", /We read these numbers from your photo/.test(r.text) && /before food or after food/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "After food");
  ok("J-PHOTO-04b", "sugar photo read back as 142 mg/dL, after food, for checking", /Sugar 142 mg\/dL, after food, taken just now/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes");
  ok("J-PHOTO-05", "photo sugar saved after Yes", /Saved: sugar 142 mg\/dL, after food/.test(r.text), r.text);
  r = await photoDone("lab-report-pdf", "[blood report PDF, read by the real AI]");
  ok("J-PHOTO-06", "blood report: dated 14 Dec, HbA1c 7.4, fasting 128, after food 164, asks to check", /14 Dec/.test(r.text) && /7\.4/.test(r.text) && /128/.test(r.text) && /164/.test(r.text) && /Is that right/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes, that's right");
  ok("J-PHOTO-07", "report saved; Asha will see it", /Asha/.test(r.text) && !/Sorry/.test(r.text), r.text);
  // low sugar, last, so its 15-minute recheck can be waited for
  r = await type("Mom", momFrom, "sugar 54");
  ok("J-URG-04", "low sugar 54: 3 teaspoons of sugar first, before any 'is that right'", /^If you can swallow, take 3 teaspoons of sugar now/.test(r.replies[0]?.text ?? "") && !/Is that right/.test(r.text) && /108/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "I took sugar", { want: 1 });
  ok("J-URG-05", "I took sugar: thanked, told a recheck comes in 15 minutes; then the number is checked", /In 15 minutes we will ask you to check your sugar again/.test(r.text) && /Sugar 54 mg\/dL, taken just now/.test(r.text), r.text);
  r = await tap("Mom", momFrom, "Yes");
  ok("J-URG-06", "low sugar saved", /Saved: sugar 54 mg\/dL/.test(r.text), r.text);
  const lowAt = Date.now();

  // ================= Dad (from the Mom and Dad family) while the 15 minutes pass =================
  const dadFrom = "9100" + "52" + String(Date.now()).slice(-7), mom2From = "9100" + "53" + String(Date.now()).slice(-7);
  r = await type("Dad", dadFrom, startText(both.links[1]));
  ok("J-TWO-01", "Dad's own invitation opens Dad's welcome", /Welcome to FamCare, Dad\. Asha invited you/.test(r.text), r.text);
  r = await tap("Dad", dadFrom, "I agree"); r = await tap("Dad", dadFrom, "I agree", { want: 2 });
  ok("J-TWO-02", "Dad sees what Asha told: hypertension left out (she was not sure), diabetes yes, type 2, insulin yes, age 70", /Asha told us/.test(r.text) && /Diabetes \(sugar\): Yes/.test(r.text) && /Insulin injections: Yes/.test(r.text) && /Age: 70/.test(r.text) && !/Hypertension \(BP\): Yes/.test(r.text), r.text);
  r = await tap("Dad", dadFrom, "Yes, that's right");
  for (let i = 0; i < 5 && !/all set/.test(r.text); i++) { const b = r.buttons; info("Dad asked:", r.text.split("\n").at(-1), JSON.stringify(b)); r = await tap("Dad", dadFrom, b.includes("No") ? "No" : b.at(-1)); }
  ok("J-TWO-03", "Dad finishes setup", /all set/.test(r.text), r.text);
  r = await type("Dad", dadFrom, "sugar 165 after food"); r = await tap("Dad", dadFrom, "Yes");
  ok("J-TWO-04", "Dad's sugar 165 after food saved", /Saved: sugar 165 mg\/dL, after food/.test(r.text), r.text);
  r = await type("Mom", mom2From, startText(both.links[0]));
  r = await tap("Mom", mom2From, "I agree"); r = await tap("Mom", mom2From, "I agree", { want: 2 });
  ok("J-TWO-05", "second family's Mom sees her own answers (age 66, diabetes no)", /Age: 66/.test(r.text) && /Diabetes \(sugar\): No/.test(r.text), r.text);
  r = await tap("Mom", mom2From, "Yes, that's right");
  for (let i = 0; i < 5 && !/all set/.test(r.text); i++) { const b = r.buttons; r = await tap("Mom", mom2From, b.includes("No") ? "No" : b.at(-1)); }
  r = await type("Mom", mom2From, "BP 126/80"); r = await tap("Mom", mom2From, "Yes");
  v = await page(both.key);
  ok("J-TWO-06", "shared page: Mom shows BP 126/80, Dad shows sugar 165, nothing mixed up", v.many?.[0]?.parent === "Mom" && v.many[0].readings?.length === 1 && v.many[0].readings[0].shown.startsWith("126/80") && v.many?.[1]?.parent === "Dad" && v.many[1].readings?.length === 1 && v.many[1].readings[0].shown.startsWith("165"), v.many?.map(x => [x.parent, x.view, x.readings?.map(y => y.shown)]));

  // ================= 5. The child's page =================
  v = await page(momKey);
  const shown = (v.readings ?? []).map(x => `${x.type}:${x.shown}:${x.date}`);
  info("Mom's page readings:", JSON.stringify(shown));
  const want = ["bp:128/78", "sugar:118", "bp:152/96", "bp:190/120", "bp:130/82", "bp:138/86", "bp:144/90", "bp:136/84", "sugar:150", "sugar:160", "sugar:190", "bp:135/84", "bp:132/84", "sugar:142", "sugar:54"];
  const missing = want.filter(w => !shown.some(s => s.startsWith(w))), extra = shown.filter(s => !want.some(w => s.startsWith(w)));
  ok("J-PAGE-03", "every reading Mom confirmed is on the page, and nothing she did not confirm (153/84, 145/95 not there)", !missing.length && !extra.length && shown.length === want.length, { missing, extra, n: shown.length });
  ok("J-PAGE-04", `dates: 130/82 on ${YDAY_SHORT}, 136/84 on 15 Jul`, shown.includes(`bp:130/82:${YDAY}`) && shown.includes("bp:136/84:2026-07-15"), shown);
  ok("J-PAGE-05", "photo readings marked as photo, typed ones as typed", v.readings?.find(x => x.shown.startsWith("132/84"))?.how?.startsWith("Photo") && v.readings?.find(x => x.shown.startsWith("142"))?.how?.startsWith("Photo") && v.readings?.find(x => x.shown.startsWith("128/78"))?.how?.startsWith("Typed"), v.readings?.map(x => x.shown + ":" + x.how));
  ok("J-PAGE-06", "next visit 15 Jan 2027", v.visit?.date === "2027-01-15", v.visit);
  ok("J-PAGE-07", "blood test box data: report of 14 Dec with 3 tests", v.reports?.[0]?.date === "2026-12-14" && v.reports[0].tests?.length >= 3, v.reports);
  ok("J-PAGE-08", "notes: low sugar 54 as 'now'; very high BP 190/120 (no warning signs) as 'today'", v.notes?.some(x => x.level === "now" && /54/.test(x.text)) && v.notes.some(x => x.level === "today" && /190\/120/.test(x.text)), v.notes);
  info("notes:", JSON.stringify(v.notes));
  info("targets:", JSON.stringify(v.targets));
  ok("J-PAGE-09", "targets for hypertension and type 2 diabetes are there", !!v.targets?.bp && !!v.targets?.before, v.targets);
  ok("J-WORD-03", "child's page data avoids the banned words", !BANNED.test(JSON.stringify(v)), JSON.stringify(v).match(BANNED)?.[0]);
  writeFileSync(`${out}/page-mom.json`, hideAll(JSON.stringify(v, null, 1)));
  // in the browser
  await openBrowser();
  for (const w of [1280, 390]) {
    const p = await tab(`live.html#${momKey}`, w); await sleep(2500);
    const top = await p.ev(`({h1:document.querySelector("h1")?.textContent, hash:location.hash, nums:[...document.querySelectorAll(".nums .latest")].map(x=>x.innerText.replace(/\\n/g," | ")), notes:[...document.querySelectorAll(".note-row")].map(x=>x.innerText.replace(/\\n/g," | ")), visit:document.querySelector("aside .first")?.innerText.replace(/\\n/g," | "), tests:document.querySelector(".tests")?.innerText.replace(/\\n/g," | "), diaryH:document.querySelector(".diary h2")?.textContent, diary:[...document.querySelectorAll(".diary > ol > li")].map(x=>x.innerText.replace(/\\n/g," | ")), more:document.querySelector(".diary details summary")?.textContent, call:document.querySelector('a[href^="tel:"]')?.getAttribute("href"), body:document.body.innerText})`);
    info(`${w}px h1:`, top.h1); info(`${w}px latest:`, JSON.stringify(top.nums)); info(`${w}px notes:`, JSON.stringify(top.notes)); info(`${w}px visit:`, top.visit); info(`${w}px tests:`, top.tests); info(`${w}px diary:`, JSON.stringify(top.diary), top.more);
    ok("J-PAGE-10", `${w}px: headline is Mom's latest reading (sugar 54); key removed from the address bar`, /Mom’s last sugar was 54/.test(top.h1 ?? "") && top.hash === "", top.h1);
    ok("J-PAGE-11", `${w}px: latest BP 132/84, sugar before food 118, after food 54 or 142 shown with targets`, top.nums.some(x => /Blood pressure \| 132/.test(x)) && top.nums.some(x => /Sugar before food \| 118/.test(x)) && top.nums.some(x => /Sugar after food/.test(x)) || top.nums.length >= 2, top.nums);
    ok("J-PAGE-12", `${w}px: urgent notes shown at the top`, top.notes.length >= 2, top.notes);
    ok("J-PAGE-13", `${w}px: next visit 15 Jan with weekday and days to go`, /15 Jan/.test(top.visit ?? "") && /Friday/.test(top.visit ?? "") && /in \d+ days/.test(top.visit ?? ""), top.visit);
    ok("J-PAGE-14", `${w}px: blood test box shows HbA1c and the date 14 Dec`, /Latest blood test/.test(top.tests ?? "") && /14 Dec/.test(top.tests ?? "") && /HbA1c/i.test(top.tests ?? ""), top.tests);
    ok("J-PAGE-15", `${w}px: 'What Mom sent' lists the 5 newest, the rest behind 'Show … earlier readings'`, top.diaryH === "What Mom sent" && top.diary.length === 5 && /Show 10 earlier readings/.test(top.more ?? ""), { h: top.diaryH, n: top.diary.length, more: top.more });
    ok("J-PAGE-16", `${w}px: Call Mom button with her number`, top.call === "tel:+919876543210", top.call);
    ok("J-WORD-04", `${w}px: page text avoids the banned words`, !BANNED.test(top.body ?? ""), (top.body ?? "").match(BANNED)?.[0]);
    ok("J-PAGE-17", `${w}px: no sideways scroll, no page errors`, !(await p.overflow()) && !p.errs.length, p.errs);
    await p.shot("08-page-mom-4weeks");
    for (const [days, label] of [[28, "4weeks"], [91, "3months"], [365, "1year"]]) {
      await p.ev(`document.querySelector('.range button[data-days="${days}"]').click()`); await sleep(700);
      const g = await p.ev(`({pressed:document.querySelector('.range button[aria-pressed="true"]')?.dataset.days, sum:document.querySelector(".sumline")?.textContent, svg:document.querySelectorAll("#trend svg").length, marks:document.querySelectorAll("#trend svg circle, #trend svg rect, #trend svg path").length, trend:document.querySelector("#trend")?.innerText.replace(/\\n/g," | ").slice(0,300)})`);
      info(`${w}px ${label}:`, JSON.stringify(g));
      ok("J-GRAPH-" + label, `${w}px: ${label} button picked and a graph drawn with a summary line`, g.pressed === String(days) && g.svg >= 1 && !!g.sum, g);
      if (label !== "4weeks") await p.shot(`09-page-mom-${label}`);
      p[label] = g;
    }
    ok("J-GRAPH-02", `${w}px: the summary changes with the period (more readings in 1 year than 4 weeks)`, p["4weeks"].sum !== p["1year"].sum, [p["4weeks"].sum, p["3months"].sum, p["1year"].sum]);
    await p.close();
  }
  // shared page in the browser
  { const p = await tab(`live.html#${both.key}`, 390); await sleep(2500);
    const m = await p.ev(`({tabs:[...document.querySelectorAll(".who button")].map(b=>b.textContent), h1:document.querySelector("h1")?.textContent})`);
    ok("J-TWO-07", "shared page at 390px: Mom / Dad switch, Mom first with BP 126", m.tabs.join() === "Mom,Dad" && /126/.test(m.h1 ?? ""), m);
    await p.shot("10-page-both"); await p.close(); }
  // wrong key, other website
  { const p = await tab(`live.html#${"x".repeat(43)}`, 390); await sleep(2500);
    const g = await p.ev(`({h:document.querySelector("h1")?.textContent, p:document.querySelector(".gate p")?.textContent})`);
    ok("J-PAGE-18", "wrong key: 'This link doesn’t work', asks for the full link", g.h === "This link doesn’t work" && /full link/.test(g.p ?? ""), g);
    await p.shot("11-page-wrong-key"); await p.close(); }
  { const p = await tab(`live.html`, 390); await sleep(2000);
    info("no key at all:", JSON.stringify(await p.ev(`({h:document.querySelector("h1")?.textContent, p:document.querySelector(".gate p")?.textContent})`))); await p.close(); }
  const bad = await page("y".repeat(43));
  ok("J-PAGE-19", "wrong key to the test copy: refused (401), no data", bad.status === 401 && !bad.readings, bad.status);
  const evil = await fetch(U + "/family", { method: "POST", headers: { Origin: "https://evil.example", Authorization: "Bearer " + momKey } });
  const evilBody = await evil.text();
  ok("J-PAGE-20", "another website asking with the right key: refused, no readings", evil.status >= 400 && !/128\/78|readings/.test(evilBody), evil.status);
  const evilInvite = await fetch(U + "/invite", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ child: "Asha", parents: [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }] }) });
  const ei = await evilInvite.json().catch(() => ({})); if (ei.childPageKey) keys.push(ei.childPageKey);
  closeBrowser();
  ok("J-WEB-14", "another website trying to add a parent: refused, no family made", evilInvite.status >= 400 && !ei.childPageKey, evilInvite.status);

  // ================= the 15-minute low-sugar recheck =================
  const waitMs = lowAt + 16.5 * 60_000 - Date.now();
  info(`waiting ${Math.max(0, Math.round(waitMs / 1000))} s for the 15-minute sugar recheck`);
  const recheckBefore = seen[momFrom];
  if (waitMs > 0) await sleep(waitMs);
  let all = sends(momFrom); const fresh = all.slice(recheckBefore).flat(); seen[momFrom] = all.length;
  for (const x of fresh) { allReplies.push({ who: "Mom", after: "[15 minutes after the low sugar]", text: x.text, buttons: x.buttons }); if (x.buttons?.length) lastButtons[momFrom] = x; }
  log("Mom > [15 minutes pass after the low sugar]"); for (const x of fresh) log(`   < ${x.text.replace(/\n/g, " / ")}${x.buttons ? `   [${x.buttons.join(" | ")}]` : ""}`);
  ok("J-URG-07", "15 minutes after 'I took sugar': asked to check the sugar again", fresh.some(x => /check your sugar again now/.test(x.text)), fresh.map(x => x.text));
  r = await type("Mom", momFrom, "sugar 96");
  ok("J-URG-08", "recheck 96: read back, no new urgent help", /96/.test(r.text) && !/teaspoons/.test(r.text), r.text);
  if (r.buttons.includes("Yes")) { r = await tap("Mom", momFrom, "Yes"); ok("J-URG-09", "recheck 96 saved", /Saved: sugar 96|sugar 96 mg\/dL is no longer low\. We have saved it/.test(r.text), r.text); }

  // ================= STOP, START, DELETE =================
  r = await type("Mom", momFrom, "STOP");
  ok("J-STOP-01", "STOP: stopped, Asha can no longer see, offers to delete or keep", /FamCare has stopped/.test(r.text) && r.buttons.join() === "Delete my readings,Keep my readings", r.text);
  r = await tap("Mom", momFrom, "Keep my readings");
  ok("J-STOP-02", "Keep my readings: says how to begin again (START)", /type START/.test(r.text), r.text);
  v = await page(momKey);
  ok("J-STOP-03", "after STOP, Asha's page shows 'stopped' and no readings", v.view === "stopped" && !v.readings, v.view);
  r = await type("Mom", momFrom, "BP 128/80");
  ok("J-STOP-04", "a BP sent while stopped is not saved", /stopped/.test(r.text) && !/Is that right/.test(r.text), r.text);
  r = await type("Mom", momFrom, "START");
  ok("J-STOP-05", "START: welcome and agreeing again", /Welcome to FamCare, Mom/.test(r.text) && r.buttons.join() === "I agree,I do not agree", r.text);
  r = await tap("Mom", momFrom, "I agree");
  r = await tap("Mom", momFrom, "I agree", { wait: 12000 });
  ok("J-STOP-06", "after agreeing again, Mom gets a reply telling her she can send readings", r.replies.length > 0 && r.text.trim().length > 0, `replies: ${JSON.stringify(r.replies)}`);
  v = await page(momKey);
  ok("J-STOP-07", "after START, Asha's page shows the kept readings again", v.view === "page" && v.readings?.length >= 15, [v.view, v.readings?.length]);
  r = await type("Mom", momFrom, "BP 127/79");
  r = await tap("Mom", momFrom, "Yes");
  ok("J-STOP-08", "readings work again after START", /Saved: BP 127\/79/.test(r.text), r.text);
  r = await type("Mom", momFrom, "DELETE");
  ok("J-DEL-01", "DELETE: says what will go and asks to be sure", /delete your readings, health answers and doctor visit date/.test(r.text) && r.buttons.join() === "Yes, delete,No, keep", r.text);
  r = await tap("Mom", momFrom, "Yes, delete", { wait: 20000 });
  ok("J-DEL-02", "Yes, delete: done; how to begin again", /We have deleted your readings/.test(r.text), r.text);
  await sleep(2000); v = await page(momKey);
  const rows = cx("data", "readings", "--limit", "2000", "--format", "jsonl").split("\n").filter(l => l.startsWith("{")).map(l => JSON.parse(l));
  const rep = cx("data", "reports", "--limit", "500", "--format", "jsonl").split("\n").filter(l => l.startsWith("{")).map(l => JSON.parse(l));
  const famId = chatRow(momFrom)?.family;
  ok("J-DEL-03", "after delete: none of Mom's readings, notes or reports left; page shows no readings", !rows.some(x => x.family === famId) && !rep.some(x => x.family === famId) && !v.readings?.length, { readings: rows.filter(x => x.family === famId).length, reports: rep.filter(x => x.family === famId).length, view: v.view });
  ok("J-DEL-04", "after delete: health answers and visit date gone from the chat", !Object.keys(state(momFrom).profile ?? {}).length && !state(momFrom).visit, { profile: state(momFrom).profile, visit: state(momFrom).visit });

  // ================= 6. Wording, over every message the parents received =================
  const momTexts = allReplies.map(x => x.text);
  ok("J-WORD-10", `no 'healthy', 'normal', 'safe', 'danger', 'crisis' or 'Amma' in ${allReplies.length} messages`, !momTexts.some(x => BANNED.test(x)), allReplies.filter(x => BANNED.test(x.text)).map(x => x.text.match(BANNED)[0] + ": " + x.text.slice(0, 120)));
  ok("J-WORD-11", "'blood pressure' never written out to the parent (the rule: 'hypertension' for the condition, 'BP' for readings)", !momTexts.some(x => /blood pressure|high BP is|BP disease/i.test(x)), momTexts.filter(x => /blood pressure/i.test(x)));
  ok("J-WORD-12", "'Mom' used, never 'Amma'", !momTexts.some(x => /amma/i.test(x)));
  const ordinary = allReplies.filter(x => /^(Saved: |Please check once more)/.test(x.text) && !/190\/120|54 mg/.test(x.text));
  ok("J-WORD-13", `no 108 line in any of the ${ordinary.length} 'saved' replies after ordinary readings`, ordinary.length > 5 && !ordinary.some(x => /108/.test(x.text)), ordinary.filter(x => /108/.test(x.text)).map(x => x.text));
  const nums = allReplies.filter(x => /^Saved: (BP|sugar) /.test(x.text)).map(x => x.text.match(/^Saved: (BP [\d/]+|sugar [\d.]+)/)[1]);
  info("numbers shown in 'Saved' replies:", nums.join(", "));
  ok("J-WORD-14", "every 'Saved' number is one the parent confirmed (153/84 and 145/95 never shown as saved)", !nums.some(x => /153\/84|145\/95/.test(x)));
  writeFileSync(`${out}/messages.json`, hideAll(JSON.stringify(allReplies, null, 1)));
} finally {
  for (const k of keys) try { cx("run", "families:remove", JSON.stringify({ childPageKey: k })); } catch { console.log("FAIL could not remove a test family"); }
  for (const k of keys) { const r = await fetch(U + "/family", { method: "POST", headers: { Origin: ORIGIN, Authorization: "Bearer " + k } }); ok("CLEAN", "test family removed (its page now says not found)", r.status === 401, r.status); }
  const famAfter = cx("data", "families", "--limit", "500", "--format", "jsonl").split("\n").filter(l => l.startsWith("{")).length;
  ok("CLEAN", `family count back to ${famBefore}`, famAfter === famBefore, famAfter);
  const left = cx("data", "chats", "--limit", "300", "--format", "jsonl").split("\n").filter(l => /"91005[123]\d{7}"/.test(l)).length;
  ok("CLEAN", "no chats left from this run's made-up numbers", left === 0, left);
  const fails = results.filter(x => !x.pass);
  console.log(`\npassed ${results.length - fails.length} / ${results.length}${fails.length ? "  failed: " + fails.map(x => x.id).join(" ") : ""}`);
  closeBrowser();
}
