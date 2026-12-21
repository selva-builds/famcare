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
  assert.equal(meterText({ ...blank, kind: "sugar_meter", meter_shows: "LO", clear: false }), "sugar LO", "LO goes on even from a less clear photo");
  assert.equal(meterText({ ...blank, kind: "sugar_meter", meter_shows: "HI" }), "sugar HI");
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

import { reportFrom } from "../src/photo.ts";
const lab = (o: Partial<PhotoRead> = {}): PhotoRead => ({ ...blank, kind: "lab_report", report_date: "2026-12-12", tests: [
  { test: "hba1c", value: 7.2, unit: "%", range_low: 4, range_high: 5.6, range_text: "4.0 - 5.6" },
  { test: "fasting", value: 96, unit: "mg/dL", range_low: 70, range_high: 100, range_text: "70-100" }], ...o });

test("a report: fixed code marks values outside the lab's own printed range", () => {
  const r = reportFrom(lab(), "2026-12-21")!;
  assert.equal(r.date, "2026-12-12"); assert.equal(r.tests[0].outside, true); assert.equal(r.tests[1].outside, false);
  assert.equal(reportFrom(lab({ clear: false }), "2026-12-21"), undefined, "unclear is never guessed");
  assert.equal(reportFrom(lab({ report_date: null }), "2026-12-21"), undefined, "no date, no report");
  assert.equal(reportFrom(lab({ report_date: "2027-01-05" }), "2026-12-21"), undefined, "no future dates");
  assert.equal(reportFrom(lab({ tests: [] }), "2026-12-21"), undefined);
  const noRange = reportFrom(lab({ tests: [{ test: "random", value: 240, unit: "mg/dL", range_low: null, range_high: null, range_text: "" }] }), "2026-12-21")!;
  assert.equal(noRange.tests[0].outside, false, "without a printed range we do not judge");
});
test("a report is checked by the parent before it is saved", () => {
  const r = reportFrom(lab(), "2026-12-21")!;
  const p = setUp().report(r);
  assert.match(p.last, /We read this from your report of 12 Dec:\n\nHbA1c: 7\.2%\nFasting sugar: 96 mg\/dL\n\nIs that right\?/); assert.equal(p.reports.length, 0);
  p.say("Yes, that's right"); assert.equal(p.reports.length, 1); assert.match(p.last, /Saved\. Arun will see these results too/);
  const no = setUp().report(r).say("Something is wrong"); assert.equal(no.reports.length, 0); assert.match(no.last, /We have not saved it/);
  const typed = setUp().report(r).say("BP 128/78"); assert.match(typed.last, /128\/78/); typed.say("Yes"); assert.equal(typed.saved.length, 1);
  assert.match(setUp().report(r).say("hmm").last, /We read this from your report/);
  const stopped = setUp().report(r).say("STOP"); assert.equal(stopped.reports.length, 0);
  assert.doesNotMatch(setUp().report(r).say("Yes").last, /108/);
});

test("a meter photo showing LO gets the low-sugar help straight away", () => {
  const p = setUp().say(meterText({ ...blank, kind: "sugar_meter", meter_shows: "LO", clear: false })!);
  assert.match(p.last, /3 teaspoons of sugar/i);
  assert.ok(p.notes.some(n => n.level === "now"), "the child is told");
});
