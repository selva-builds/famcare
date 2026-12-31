// 29 Dec: a removed family, then the same phone comes back. (Built from web-fixes-29dec.mjs.)
// 29 Dec website fixes on the locally built site (http://localhost:4322, posting to the TEST copy watchful-chameleon-507):
// PAGE-NOKEY, the AbortSignal.timeout fill-in (older Chrome), the "Your name" check (page and server), the new invitation wording,
// the private page link kept on this device, "Open my private page" buttons, and "New here? Sign up first".
// Sign-up saving is faked inside the page, so nothing reaches the live database. Every family made here is removed. Keys and codes never printed.
// Run from ~/famcare:  node qa/tools/web-fixes-29dec.mjs <picture folder>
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

const famBefore = famCount(); info("families on the test copy before:", famBefore);
try {
  await openBrowser();
  let t = await tab("add.html", 390);
  await fillAdd(t, { child: "Asha", who: "mom" }); await sleep(100); await fillAdd(t, { "p0-parent": "Mom", "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en" });
  const made = await submit(t); const k = await pageKey(t); if (k) keys.push(k); ok("OLD-01", "made a family from the page", made && !!k); await t.close();
  // The family is removed (as Selva did for the real user), then the person comes back on the same phone.
  cx("run", "families:remove", JSON.stringify({ childPageKey: k })); keys.length = 0;
  t = await tab("index.html", 390);
  const btns = await t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim())`); info("home buttons after the family was removed:", JSON.stringify(btns));
  await t.ev(`[...document.querySelectorAll("a.btn")].find(a=>/private page/.test(a.textContent))?.click()`); await sleep(4000);
  const x = await t.text(); info("what 'Open my private page' shows now:", x.slice(0, 220).replace(/\n+/g, " / "));
  const way = await t.ev(`[...document.querySelectorAll("a")].map(a=>a.textContent.trim()+" -> "+a.getAttribute("href"))`); info("links on that page:", JSON.stringify(way));
  ok("OLD-02", "after the family is removed, the page offers a way to add the parent again (not a dead end)", way.some(l => /add\.html|signup\.html/.test(l)), way);
  await t.shot("old-link-after-removal"); await t.close();
} catch (e) { ok("RUN", "the run finished", false, String(e?.stack ?? e)); }
finally {
  closeBrowser();
  for (const k of keys) try { cx("run", "families:remove", JSON.stringify({ childPageKey: k })); } catch { console.log("FAIL could not remove a test family"); }
  const after = famCount(); ok("CLEAN", `family count back to ${famBefore}`, after === famBefore, after);
}
const f = results.filter(r => !r.pass); console.log(`passed ${results.length - f.length} / ${results.length}`); process.exit(f.length ? 1 : 0);
