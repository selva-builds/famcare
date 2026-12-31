// 29 Dec round 2 website checks on the locally built site (http://localhost:4322, posting to the TEST copy watchful-chameleon-507):
// a removed family's saved link is forgotten and the page offers "Add your parent" / "Sign up"; a cut-short link does not wipe a good saved link;
// the "Your name" check on the page for new words and real names. Sign-up saving is faked in the page. Every family made here is removed.
// Run from ~/famcare:  node qa/tools/web-round2-29dec.mjs <picture folder>
import { spawn, execFileSync } from "node:child_process"; import { tmpdir } from "node:os"; import { writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const SITE = "http://localhost:4322", U = "https://watchful-chameleon-507.convex.site";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20 }).trim();
const hide = s => String(s).replace(/[0-9a-f]{64}/g, "(key)").replace(/start=\w+/g, "start=(code)");
const results = []; const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + hide(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)}`); };
const info = (...a) => console.log("     ", ...a.map(hide));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const keys = [];
const famCount = () => cx("data", "families", "--limit", "500", "--format", "jsonl").split("\n").filter(l => l.startsWith("{")).length;

let ch, sock, id = 0; const pend = {}, on = {};
async function openBrowser() {
  const prof = mkdtempSync(tmpdir() + "/qa-chrome-");
  ch = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + prof, "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((r, j) => { let b = ""; ch.stderr.on("data", d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) r(m[0]); }); ch.on("exit", () => j(new Error("chrome exit"))); });
  sock = new WebSocket(wsUrl); await new Promise(r => sock.onopen = r);
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend[m.id]?.(m.error ? { err: m.error } : m.result); delete pend[m.id]; } else on[m.sessionId]?.(m); };
}
const closeBrowser = () => { try { sock?.close(); } catch {} ch?.kill(); sock = ch = undefined; };
const send = (method, params = {}, sessionId) => new Promise(r => { const my = ++id; pend[my] = r; sock.send(JSON.stringify({ id: my, method, params, sessionId })); setTimeout(() => { if (pend[my]) { pend[my]({ err: "timeout" }); delete pend[my]; } }, 60000); });
async function tab(path, w, { oldChrome = false } = {}) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" }), { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  const errs = [], reqs = []; let loaded;
  on[s] = m => { if (m.method === "Runtime.exceptionThrown") errs.push(m.params.exceptionDetails.exception?.description ?? "error"); if (m.method === "Page.loadEventFired") loaded?.(); if (m.method === "Network.requestWillBeSent") reqs.push({ url: m.params.request.url, method: m.params.request.method }); };
  for (const m of ["Page.enable", "Runtime.enable", "Network.enable"]) await send(m, {}, s);
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: w < 700 ? 800 : 900, deviceScaleFactor: 1, mobile: w < 700 }, s);
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(()=>{const f=window.fetch;window.fetch=(u,o)=>String(u).includes("fastidious-newt-945")?Promise.resolve(new Response(JSON.stringify({ok:true}),{status:200,headers:{"Content-Type":"application/json"}})):f(u,o)})()` }, s);
  if (oldChrome) await send("Page.addScriptToEvaluateOnNewDocument", { source: `delete AbortSignal.timeout; window.__noTimeout = typeof AbortSignal.timeout === "undefined";` }, s);
  const t = {
    errs, reqs,
    go: async url => { const l = new Promise(r => loaded = r); await send("Page.navigate", { url: url.startsWith("http") ? url : SITE + "/" + url }, s); await Promise.race([l, sleep(15000)]); await sleep(1500); },
    ev: async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }, s); if (r.exceptionDetails) errs.push("EV " + (r.exceptionDetails.exception?.description ?? "")); return r.result?.value; },
    shot: async name => { await t.ev(`document.querySelectorAll("code").forEach(c=>c.textContent=c.textContent.replace(/start=\\w+/g,"start=(code)").replace(/#[0-9a-f]{64}/g,"#(private key)"))`);
      const H = await t.ev("document.documentElement.scrollHeight"); const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(H, 16000), scale: 1 } }, s); if (r.data) writeFileSync(`${out}/${name}_${w}.png`, Buffer.from(r.data, "base64")); },
    text: () => t.ev("document.body.innerText"),
    close: () => send("Target.closeTarget", { targetId }),
  };
  await t.go(path); return t;
}
const set = (name, v) => `(()=>{const f=document.querySelector("#add form"),e=f.elements[${JSON.stringify(name)}];if(!e)return "missing";if(e instanceof RadioNodeList){const r=[...e].find(r=>r.value===${JSON.stringify(v)});if(!r)return "no value";r.checked=true;r.dispatchEvent(new Event("change",{bubbles:true}))}else{e.value=${JSON.stringify(v)};e.dispatchEvent(new Event("input",{bubbles:true}))}return 1})()`;
async function fillAdd(t, o) { for (const [k, v] of Object.entries(o)) { const r = await t.ev(set(k, v)); if (r !== 1) return k + ":" + r; await sleep(60); } return ""; }
const submit = async t => { await t.ev(`document.querySelector("#add form").requestSubmit()`); for (let i = 0; i < 80; i++) { await sleep(200); if (await t.ev(`!!document.querySelector(".done")`)) return true; if (await t.ev(`!document.querySelector("#add form button[type=submit]")?.disabled && !!document.querySelector("#add .err:not(:empty), #add [aria-invalid=true]")`) && i > 3) return false; } return false; };
const childErr = t => t.ev(`(document.querySelector("#child-e")?.textContent||"").trim()+" |invalid="+document.querySelector("#child")?.getAttribute("aria-invalid")`);
const invites = t => t.reqs.filter(r => r.url.startsWith(U + "/invite") && r.method === "POST").length;
const pageKey = async t => (await t.ev(`(document.querySelector("#pg")?.textContent.match(/#([0-9a-f]{64})/)||[])[1]||""`));

