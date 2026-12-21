import { test } from "node:test";
import assert from "node:assert/strict";
import { meterText, PHOTO_SCHEMA, type PhotoRead } from "../src/photo.ts";
import { Practice as Phone } from "../src/practice.ts";
import { handle } from "../src/conversation.ts";
import { readUpdate } from "../convex/telegramFormat.ts";
import { readMessages } from "../convex/whatsappFormat.ts";

const blank: PhotoRead = { kind: "other", clear: true, bp_top: null, bp_bottom: null, pulse: null, sugar_value: null, sugar_unit: null, report_date: null, tests: [], note: "" };
const setUp = () => new Phone().say("Hi", "I agree", "I agree", "Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64");

test("numbers read from a meter photo become what the parent would have typed", () => {
  assert.equal(meterText({ ...blank, kind: "bp_meter", bp_top: 142, bp_bottom: 90, pulse: 72 }), "BP 142/90 pulse 72");
  assert.equal(meterText({ ...blank, kind: "sugar_meter", sugar_value: 132, sugar_unit: "mg/dL" }, "after food"), "sugar 132 mg/dL after food");
  assert.equal(meterText({ ...blank, kind: "bp_meter", bp_top: 142, bp_bottom: 90, clear: false }), undefined, "a blurred photo is never guessed");
  assert.equal(meterText({ ...blank, kind: "sugar_meter", sugar_value: null, sugar_unit: null, note: "HI" }), undefined);
  assert.equal(meterText(blank), undefined);
  assert.equal(meterText({ ...blank, kind: "bp_meter", bp_top: 142, bp_bottom: null }), undefined);
});
test("a photo reading is confirmed like a typed one, then saved as a photo", () => {
  const p = setUp(); const now = new Date(p.t);
  const r = handle(p.chat, { text: "BP 142/90 pulse 72", fromPhoto: true, now });
  assert.match(r.replies.map(x => x.text).join(" "), /142\/90/); assert.equal(r.save.length, 0, "nothing saved before yes");
  const yes = handle(r.chat, { text: "Yes", now });
  assert.equal(yes.save.length, 1); assert.equal(yes.save[0].source, "photo");
  assert.equal(handle(handle(p.chat, { text: "BP 128/78", now }).chat, { text: "Yes", now }).save[0].source, "typed");
});
test("a very high reading from a photo still gets help straight away", () => {
  const p = setUp(); const r = handle(p.chat, { text: "BP 190/120", fromPhoto: true, now: new Date(p.t) });
  assert.match(r.replies.map(x => x.text).join(" "), /190\/120/); assert.equal(r.chat.step.at, "urgent");
});
test("where to download the photo from: Telegram and WhatsApp", () => {
  const tg = readUpdate({ update_id: 5, message: { chat: { id: 42, type: "private" }, date: 1, caption: "after food", photo: [{ file_id: "small" }, { file_id: "big" }] } });
  assert.equal(tg?.photoId, "big"); assert.equal(tg?.text, "after food"); assert.equal(tg?.hasPhoto, true);
  const pdf = readUpdate({ update_id: 6, message: { chat: { id: 42, type: "private" }, date: 1, document: { file_id: "rep", mime_type: "application/pdf" } } });
  assert.equal(pdf?.photoId, "rep"); assert.equal(pdf?.photoMime, "application/pdf");
  assert.equal(readUpdate({ update_id: 7, message: { chat: { id: 42, type: "private" }, date: 1, text: "BP 128/78" } })?.photoId, undefined);
  const wa = readMessages({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "N1" }, messages: [{ id: "w1", from: "91", timestamp: "1", type: "image", image: { id: "m1", mime_type: "image/png" } }] } }] }] }, "N1");
  assert.equal(wa[0]?.photoId, "m1"); assert.equal(wa[0]?.photoMime, "image/png");
});
test("the answer shape asks for every field, so nothing is left to guess", () => {
  assert.deepEqual([...PHOTO_SCHEMA.required].sort(), Object.keys(PHOTO_SCHEMA.properties).sort());
});
