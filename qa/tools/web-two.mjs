// Browser checks for "Add your parent" (both parents), the shared child's page and the Sign up -> Add your parent swap.
// Uses the locally built site (http://localhost:4322) and the TEST copy. Every family made here is removed at the end.
// Sign-up saving is faked inside the page (window.fetch), so nothing reaches the live database.
// Codes and keys are never printed; they are blanked on screen before any picture.
// Run from ~/famcare:  node qa/tools/web-two.mjs <picture folder>
import { spawn, execFileSync } from "node:child_process"; import { tmpdir } from "node:os"; import { writeFileSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs"; import { createHmac } from "node:crypto";
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const SITE = "http://localhost:4322", U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const ACCESS = readFileSync("/Users/selva/famcare/.env.access", "utf8").match(/FAMILY_ACCESS_CODES=([^\s,]+)/)[1];
const secret = cx("env", "get", "WHATSAPP_APP_SECRET");
const results = []; const ok = (id, name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "ok  " : "FAIL"} ${id} ${name}${pass ? "" : "  -> " + String(JSON.stringify(detail)).replace(/[0-9a-f]{64}/g, "(key)").replace(/start=[A-Z0-9]{8}/g, "start=(code)").slice(0, 400)}`); };
const info = (...a) => console.log("     ", ...a);
const keys = [];

const prof = mkdtempSync(tmpdir() + "/qa-chrome-");
const ch = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + prof, "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((r, j) => { let b = ""; ch.stderr.on("data", d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) r(m[0]); }); ch.on("exit", () => j(new Error("chrome exit"))); });
const sock = new WebSocket(wsUrl); await new Promise(r => sock.onopen = r); let id = 0; const p = {}, on = {};
sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { p[m.id]?.(m.error ? { err: m.error } : m.result); delete p[m.id]; } else on[m.sessionId]?.(m); };
const send = (method, params = {}, sessionId) => new Promise(r => { p[++id] = r; sock.send(JSON.stringify({ id, method, params, sessionId })); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function tab(path, w, { fakeSignup = false } = {}) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" }), { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  const errs = []; let loaded; on[s] = m => { if (m.method === "Runtime.exceptionThrown") errs.push(m.params.exceptionDetails.exception?.description ?? "error"); if (m.method === "Page.loadEventFired") loaded?.(); };
  for (const m of ["Page.enable", "Runtime.enable"]) await send(m, {}, s);
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: w < 700 ? 800 : 900, deviceScaleFactor: 1, mobile: w < 700 }, s);
  // Safety: any request to the live database is answered inside the page and never sent.
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(()=>{const f=window.fetch;window.fetch=(u,o)=>String(u).includes("fastidious-newt-945")?Promise.resolve(new Response(JSON.stringify({phone:"+91 98765 43210"}),{status:${fakeSignup ? 200 : 503},headers:{"Content-Type":"application/json"}})):f(u,o)})()` }, s);
  const t = {
    s, errs,
    go: async url => { const l = new Promise(r => loaded = r); await send("Page.navigate", { url: url.startsWith("http") ? url : SITE + "/" + url }, s); await l; await t.ev("document.fonts.ready.then(()=>1)"); await sleep(300); },
    ev: async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }, s); if (r.exceptionDetails) errs.push("EV " + (r.exceptionDetails.exception?.description ?? "")); return r.result?.value; },
    key: async k => { const K = { Tab: [9, "Tab", ""], Enter: [13, "Enter", "\r"], ArrowDown: [40, "ArrowDown", ""], Space: [32, " ", " "], ShiftTab: [9, "Tab", ""] }[k]; const mod = k === "ShiftTab" ? 8 : 0;
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: K[1], code: K[1] === " " ? "Space" : K[1], windowsVirtualKeyCode: K[0], modifiers: mod, ...(K[2] ? { text: K[2] } : {}) }, s);
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: K[1], code: K[1] === " " ? "Space" : K[1], windowsVirtualKeyCode: K[0], modifiers: mod }, s); await sleep(60); },
    shot: async name => { await t.ev(`(()=>{const a=document.getElementById("access");if(a&&a.value){a.type="password";a.value="(hidden)"}})()`); await t.ev(`document.querySelectorAll("code").forEach(c=>c.textContent=c.textContent.replace(/start=[A-Z0-9]{8}/g,"start=(code)").replace(/#[A-Za-z0-9_-]{20,}/g,"#(private key)"))`);
      const H = await t.ev("document.documentElement.scrollHeight"); const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(H, 16000), scale: 1 } }, s); if (r.data) writeFileSync(`${out}/${name}_${w}.png`, Buffer.from(r.data, "base64")); },
    overflow: () => t.ev("document.documentElement.scrollWidth>innerWidth"),
    close: () => send("Target.closeTarget", { targetId }),
  };
  await t.go(path); return t;
}
// Fills the form through the page, like a person would (clicks on radios fire change events).
const val = (name, v) => `(()=>{const f=document.querySelector("form"),rs=[...f.querySelectorAll('input[type=radio][name="${name}"]')],el=f.querySelector('input[name="${name}"]');if(rs.length){rs.find(r=>r.value===${JSON.stringify(v)}).click();return 1}if(!el)return "missing";el.value=${JSON.stringify(v)};el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));return 1})()`;
const fill = async (t, o) => { for (const [k, v] of Object.entries(o)) await t.ev(val(k, v)); };
const read = (t, names) => t.ev(`(()=>{const f=document.querySelector("form"),o={};for(const n of ${JSON.stringify(names)}){const rs=[...f.querySelectorAll('input[type=radio][name="'+n+'"]')],el=f.querySelector('input[name="'+n+'"]');o[n]=rs.length?(rs.find(r=>r.checked)?.value??""):el?el.value:"(none)"}return o})()`);
const MOM = { "p0-phone": "98765 43210", "p0-age": "64", "p0-bp": "yes", "p0-diabetes": "yes", "p0-diabetesType": "2", "p0-insulin": "no", "p0-lang": "en" };
const DAD = { "p1-bp": "check", "p1-diabetes": "no", "p1-lang": "en" };
let post_n = 0;
const wa = async (from, t) => { const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: NUM }, messages: [{ id: `w${Date.now()}-${post_n++}`, from, timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: t } }] } }] }] }); await fetch(U + "/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } }); };

try {
  // ---------- Form: fresh, at both widths ----------
  for (const w of [390, 1280]) { const t = await tab("add.html", w); ok("WEB-001", `add.html opens at ${w}px with no errors or sideways scroll`, !t.errs.length && !(await t.overflow()), t.errs); await t.shot("01-add-fresh"); await t.close(); }

  // ---------- Switching choices keeps typed answers ----------
  { const t = await tab("add.html", 1280);
    await fill(t, { child: "Asha", who: "mom", ...MOM });
    ok("WEB-002", "Diabetes Yes shows type and insulin questions", await t.ev(`!document.querySelector('.parent[data-i="0"] .ifdiab').hidden`));
    await fill(t, { who: "both" });
    const kept = await read(t, ["p0-parent", "p0-phone", "p0-age", "p0-bp", "p0-diabetes", "p0-diabetesType", "p0-insulin", "p1-parent", "child"]);
    ok("WEB-003", "Mom only -> Both: Mom's typed answers kept, Dad block added with 'Dad'", kept["p0-phone"] === "98765 43210" && kept["p0-age"] === "64" && kept["p0-diabetesType"] === "2" && kept["p0-insulin"] === "no" && kept["p1-parent"] === "Dad" && kept.child === "Asha", kept);
    ok("WEB-004", "Both: headings read Mom and Dad; button says invitations", JSON.stringify(await t.ev(`[...document.querySelectorAll(".parent legend h2")].map(h=>h.textContent)`)) === '["Mom","Dad"]' && /invitations/.test(await t.ev(`document.querySelector("button[type=submit]").textContent`)));
    await fill(t, { "p1-phone": "91234 56780", ...DAD });
    await t.shot("02-add-both-filled");
    await fill(t, { who: "dad" });
    const dadOnly = await read(t, ["p0-parent", "p0-phone", "p0-age", "p0-bp", "p0-diabetes"]);
    info("after Both -> Dad only, the one block shows:", JSON.stringify(dadOnly));
    ok("WEB-005", "Both -> Dad only: the block shows Dad's name and Dad's answers", dadOnly["p0-parent"] === "Dad" && dadOnly["p0-phone"] === "91234 56780" && dadOnly["p0-diabetes"] === "no", dadOnly);
    await t.shot("03-add-switched-to-dad-only");
    await fill(t, { who: "both" });
    const back = await read(t, ["p0-parent", "p0-phone", "p1-parent", "p1-phone", "p1-diabetes"]);
    info("after Dad only -> Both again:", JSON.stringify(back));
    ok("WEB-006", "Dad only -> Both: Dad's answers still there", back["p1-phone"] === "91234 56780" && back["p1-diabetes"] === "no", back);
    await t.close(); }
  { const t = await tab("add.html", 1280);
    await fill(t, { child: "Asha", who: "mom", ...MOM }); await fill(t, { who: "dad" });
    const r = await read(t, ["p0-parent", "p0-phone", "p0-age"]);
    info("after Mom only -> Dad only:", JSON.stringify(r));
    ok("WEB-007", "Mom only -> Dad only: block does not keep Mom's name and number under Dad", r["p0-parent"] === "Dad" && r["p0-phone"] !== "98765 43210", r);
    await t.close(); }

  // ---------- Empty submit ----------
  { const t = await tab("add.html", 390);
    await t.ev(`document.querySelector("button[type=submit]").click()`); await sleep(200);
    const e = await t.ev(`({focus:document.activeElement.id||document.activeElement.name, errs:[...document.querySelectorAll(".err")].map(x=>x.textContent).filter(Boolean)})`);
    ok("WEB-008", "empty submit: says what is missing and moves to the first field", e.focus === "child" && e.errs.length >= 2, e);
    await fill(t, { access: "x", child: "Asha", who: "both" }); await t.ev(`document.querySelector("button[type=submit]").click()`); await sleep(200);
    const e2 = await t.ev(`({focus:document.activeElement.name, errs:[...document.querySelectorAll(".err")].map(x=>x.id+":"+x.textContent).filter(x=>!x.endsWith(":"))})`);
    ok("WEB-009", "both chosen, nothing answered: errors under each parent, focus on Mom's first question", e2.focus === "p0-bp" && e2.errs.some(x => x.startsWith("p1-")), e2);
    await t.shot("04-add-empty-errors"); await t.close(); }

  // ---------- Server refusals shown in the browser (real test server; nothing saved) ----------
  for (const [cid, name, extra, field] of [["WEB-010", "Mom's phone 12345", { "p0-phone": "12345" }, "p0-phone"], ["WEB-011", "Mom's age 'sixty'", { "p0-age": "sixty" }, "p0-age"], ["WEB-012", "both called Mom", { "p1-parent": "Mom" }, "p1-parent"], ["WEB-013", "Dad's phone 9 digits", { "p1-phone": "987654321" }, "p1-phone"]]) {
    const t = await tab("add.html", 390);
    await fill(t, { access: ACCESS, child: "Asha", who: "both", ...MOM, ...DAD, ...extra });
    await t.ev(`document.querySelector("button[type=submit]").click()`); await sleep(5000);
    const r = await t.ev(`({form:document.querySelector(".formerr")?.textContent, field:document.getElementById("${field}-e")?.textContent, focus:document.activeElement.name||document.activeElement.id, done:!!document.querySelector(".done")})`);
    info(name, "->", JSON.stringify(r));
    ok(cid, `refused ${name}: message shown next to that field`, !r.done && !!r.field && !/couldn.t reach/i.test(r.form ?? ""), r);
    await t.shot(`05-${cid}-refused`); await t.close();
  }

  // ---------- Keyboard ----------
  { const t = await tab("add.html", 1280);
    await t.ev(`document.querySelector('input[name="child"]').focus()`);
    await t.key("Tab");
    const f1 = await t.ev(`document.activeElement.name+"="+document.activeElement.value`);
    await t.key("ArrowDown"); await t.key("ArrowDown");
    const st = await t.ev(`({who:document.querySelector("form").elements.who.value, blocks:document.querySelectorAll(".parent").length, focus:document.activeElement.name+"="+document.activeElement.value})`);
    ok("WEB-014", "keyboard: Tab reaches 'Who are you adding?', arrow keys pick Both, both blocks appear, focus stays", f1.startsWith("who=") && st.who === "both" && st.blocks === 2 && st.focus === "who=both", { f1, st });
    const stops = []; for (let i = 0; i < 40; i++) { await t.key("Tab"); stops.push(await t.ev(`document.activeElement.name||document.activeElement.id||document.activeElement.tagName`)); }
    const want = ["p0-parent", "p0-phone", "p0-age", "p0-bp", "p0-diabetes", "p0-lang", "p1-parent", "p1-phone", "p1-age", "p1-bp", "p1-diabetes", "p1-lang"];
    const idx = want.map(x => stops.indexOf(x));
    ok("WEB-015", "keyboard: every field reachable with Tab, in order Mom then Dad", idx.every((x, i) => x >= 0 && (i === 0 || x > idx[i - 1])), stops.join(" "));
    await t.ev(`document.querySelector('input[name="p0-diabetes"][value="yes"]').focus()`); await t.key("Space");
    ok("WEB-017", "kidney/heart question is no longer on the form (asked in the chat instead)", await t.ev(`!document.querySelector('[name$="kidneyHeart"]') && !/kidney/i.test(document.querySelector("form").innerText)`));
    ok("WEB-016", "keyboard: Space on diabetes Yes shows type and insulin", await t.ev(`!document.querySelector('.parent[data-i="0"] .ifdiab').hidden`));
    await t.close(); }

  // ---------- Success, both parents, at 390px ----------
  let pageUrl, links;
  { const t = await tab("add.html", 390);
    await fill(t, { access: ACCESS, child: "Asha", who: "both", ...MOM, ...DAD });
    await t.ev(`document.querySelector("button[type=submit]").click()`); await sleep(6000);
    const d = await t.ev(`({h:document.querySelector(".done h2")?.textContent, focus:document.activeElement.className, steps:[...document.querySelectorAll(".steps h3")].map(x=>x.textContent), copies:document.querySelectorAll("[data-copy]").length, wa:[...document.querySelectorAll('a[href^="https://wa.me"]')].map(a=>decodeURIComponent(a.href.split("text=")[1])), tg:[...document.querySelectorAll("code[id^=tg]")].map(c=>c.textContent), pg:document.getElementById("pg")?.textContent, aside:document.querySelector(".aside")?.textContent})`);
    pageUrl = d.pg; links = d.tg; if (d.pg) keys.push(d.pg.split("#")[1]);
    ok("WEB-020", "both: done screen has 2 parent links + 1 private page, each with Copy; 2 Send on WhatsApp", d.h === "Your invitations are ready" && d.copies === 3 && d.wa.length === 2 && d.tg.length === 2 && !!d.pg, { ...d, tg: "(hidden)", pg: "(hidden)", wa: d.wa?.length });
    ok("WEB-021", "WhatsApp text names the right parent and carries that parent's own link", d.wa.length === 2 && d.wa[0].startsWith("Hi Mom,") && d.wa[0].includes(d.tg[0]) && d.wa[1].startsWith("Hi Dad,") && d.wa[1].includes(d.tg[1]));
    ok("WEB-022", "private page link points to live.html on this site", /^http:\/\/localhost:4322\/live\.html#/.test(d.pg ?? ""));
    ok("WEB-023", "keyboard: focus moves to the result", d.focus === "done");
    info("done headings:", JSON.stringify(d.steps), "| aside:", d.aside);
    info("WhatsApp text sample:", d.wa[0]?.replace(/start=[A-Z0-9]{8}/, "start=(code)"));
    for (const word of ["healthy", "normal", "safe", "danger", "crisis", "Amma"]) if (new RegExp(`\\b${word}\\b`, "i").test(JSON.stringify(d))) ok("WORD-001", `done screen avoids '${word}'`, false);
    ok("WEB-024", "no sideways scroll on the done screen at 390px", !(await t.overflow()));
    await t.shot("06-add-done-both"); await t.close(); }

  // ---------- Drive the two chats so the page has readings ----------
  if (links?.length === 2) {
    const fm = "9100003" + String(Date.now()).slice(-6), fd = "9100004" + String(Date.now()).slice(-6);
    const msg = l => `Hello FamCare, my invitation code is ${new URL(l).searchParams.get("start")}`;
    await wa(fm, msg(links[0])); await wa(fd, msg(links[1]));
    for (const x of ["I agree", "I agree", "Yes, that's right", "Hypertension", "No", "BP 128/78"]) await wa(fm, x); await sleep(1500); await wa(fm, "Yes");
    for (const x of ["I agree", "I agree", "Yes, that's right", "No", "70", "sugar 112 before food"]) await wa(fd, x); await sleep(1500); await wa(fd, "Yes");
    await sleep(3000);
  }

  // ---------- The shared page ----------
  if (pageUrl) for (const w of [1280, 390]) {
    const t = await tab(pageUrl, w); await sleep(2500);
    const m = await t.ev(`({tabs:[...document.querySelectorAll(".who button")].map(b=>b.textContent+":"+b.getAttribute("aria-pressed")), h1:document.querySelector("h1")?.textContent, call:document.querySelector('a[href^="tel:"]')?.getAttribute("href"), callText:document.querySelector('a[href^="tel:"]')?.textContent, typed:/Typed and confirmed/i.test(document.querySelector(".diary")?.innerText??""), hash:location.hash})`);
    ok("PAGE-030", `${w}px: Mom / Dad switch shown, Mom picked first`, JSON.stringify(m.tabs) === '["Mom:true","Dad:false"]', m.tabs);
    ok("PAGE-031", `${w}px: Mom's view shows her BP 128 and a 'Call Mom' button to +919876543210`, /Mom/.test(m.h1 ?? "") && /128/.test(m.h1 ?? "") && m.call === "tel:+919876543210" && /Call Mom/.test(m.callText ?? ""), m);
    ok("PAGE-032", `${w}px: 'Typed and confirmed' not repeated; key removed from the address bar`, !m.typed && m.hash === "", m);
    ok("PAGE-033", `${w}px: no sideways scroll, no page errors`, !(await t.overflow()) && !t.errs.length, t.errs);
    await t.shot("07-page-mom");
    // keyboard: Tab to the Dad button and press Enter
    await t.ev(`document.querySelector(".who button[data-i='0']").focus()`); await t.key("Tab"); await t.key("Enter"); await sleep(2500);
    const d = await t.ev(`({tabs:[...document.querySelectorAll(".who button")].map(b=>b.textContent+":"+b.getAttribute("aria-pressed")), h1:document.querySelector("h1")?.textContent, call:document.querySelector('a[href^="tel:"]')?.getAttribute("href")??null, focus:document.activeElement.tagName+"|"+document.activeElement.textContent.slice(0,20)})`);
    ok("PAGE-034", `${w}px: keyboard Tab+Enter switches to Dad; Dad's sugar 112 shows; no Call button (no number given)`, JSON.stringify(d.tabs) === '["Mom:false","Dad:true"]' && /Dad/.test(d.h1 ?? "") && /112/.test(d.h1 ?? "") && d.call === null, d);
    info(`${w}px focus after switching:`, d.focus);
    ok("PAGE-035", `${w}px: after switching, keyboard focus is not lost (stays on the switch)`, /BUTTON\|Dad/.test(d.focus), d.focus);
    await t.shot("08-page-dad"); await t.close();
  }

  // ---------- Sign up -> Add your parent swap ----------
  { const t = await tab("index.html", 1280, { fakeSignup: true });
    const before = await t.ev(`({signup:document.querySelectorAll('a[href="signup.html"]').length, add:document.querySelectorAll('a[href="add.html"]').length})`);
    info("index before sign-up:", JSON.stringify(before));
    await t.go("signup.html");
    await fill(t, { yourname: "Asha", yourphone: "98765 43210" }); await t.ev(`document.querySelector("form button").click()`); await sleep(800);
    const d = await t.ev(`({h:document.querySelector(".done h2")?.textContent, next:document.querySelector(".done h3")?.textContent, main:document.querySelector(".done .acts .btn:not(.line)")?.getAttribute("href"), mainText:document.querySelector(".done .acts .btn:not(.line)")?.textContent, ls:localStorage.getItem("famcare-signed-up")})`);
    ok("WEB-030", "thank-you screen: 'Next, add your parent' with Add your parent as the main button; remembered", d.h === "You’re signed up" && d.next === "Next, add your parent" && d.main === "add.html" && d.mainText === "Add your parent" && d.ls === "1", d);
    await t.shot("09-signup-thanks");
    // Since 29 Dec, a device that already added a parent keeps the private page link and shows "Open my private page".
    // This part checks the "signed up, no parent added yet" state, so that link is cleared first.
    await t.ev(`localStorage.removeItem("famcare-page")`);
    for (const pg of ["index.html", "invite.html", "sample.html", "signup.html"]) {
      await t.go(pg); await sleep(300);
      const c = await t.ev(`({signup:[...document.querySelectorAll('a[href="signup.html"],a[href="join.html"]')].map(a=>a.textContent.trim()), signText:[...document.querySelectorAll("a,button")].filter(a=>/^sign up$/i.test(a.textContent.trim())&&!a.closest("form")).length, add:document.querySelectorAll('a[href="add.html"]').length})`);
      ok("WEB-031", `${pg}: after sign-up, no 'Sign up' links left; 'Add your parent' present`, c.signup.length === 0 && c.signText === 0 && (pg === "signup.html" || c.add > 0), c);
      if (pg !== "signup.html") await t.shot(`10-after-signup-${pg.replace(".html", "")}`);
    }
    // invite page: walk to the end of a sample and look at the button there
    await t.go("invite.html");
    const inv = await t.ev(`(async()=>{const b=[...document.querySelectorAll("button,a")].map(x=>x.textContent.trim()); return b.slice(0,30)})()`);
    info("invite.html buttons:", JSON.stringify(inv));
    await t.go("sample.html");
    const s = await t.ev(`({section:document.querySelector("section.next h2")?.textContent, btn:document.querySelector("section.next a")?.textContent, typed:(document.querySelector(".diary").innerText.match(/Typed and confirmed/gi)||[]).length})`);
    ok("WEB-032", "sample page ends with 'See your own parent’s readings like this' -> Add your parent; no repeated 'Typed and confirmed'", s.section === "See your own parent’s readings like this" && s.btn === "Add your parent" && s.typed === 0, s);
    await t.ev(`localStorage.removeItem("famcare-signed-up")`); await t.go("sample.html");
    const s2 = await t.ev(`document.querySelector("section.next a")?.textContent`);
    ok("WEB-033", "not signed up: sample page's button says Sign up", s2 === "Sign up", s2);
    await t.close(); }
  for (const w of [390]) { const t = await tab("sample.html", w); await t.shot("11-sample"); ok("WEB-034", "sample at 390: no sideways scroll", !(await t.overflow())); await t.close(); }
} finally {
  for (const k of keys) try { cx("run", "families:remove", JSON.stringify({ childPageKey: k })); } catch { console.log("FAIL could not remove a test family"); }
  for (const k of keys) { const r = await fetch(U + "/family", { method: "POST", headers: { Origin: "https://famcareapp.vercel.app", Authorization: "Bearer " + k } }); ok("CLEAN", "test family removed", r.status === 401, r.status); }
  console.log(`\npassed ${results.filter(Boolean).length} / ${results.length}`);
  sock.close(); ch.kill();
}
