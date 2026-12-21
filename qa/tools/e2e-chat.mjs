// Sends signed, WhatsApp-style requests to the development copy. Secrets are read here and never printed.
import { execFileSync } from "node:child_process"; import { createHmac } from "node:crypto";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const secret = cx("env", "get", "WHATSAPP_APP_SECRET"), U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239", from = "9100000" + String(Date.now()).slice(-6);
const inv = JSON.parse(cx("run", "families:invite", '{"parent":"Mom","child":"Asha"}')); let n = 0;
const { fingerprint } = await import("/Users/selva/famcare/convex/whatsappFormat.ts"); const { say } = await import("/Users/selva/famcare/src/messages.ts");
async function post(msg, { id = `t${Date.now()}-${n++}`, sig } = {}) {
  const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: NUM }, messages: [{ id, from, timestamp: String(Math.floor(Date.now() / 1000)), ...msg }] } }] }] });
  return (await fetch(U + "/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": sig ?? "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } })).status;
}
const text = (t, o) => post({ type: "text", text: { body: t } }, o), tap = (t, q) => post({ type: "interactive", interactive: { type: "button_reply", button_reply: { id: fingerprint(q) + "-0", title: t } } });
const page = async (key = inv.childPageKey, Origin = "http://localhost:4330") => { const r = await fetch(U + "/family", { method: "POST", headers: { Origin, Authorization: "Bearer " + key } }); return { status: r.status, ...(r.status === 200 ? await r.json() : {}) }; };
const ok = (name, pass) => console.log(pass ? "ok  " : "FAIL", name);
ok("wrong signature refused", await text("Hi", { sig: "sha256=" + "0".repeat(64) }) === 403);
await text("Hi"); ok("no invitation: nothing kept", !cx("data", "chats").includes(from));
ok("page waits for consent", (await page()).view === "consent");
await text(inv.messageForParentToSend); for (const t of ["I agree", "I agree", "Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64"]) await text(t);
ok("page waits for first reading", (await page()).view === "first");
await text("BP 128/78"); await text("BP 138/88"); await tap("Yes", say.confirm("BP 128/78").text); ok("tap on the older question saves nothing", !(await page()).readings?.length);
await tap("Yes", say.confirm("BP 138/88").text); let v = await page(); ok("the right reading is saved", v.readings?.length === 1 && v.readings[0].shown === "138/88" && /Above target/.test(v.readings[0].result));
await text("28 Dec"); await text("yes"); ok("visit date", /12-28$/.test((await page()).visit?.date ?? ""));
await text("sugar 62", { id: "same" + from }); await text("sugar 62", { id: "same" + from }); v = await page(); ok("low sugar: child told once, number not confirmed", v.notes.filter(x => x.level === "now").length === 1 && v.notes[0].confirmed === false);
ok("wrong key refused", (await page("0".repeat(64))).status === 401); ok("other websites refused", (await page(inv.childPageKey, "https://evil.example")).status === 403);
ok("no real code or key stored", !(cx("data", "families").includes(inv.childPageKey)));
await text("heart attack"); ok("108 reaches the page as act now", (await page()).notes.some(x => /very unwell/.test(x.text)));
await new Promise(r => setTimeout(r, 2500)); ok("failed sending shows on the page once", (await page()).notes.filter(x => /may not have reached/.test(x.text)).length === 1);
await text("STOP"); v = await page(); ok("after STOP the page shows nothing", v.view === "stopped" && !v.readings);
await text("Delete my readings"); await text("Yes, delete"); const fam = cx("data", "families"), hash = (await import("node:crypto")).createHash("sha256").update(inv.childPageKey).digest("hex");
ok("deleted: page has nothing", (v = await page()).view === "stopped" && !v.readings);
cx("run", "families:remove", JSON.stringify({ childPageKey: inv.childPageKey })); ok("family fully removed", (await page()).status === 401 && !cx("data", "families").includes(hash) && !cx("data", "chats").includes(from));
