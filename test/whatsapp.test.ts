import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { failedDeliveries, readMessages, signedByMeta, toWhatsApp } from "../convex/whatsappFormat.ts";
import { say } from "../src/messages.ts";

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
    msg({ type: "interactive", interactive: { type: "button_reply", button_reply: { id: "t7-0", title: "Yes" } } }),
    msg({ type: "image", image: { caption: "chest pain" } }),
  ] }), "111");
  assert.deepEqual([a.text, a.name, a.sentAt, a.turn, a.hasPhoto], ["BP 128/78", "Test", 1_700_000_000_000, undefined, false]);
  assert.deepEqual([b.text, b.turn], ["Yes", 7]);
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
test("buttons carry their turn, and every message fits WhatsApp's limits", () => {
  const b: any = toWhatsApp("9100", { text: "Is this correct?", buttons: ["Yes", "No"] }, 4);
  assert.deepEqual(b.interactive.action.buttons.map((x: any) => x.reply), [{ id: "t4-0", title: "Yes" }, { id: "t4-1", title: "No" }]);
  const all = [say.agreeSave("x".repeat(60)), say.agreeShare("Your son or daughter"), say.confirm("sugar 110 mg/dL, before food"), say.whichType(110), say.food(), say.unit(), say.when()];
  for (const o of all) { assert.ok(o.text.length <= 1024); assert.ok(o.buttons!.length <= 3 && o.buttons!.every(t => t.length <= 20)); }
});