const btnsOf = t => t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim()+" -> "+(a.getAttribute("href")||"").replace(/#.*/,"#…"))`);
const waitText = async (t, re) => { let x = ""; for (let i = 0; i < 40; i++) { x = (await t.text()) ?? ""; if (re.test(x)) break; await sleep(250); } return x; };
const famBefore = famCount(); info("families on the test copy before:", famBefore);
try {
  await openBrowser();
  // ---- A family is made, removed, and the person comes back on the same phone ----
  let t = await tab("add.html", 390);
  await fillAdd(t, { child: "Asha", who: "mom" }); await sleep(100); await fillAdd(t, { "p0-parent": "Mom", "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en" });
  let made = await submit(t); let k = await pageKey(t); if (k) keys.push(k); ok("RM-01", "made a family from the page", made && !!k); await t.close();
  cx("run", "families:remove", JSON.stringify({ childPageKey: k })); keys.length = 0;
  // 31 Dec: home now checks the saved link itself. A deleted family makes the phone forget the link AND the sign-up, so it starts again at Sign up.
  t = await tab("index.html", 390); await sleep(4000);
  let b0 = await btnsOf(t);
  ok("RM-02", "home notices the family is gone: no 'Open my private page'; buttons say 'Sign up'", !b0.some(b => /private page/.test(b)) && b0.filter(x => x === "Sign up -> signup.html").length >= 1, b0);
  ok("RM-02b", "...and the phone forgot the saved link and the sign-up", (await t.ev(`localStorage.getItem("famcare-page") === null && localStorage.getItem("famcare-signed-up") === null`)), "still saved");
  // The dead link opened straight from a saved message: put it back on the phone first, then open it in a fresh tab.
  await t.ev(`localStorage.setItem("famcare-signed-up","1"); localStorage.setItem("famcare-page", location.origin + "/live.html#${k}")`); await t.close();
  t = await tab("live.html#" + k, 390);
  let x = await waitText(t, /doesn.t work|connection/);
  ok("RM-03", "the dead link shows 'This link doesn't work'", /This link doesn.t work/.test(x), x.slice(0, 200));
  const way = await t.ev(`[...document.querySelectorAll(".gate a")].map(a=>a.textContent.trim()+" -> "+a.getAttribute("href"))`);
  ok("RM-04", "...with 'Sign up' -> signup.html first, then 'Add your parent' -> add.html", way[0] === "Sign up -> signup.html" && way.includes("Add your parent -> add.html"), way);
  ok("RM-05", "...and the saved link and the sign-up are forgotten on this phone", (await t.ev(`localStorage.getItem("famcare-page") === null && localStorage.getItem("famcare-signed-up") === null`)), "still saved");
  await t.shot("rm-dead-link");
  await t.ev(`[...document.querySelectorAll(".gate a")].find(a=>/Add your parent/.test(a.textContent)).click()`); await sleep(2500);
  ok("RM-06", "tapping 'Add your parent' opens the form", /\/add(\.html)?$/.test(await t.ev("location.pathname")) && await t.ev(`!!document.querySelector("#add form")`), await t.ev("location.pathname"));
  await t.go("index.html"); let b = await btnsOf(t);
  ok("RM-07", "back on home: no 'Open my private page'; buttons say 'Sign up'", !b.some(x => /private page/.test(x)) && b.filter(x => x === "Sign up -> signup.html").length === 3, b);
  await t.shot("rm-home-after"); await t.close();
  t = await tab("index.html", 1280); b = await btnsOf(t);
  ok("RM-08", "same at 1280 px", !b.some(x => /private page/.test(x)), b); await t.shot("rm-home-after"); await t.close();
  // A fresh tab straight on a link the server does not know (changing only the "#" part of an open page does not reload it).
  t = await tab("live.html#" + "f".repeat(64), 390); x = await waitText(t, /doesn.t work|connection/); await sleep(300); await t.shot("rm-dead-link");
  const w9 = await t.ev(`[...document.querySelectorAll(".gate a")].map(a=>a.textContent.trim())`);
  ok("RM-09", "unknown link at 390: 'Add your parent' and 'Sign up' shown, no page errors", w9.includes("Add your parent") && w9.includes("Sign up") && !t.errs.length, { w9, errs: t.errs }); await t.close();
  t = await tab("live.html", 390); x = await waitText(t, /doesn.t work|connection/);
  const nk = await t.ev(`[...document.querySelectorAll(".gate a")].map(a=>a.textContent.trim())`);
  info("no key at all (link cut before the #): links offered:", JSON.stringify(nk)); await t.shot("nokey-dead-end"); await t.close();
  t = await tab("live.html#" + "f".repeat(64), 1280); await waitText(t, /doesn.t work/); await t.shot("rm-dead-link"); await t.close();
  // ---- Make it again on the same phone: the new link is saved and works ----
  t = await tab("add.html", 390);
  await fillAdd(t, { child: "Asha", who: "mom" }); await sleep(100); await fillAdd(t, { "p0-parent": "Mom", "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en" });
  made = await submit(t); k = await pageKey(t); if (k) keys.push(k); ok("RM-10", "made the family again", made && !!k); await t.close();
  t = await tab("index.html", 390); b = await btnsOf(t);
  ok("RM-11", "home offers 'Open my private page' again", b.filter(x => /^Open my private page/.test(x)).length === 3, b);
  await t.ev(`[...document.querySelectorAll("a.btn")].find(a=>/private page/.test(a.textContent)).click()`); x = await waitText(t, /Mom|doesn.t work|connection/);
  ok("RM-12", "it opens Mom's page (waiting for Mom to agree)", /Mom/.test(x) && !/doesn.t work/.test(x), x.slice(0, 160)); await t.close();
  // ---- A cut-short or different link must NOT wipe the good saved link ----
  t = await tab("live.html#" + "e".repeat(64), 390); x = await waitText(t, /doesn.t work|connection/);
  ok("RM-13", "a wrong link shows 'doesn't work'", /doesn.t work/.test(x), x.slice(0, 120));
  ok("RM-14", "...and the good saved link is kept", /#[0-9a-f]{64}$/.test(await t.ev(`localStorage.getItem("famcare-page")||""`)) && (await t.ev(`localStorage.getItem("famcare-page")`)).endsWith(k), "lost");
  await t.go("live.html#" + k.slice(0, 40)); x = await waitText(t, /doesn.t work|connection/);
  ok("RM-15", "a cut-short link (first 40 characters): 'doesn't work', good saved link still kept", /doesn.t work/.test(x) && (await t.ev(`localStorage.getItem("famcare-page")||""`)).endsWith(k), x.slice(0, 120));
  await t.close();
  // ---- The name check on the page ----
  const refuse = [["Mom.", "Mom"], ["My mom", "Mom"], ["Amma ji", "Mom"], ["Mama", "Mom"], ["Mumma", "Mom"], ["அம்மா", "Mom"], ["Papa ji", "Dad"], ["Mataji", "Mom"], ["Pitaji", "Dad"], ["Mommy!", "Mom"]];
  for (const [child, parent] of refuse) {
    t = await tab("add.html", 390); await fillAdd(t, { child, who: parent === "Dad" ? "dad" : "mom" }); await sleep(100);
    await fillAdd(t, { "p0-parent": parent, "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en" }); const n0 = invites(t);
    await t.ev(`document.querySelector("#add form").requestSubmit()`); await sleep(800); const e = await childErr(t);
    ok("NP-" + child, `page: '${child}' (adding ${parent}) refused, nothing sent`, new RegExp(`Please type your own name\\. ${parent} will see it in the chat\\.`).test(e) && invites(t) === n0, e);
    await t.close();
  }
  t = await tab("add.html", 390); await fillAdd(t, { child: "Mumma", who: "both" }); await sleep(150);
  await fillAdd(t, { "p0-parent": "Mom", "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en", "p1-parent": "Dad", "p1-bp": "no", "p1-diabetes": "no", "p1-lang": "en" });
  await t.ev(`document.querySelector("#add form").requestSubmit()`); await sleep(800); let e = await childErr(t);
  ok("NP-both", "page, both parents, child 'Mumma': 'Mom and Dad will see it in the chat.'", /Please type your own name\. Mom and Dad will see it in the chat\./.test(e), e);
  await t.shot("np-both-refused"); await t.close();
  // Real names: no name error. The language is left empty so nothing is sent.
  for (const child of ["Mohan", "Amar", "Maya", "Mamta", "Momin", "Pappu", "Ma Li"]) {
    t = await tab("add.html", 390); await fillAdd(t, { child, who: "mom" }); await sleep(100); await fillAdd(t, { "p0-parent": "Mom", "p0-bp": "yes", "p0-diabetes": "no" });
    const n0 = invites(t); await t.ev(`document.querySelector("#add form").requestSubmit()`); await sleep(800); e = await childErr(t);
    ok("NP-ok-" + child, `page: '${child}' gets no name error`, !/own name/.test(e) && invites(t) === n0, e); await t.close();
  }
  // One real name all the way to the server.
  t = await tab("add.html", 390); await fillAdd(t, { child: "Mohan", who: "dad" }); await sleep(100); await fillAdd(t, { "p0-parent": "Papa", "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en" });
  made = await submit(t); k = await pageKey(t); if (k) keys.push(k); ok("NP-server-ok", "'Mohan' adding 'Papa': the invitation is made", made && !!k); await t.close();
  for (const child of ["Papa ji", "My mom", "அப்பா", "Mataji"]) {
    const r = await fetch(U + "/invite", { method: "POST", headers: { Origin: "http://localhost:4322", "Content-Type": "application/json" }, body: JSON.stringify({ child, parents: [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }] }) });
    const j = await r.json().catch(() => ({})); if (j.childPageKey) keys.push(j.childPageKey);
    ok("NS-" + child, `test copy server: '${child}' refused, no family made`, r.status >= 400 && !j.childPageKey && /Please type your own name/.test(JSON.stringify(j)), { status: r.status, made: !!j.childPageKey });
  }
} catch (e) { ok("RUN", "the run finished", false, String(e?.stack ?? e)); }
finally {
  closeBrowser();
  for (const k of keys) try { cx("run", "families:remove", JSON.stringify({ childPageKey: k })); } catch { console.log("FAIL could not remove a test family"); }
  const after = famCount(); ok("CLEAN", `family count back to ${famBefore}`, after === famBefore, after);
}
const f = results.filter(r => !r.pass); console.log(`passed ${results.length - f.length} / ${results.length}`); process.exit(f.length ? 1 : 0);
