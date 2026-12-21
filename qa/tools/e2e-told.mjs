// Checks the child's answers end to end on the test copy. Made-up family. Secrets are read here and never printed.
import { execFileSync } from "node:child_process"; import { createHmac } from "node:crypto";
const cx = (...a) => execFileSync("npx", ["convex", ...a], { cwd: "/Users/selva/famcare", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const secret = cx("env", "get", "WHATSAPP_APP_SECRET"), U = "https://watchful-chameleon-507.convex.site", NUM = "1440174532523239", from = "9100000" + String(Date.now()).slice(-6);
const inv = JSON.parse(cx("run", "families:invite", '{"parent":"Mom","child":"Asha","told":{"bp":"yes","diabetes":"no"}}')); let n = 0;
const { fingerprint } = await import("/Users/selva/famcare/convex/whatsappFormat.ts"); const { say } = await import("/Users/selva/famcare/src/messages.ts");
async function post(msg) {
  const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: NUM }, messages: [{ id: `t${Date.now()}-${n++}`, from, timestamp: String(Math.floor(Date.now() / 1000)), ...msg }] } }] }] });
  return (await fetch(U + "/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } })).status;
}
const text = t => post({ type: "text", text: { body: t } }), tap = (t, q) => post({ type: "interactive", interactive: { type: "button_reply", button_reply: { id: fingerprint(q) + "-0", title: t } } });
const state = () => { const row = cx("data", "chats", "--limit", "50").split("\n").find(l => l.includes(from)); return row ? JSON.parse(JSON.parse(row.slice(row.lastIndexOf('| ') + 2).trim())) : {}; };
const ok = (name, pass) => console.log(pass ? "ok  " : "FAIL", name);
const wait = () => new Promise(r => setTimeout(r, 2500));
await text(inv.messageForParentToSend); await wait(); await text("I agree"); await wait(); await text("I agree"); await wait();
let s = state(); ok("chat asks Mom to check what Asha said", s.step?.at === "told"); ok("nothing saved as Mom's answer yet", s.profile?.bp === undefined);
await tap("Yes, that's right", say.toldCheck("Asha", { bp: "yes", diabetes: "no" }).text); await wait();
s = state(); ok("after Mom's yes: hypertension yes, diabetes no", s.profile?.bp === "yes" && s.profile?.diabetes === "no"); ok("next question is about the kind of hypertension", s.step?.key === "bpKind");
cx("run", "families:remove", JSON.stringify({ childPageKey: inv.childPageKey })); ok("test family removed", !cx("data", "chats", "--limit", "50").includes(from));
