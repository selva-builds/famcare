// Makes a made-up family on the TEST copy with a few readings, pictures its private page on the local site, checks the
// "Test page" banner is gone, then removes the family. The key never goes into a file name or the output.
// node qa/tools/page-shot.mjs <outdir> [widths]   (needs the site on http://localhost:4322)
import { spawn, execFileSync } from "node:child_process"; import { createHmac } from "node:crypto";
const [, , out, ws = "390,1280"] = process.argv;
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const secret = cx("env", "get", "WHATSAPP_APP_SECRET"), U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239";
const { readUpdate } = await import("/Users/selva/famcare/convex/telegramFormat.ts"); const { fingerprint } = await import("/Users/selva/famcare/convex/whatsappFormat.ts"); const { say } = await import("/Users/selva/famcare/src/messages.ts");
let n = 0; const from = "910041" + String(Date.now()).slice(-7), wait = (ms = 1200) => new Promise(r => setTimeout(r, ms));
const post = async msg => { const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: NUM }, messages: [{ id: `qp-${Date.now()}-${n++}`, from, timestamp: String(Math.floor(Date.now() / 1000)), ...msg }] } }] }] }); await fetch(U + "/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } }); await wait(); };
const text = t => post({ type: "text", text: { body: t } }), tap = (t, q, i = 0) => post({ type: "interactive", interactive: { type: "button_reply", button_reply: { id: fingerprint(q) + "-" + i, title: t } } });
const r = await (await fetch(U + "/invite", { method: "POST", headers: { Origin: "http://localhost:4322", "Content-Type": "application/json" }, body: JSON.stringify({ child: "Asha", parents: [{ parent: "Mom", age: "64", bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", lang: "en" }] }) })).json();
const key = r.childPageKey;
try {
  await text(readUpdate({ update_id: 1, message: { message_id: 1, chat: { id: 1, type: "private" }, date: 1, text: "/start " + new URL(r.parents[0].telegramLink).searchParams.get("start") } }).text);
  for (const t of ["I agree", "I agree", "Yes, that's right", "Hypertension", "No"]) await text(t);
  for (const [t, d] of [["BP 128/78 yesterday", "yesterday"], ["BP 136/86", ""], ["sugar 112 before food", ""]]) { await text(t); await text("Yes"); }
  await text("Not booked yet");
  const js = `var qa_page_picture_for_the_famcare_regression_run_of_27_december_2026_x=1;(async()=>{history.replaceState(null,"","#${key}");document.dispatchEvent(new Event("DOMContentLoaded"));for(let i=0;i<60&&!document.querySelector("#family h1");i++)await new Promise(r=>setTimeout(r,150));await new Promise(r=>setTimeout(r,600));const t=document.body.innerText;return {banner:/Test page|Made-up readings only/i.test(t),h1:document.querySelector("h1")?.textContent,illus:!!document.querySelector(".illus"),keyInAddress:location.href.includes("${key}")}})()`;
  for (const w of ws.split(",")) {
    const res = await new Promise(rs => { let b = ""; const p = spawn("node", ["qa/tools/screens.mjs", out, w, "http://localhost:4322/live.html::" + js]); p.stdout.on("data", d => b += d); p.stderr.on("data", d => b += d); p.on("exit", () => rs(b)); });
    console.log(res.replace(/[0-9a-f]{64}/g, "(hidden)").trim());
  }
} finally { cx("run", "families:remove", JSON.stringify({ childPageKey: key })); console.log("made-up family removed"); }
