import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { failedDeliveries, fingerprint, openAfter, readMessages, readTap, shapeOf, signedByMeta, toWhatsApp } from "../convex/whatsappFormat.ts";
import { say } from "../src/messages.ts";
import { codeIn, newCode, newKey, scramble } from "../convex/secrets.ts";

const wrap = (value: object, number = "111") => ({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: number }, contacts: [{ wa_id: "9100", profile: { name: "Test" } }], ...value } }] }] });
const msg = (extra: object) => ({ id: "m1", from: "9100", timestamp: "1700000000", ...extra });

test("only requests signed with our app secret are accepted", async () => {
  const sign = (body: string, secret: string) => "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(await signedByMeta("hé", sign("hé", "s"), "s"), true);
  assert.equal(await signedByMeta("changed", sign("hé", "s"), "s"), false);
  assert.equal(await signedByMeta("hé", sign("hé", "other"), "s"), false);
  for (const h of [null, "", "sha256=", "sha256=zz"]) assert.equal(await signedByMeta("hé", h, "s"), false);
  assert.equal(await signedByMeta("hé", sign("hé", "s"), undefined), false);
});
test("text, button taps and photos are read", () => {
  const [a, b, c] = readMessages(wrap({ messages: [
    msg({ type: "text", text: { body: "BP 128/78" } }),
    msg({ type: "interactive", interactive: { type: "button_reply", button_reply: { id: "abc-0", title: "Yes" } } }),
    msg({ type: "image", image: { caption: "chest pain" } }),
  ] }), "111");
  assert.deepEqual([a.text, a.sentAt, a.tapOf, a.hasPhoto], ["BP 128/78", 1_700_000_000_000, undefined, false]);
  assert.deepEqual([b.text, b.tapOf], ["Yes", "abc"]);
  assert.deepEqual([c.text, c.hasPhoto], ["chest pain", true]);
});
test("other numbers, reactions, delivery reports and broken requests are left out", () => {
  const text = msg({ type: "text", text: { body: "Hi" } });
  assert.deepEqual(readMessages(wrap({ messages: [text] }, "222"), "111"), []);
  assert.deepEqual(readMessages(wrap({ messages: [text] }), undefined), []);
  assert.deepEqual(readMessages(wrap({ messages: [msg({ type: "reaction" })] }), "111"), []);
  assert.deepEqual(readMessages(wrap({ statuses: [{ status: "read" }] }), "111"), []);
  for (const x of [null, 5, {}, { entry: 1 }, { entry: [null] }]) assert.deepEqual(readMessages(x, "111"), []);
  assert.deepEqual(failedDeliveries(wrap({ statuses: [{ status: "failed", errors: [{ code: 131047 }] }, { status: "sent" }] })), [131047]);
});
test("a tap on an older question cannot answer the newest one, but asking for help always counts", () => {
  const old = say.confirm("BP 128/78"), now = say.confirm("BP 138/88"), open = openAfter([now], undefined), id = (o: typeof old) => (toWhatsApp("1", o) as any).interactive.action.buttons[0].reply.id.split("-")[0];
  assert.equal(readTap("Yes", id(old), open), ""); assert.equal(readTap("Yes", id(now), open), "Yes"); assert.equal(readTap("Yes", undefined, open), "Yes", "typed, not tapped");
  assert.equal(readTap("I need help", id(old), open), "I need help"); assert.equal(readTap("Yes", id(now), openAfter([say.thanks()], undefined)), "");
  assert.equal(id(say.lowSugar("sugar 62", false)), fingerprint(say.lowSugar("sugar 62", false).text), "the same message sent again still accepts either tap");
});
test("invitation codes and private keys", async () => {
  const c = newCode(); assert.match(c, /^[A-HJ-NP-Z2-9]{8}$/); assert.equal(codeIn(`Hello FamCare, my invitation code is ${c}`), c); assert.equal(codeIn(`code: ${c.toLowerCase()}`), c);
  for (const t of ["Hi", "BP 128/78", "my code is ABC", "code is IIIIIIII"]) assert.equal(codeIn(t), undefined, t);
  assert.match(newKey(), /^[0-9a-f]{64}$/); assert.notEqual(newKey(), newKey()); assert.notEqual(await scramble(c), c);
});
test("the log says what kind of delivery came, never what was in it", () => {
  const body = { entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "1" }, contacts: [{ profile: { name: "Asha" } }], messages: [{ type: "text", from: "919999999999", text: { body: "BP 128/78" } }], statuses: [{ status: "delivered", recipient_id: "919999999999" }] } }] }] };
  assert.equal(shapeOf(body, "1"), "messages: our number yes, messages [text], receipts [delivered]"); assert.match(shapeOf(body, "2"), /our number no/); assert.equal(shapeOf(null, "1"), "empty");
});
test("on WhatsApp the BP / Sugar / Report menu comes as buttons, and tapping one counts as typed text", () => {
  const sent: any = toWhatsApp("91x", { text: "Or tap BP, Sugar or Report below.", menu: true });
  assert.equal(sent.type, "interactive"); assert.deepEqual(sent.interactive.action.buttons.map((b: any) => b.reply.title), ["🩺 BP", "🩸 Sugar", "📄 Report"]);
  assert.equal((toWhatsApp("91x", { text: "Saved." }) as any).type, "text");
  const [m] = readMessages(wrap({ messages: [{ id: "m1", from: "91x", timestamp: "1", type: "interactive", interactive: { type: "button_reply", button_reply: { id: "menu-0", title: "🩺 BP" } } }] }), "111");
  assert.equal(m.text, "🩺 BP"); assert.equal(m.tapOf, undefined);
});
