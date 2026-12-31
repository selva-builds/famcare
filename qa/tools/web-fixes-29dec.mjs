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
  // ---------- 9. PAGE-NOKEY ----------
  for (const [id, path] of [["W9-01", "live.html"], ["W9-02", "live.html#"], ["W9-03", "live.html#abc"], ["W9-04", "live.html#" + "0".repeat(64)]]) {
    const t = await tab(path, 390); const x = await t.text();
    ok(id, `'${path.replace(/0{64}/, "(64 zeros)")}': 'This link doesn't work… It may be incomplete', not the connection message`, /This link doesn.t work/.test(x) && /incomplete/.test(x) && !/connection problem/.test(x), x.slice(0, 200));
    if (id === "W9-01") await t.shot("w9-nokey"); await t.close();
  }
  // ---------- 11. Your name check, page side ----------
  let t = await tab("add.html", 390);
  const base = { "p0-bp": "yes", "p0-diabetes": "no", "p0-lang": "en" };
  for (const [id, child, parent, want] of [["W11-01", "Mom", "Mom", "Mom"], ["W11-02", "amma", "Mom", "Mom"], ["W11-03", "Meena", "Meena", "Meena"], ["W11-04", "Dad", "Mom", "Mom"], ["W11-05", " Mother ", "Amma", "Amma"]]) {
    await t.go("add.html"); const before = invites(t);
    let bad = await fillAdd(t, { child, who: "mom" }); await sleep(100); bad ||= await fillAdd(t, { "p0-parent": parent, ...base });
    await t.ev(`document.querySelector("#add form").requestSubmit()`); await sleep(1200);
    const e = await childErr(t), done = await t.ev(`!!document.querySelector(".done")`);
    ok(id, `child '${child}', parent '${parent}': refused on the page with 'Please type your own name. ${want} will see it in the chat.', nothing sent`, !bad && !done && e.includes(`Please type your own name. ${want} will see it in the chat.`) && invites(t) === before, { bad, e, done, sent: invites(t) - before });
    if (id === "W11-01") await t.shot("w11-name-refused");
  }
  // Two parents, child "Dad"
  await t.go("add.html"); { const before = invites(t);
    await fillAdd(t, { child: "Dad", who: "both" }); await sleep(150);
    await fillAdd(t, { "p0-parent": "Mom", ...base, "p1-parent": "Dad", "p1-bp": "no", "p1-diabetes": "no", "p1-lang": "en" });
    await t.ev(`document.querySelector("#add form").requestSubmit()`); await sleep(1200);
    const e = await childErr(t); ok("W11-06", "Mom and Dad, child 'Dad': refused on the page, nothing sent", /Please type your own name/.test(e) && invites(t) === before, e); info("two-parent message:", e); }
  await t.close();
  // Server side, bypassing the page
  for (const [id, child, parents] of [["W11-10", "Mom", [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }]], ["W11-11", "Amma", [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }]], ["W11-12", "Meena", [{ parent: "meena", bp: "yes", diabetes: "no", lang: "en" }]], ["W11-13", "Dad", [{ parent: "Mom", bp: "yes", diabetes: "no", lang: "en" }, { parent: "Dad", bp: "no", diabetes: "no", lang: "en" }]]]) {
    const r = await fetch(U + "/invite", { method: "POST", headers: { Origin: "http://localhost:4322", "Content-Type": "application/json" }, body: JSON.stringify({ child, parents }) });
    const b = await r.json().catch(() => ({})); if (b.childPageKey) keys.push(b.childPageKey);
    ok(id, `server: child '${child}' refused (no family made)`, r.status >= 400 && !b.childPageKey && /Please type your own name/.test(JSON.stringify(b)), { status: r.status, b: { ...b, childPageKey: b.childPageKey ? "(made!)" : undefined } });
  }
  ok("W11-14", "no family was made by the refused names", famCount() === famBefore, famCount());

  // ---------- 12 before adding: fresh visitor, signed-up visitor ----------
  t = await tab("index.html", 1280);
  let btns = await t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim()+" -> "+a.getAttribute("href"))`);
  ok("W12-01", "fresh visitor: home buttons say 'Sign up' -> signup.html", btns.filter(b => /signup\.html/.test(b)).length === 3 && !btns.some(b => /private page/.test(b)), btns);
  await t.go("signup.html"); await t.ev(`(()=>{const f=document.querySelector("form");f.elements.yourname.value="Asha";f.elements.yourphone.value="9840012345";f.querySelectorAll("input[type=checkbox]").forEach(c=>c.checked=true);f.requestSubmit()})()`); await sleep(2000);
  const su = await t.text(); ok("W12-02", "sign-up (saving faked inside the page): thank-you screen", /Next, add your parent|Thank you/i.test(su), su.slice(0, 200));
  await t.go("index.html"); btns = await t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim()+" -> "+a.getAttribute("href"))`);
  ok("W12-03", "signed up, no parent added: buttons still say 'Sign up' (31 Dec: only a saved page skips sign-up)", btns.filter(b => b === "Sign up -> signup.html").length === 3, btns);
  await t.go("add.html"); let nh = await t.ev(`(()=>{const a=[...document.querySelectorAll("a")].find(a=>/Sign up first/.test(a.textContent));return a?a.textContent+" -> "+a.getAttribute("href"):"none"})()`);
  ok("W12-04", "signed up: add.html shows 'New here? Sign up first' -> signup.html", /Sign up first -> signup\.html/.test(nh) && /New here\?/.test(await t.text()), nh);
  await t.close();

  // ---------- 10 + 11 + 12: add Mom in a browser WITHOUT AbortSignal.timeout ----------
  t = await tab("add.html", 390, { oldChrome: true });
  ok("W10-01", "the test browser really has no AbortSignal.timeout before the page's scripts", await t.ev("window.__noTimeout") === true, await t.ev("window.__noTimeout"));
  ok("W10-02", "after core.js, AbortSignal.timeout exists again (filled in)", await t.ev("typeof AbortSignal.timeout") === "function", await t.ev("typeof AbortSignal.timeout"));
  await fillAdd(t, { child: "Asha", who: "mom" }); await sleep(100); await fillAdd(t, { "p0-parent": "Mom", "p0-age": "64", "p0-bp": "yes", "p0-diabetes": "yes", "p0-lang": "en" });
  const madeIt = await submit(t); const k1 = await pageKey(t); if (k1) keys.push(k1);
  ok("W10-03", "with no AbortSignal.timeout, Add your parent still makes the invitation", madeIt && !!k1, { madeIt, errs: t.errs });
  const ready = await t.text();
  ok("W11-20", "ready screen: 'Mom needs the Telegram app first. If Mom doesn’t have it, they install it from the Play Store or App Store and sign in with their number.'", ready.includes("Mom needs the Telegram app first.") && ready.includes("If Mom doesn’t have it, they install it from the Play Store or App Store and sign in with their number."), ready.slice(0, 600));
  ok("W11-21", "ready screen: 'We can’t find it again for you. We’ve also kept it on this phone…'", ready.includes("We can’t find it again for you. We’ve also kept it on this phone, so coming back to FamCare here opens it."), ready.slice(0, 900));
  const wa = await t.ev(`decodeURIComponent((document.querySelector('a[href^="https://wa.me/"]')?.href||"").split("text=")[1]||"")`);
  ok("W11-22", "WhatsApp message: 'Hi Mom,' … 'First, install Telegram if you don’t have it: https://telegram.org/dl' … then the link", /^Hi Mom,/.test(wa) && wa.includes("First, install Telegram if you don’t have it: https://telegram.org/dl") && /Then tap this link, and tap Start: https:\/\/telegram\.me\//.test(wa) && wa.indexOf("telegram.org/dl") < wa.indexOf("telegram.me/"), hide(wa));
  const stored = await t.ev(`localStorage.getItem("famcare-page")`), shown = await t.ev(`document.querySelector("#pg").textContent.trim()`);
  ok("W11-23", "the private page link is kept on this device (localStorage 'famcare-page' = the link shown)", !!stored && stored === shown && /\/live\.html#[0-9a-f]{64}$/.test(stored), { same: stored === shown, form: hide(stored ?? "none") });
  ok("W10-04", "no page errors in the old-Chrome add flow", t.errs.length === 0, t.errs);
  await t.shot("w11-ready"); await t.close();
  t = await tab(shown, 390, { oldChrome: true }); const lp = await t.text();
  ok("W10-05", "with no AbortSignal.timeout, the private page loads (not the connection message)", !/connection problem/.test(lp) && !/doesn.t work/.test(lp) && /Mom/.test(lp), lp.slice(0, 300));
  ok("W10-06", "no page errors on the private page in old Chrome", t.errs.length === 0, t.errs); await t.shot("w10-live-oldchrome"); await t.close();
  t = await tab("signup.html", 390, { oldChrome: true }); await t.ev(`(()=>{const f=document.querySelector("form");f.elements.yourname.value="Asha";f.elements.yourphone.value="9840012345";f.querySelectorAll("input[type=checkbox]").forEach(c=>c.checked=true);f.requestSubmit()})()`); await sleep(2000);
  const su2 = await t.text(); ok("W10-07", "with no AbortSignal.timeout, sign-up still finishes (saving faked)", /Next, add your parent|Thank you/i.test(su2) && t.errs.length === 0, { text: su2.slice(0, 200), errs: t.errs }); await t.close();

  // ---------- 12 after adding: every page ----------
  for (const w of [390, 1280]) {
    t = await tab("index.html", w);
    btns = await t.ev(`[...document.querySelectorAll("a")].filter(a=>/Sign up|Add your parent|private page/i.test(a.textContent)).map(a=>a.textContent.trim()+" -> "+(a.getAttribute("href")===localStorage.getItem("famcare-page")?"(my page)":a.getAttribute("href")))`);
    ok("W12-10-" + w, `after adding, home (${w}px): every Sign up button is 'Open my private page' -> my page`, btns.filter(b => b === "Open my private page -> (my page)").length === 3 && !btns.some(b => /^Sign up -> /.test(b)), btns);
    info(`home links after adding (${w}):`, JSON.stringify(btns)); if (w === 390) await t.shot("w12-home-after");
    await t.close();
  }
  t = await tab("sample.html", 390);
  btns = await t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim()+" -> "+(a.getAttribute("href")===localStorage.getItem("famcare-page")?"(my page)":a.getAttribute("href")))`);
  ok("W12-11", "sample page: next-step button is 'Open my private page' -> my page", btns.includes("Open my private page -> (my page)"), btns); await t.close();
  t = await tab("invite.html", 390);
  btns = await t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim()+" -> "+(a.getAttribute("href")===localStorage.getItem("famcare-page")?"(my page)":a.getAttribute("href")))`);
  info("invite.html buttons after adding:", JSON.stringify(btns)); await t.close();
  t = await tab("add.html", 390); nh = await t.ev(`(()=>{const a=[...document.querySelectorAll("a")].find(a=>/Sign up first/.test(a.textContent));return a?a.textContent+" -> "+a.getAttribute("href"):"none"})()`);
  ok("W12-12", "after adding: add.html 'New here? Sign up first' still -> signup.html", /Sign up first -> signup\.html/.test(nh), nh);
  info("add.html after adding shows the form again:", await t.ev(`!!document.querySelector("#add form")`)); await t.close();
  t = await tab("index.html", 390);
  await t.ev(`[...document.querySelectorAll("a.btn")].find(a=>/private page/.test(a.textContent)).click()`); await sleep(1500);
  // Wait until the page has filled in (a local server may also drop ".html" from the address).
  let op = ""; for (let i = 0; i < 40; i++) { op = (await t.text()) ?? ""; if (/Mom|doesn.t work|connection problem/.test(op)) break; await sleep(250); }
  const opened = await t.ev("location.pathname");
  ok("W12-13", "tapping 'Open my private page' opens the right page (live.html, loads Mom)", /\/live(\.html)?$/.test(opened) && /Mom/.test(op) && !/doesn.t work|connection problem/.test(op), opened + " " + op.slice(0, 200));
  ok("W12-14", "the key is taken out of the address bar after opening", !/[0-9a-f]{64}/.test(await t.ev("location.href")), "key still in the address");
  await t.shot("w12-opened"); await t.close();
  // A tampered value is ignored
  t = await tab("index.html", 390); await t.ev(`localStorage.setItem("famcare-page","javascript:alert(1)")`); await t.go("index.html");
  btns = await t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim()+" -> "+a.getAttribute("href"))`);
  ok("W12-15", "a bad stored value ('javascript:…') is ignored: buttons fall back to 'Sign up'", btns.filter(b => b === "Sign up -> signup.html").length === 3, btns);
  await t.ev(`localStorage.setItem("famcare-page","https://elsewhere.example/live.html#${"a".repeat(64)}")`); await t.go("index.html");
  btns = await t.ev(`[...document.querySelectorAll("a.btn")].map(a=>a.textContent.trim()+" -> "+a.getAttribute("href").replace(/#.*/,"#…"))`);
  info("a stored link to another website is used as-is:", JSON.stringify(btns)); await t.close();
} catch (e) { ok("RUN", "the run finished", false, String(e?.stack ?? e)); }
finally {
  closeBrowser();
  for (const k of keys) try { cx("run", "families:remove", JSON.stringify({ childPageKey: k })); } catch { console.log("FAIL could not remove a test family"); }
  const after = famCount(); ok("CLEAN", `family count back to ${famBefore}`, after === famBefore, after);
}
const f = results.filter(r => !r.pass); console.log(`passed ${results.length - f.length} / ${results.length}`); process.exit(f.length ? 1 : 0);
