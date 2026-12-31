import { test } from "node:test";
import assert from "node:assert/strict";
import { fromTelegram, hookSecret, readUpdate, toTelegram } from "../convex/telegramFormat.ts";
import { codeIn } from "../convex/secrets.ts";
import { openAfter, readTap } from "../convex/whatsappFormat.ts";
import { say } from "../src/messages.ts";

const chat = { id: 42, type: "private" }, up = (message: object, n = 7) => ({ update_id: n, message: { chat, date: 1_700_000_000, ...message } });
const tap = (q: ReturnType<typeof say.confirm>, i = 0) => { const s = toTelegram("tg:42", q) as any; return { update_id: 8, callback_query: { id: "c1", data: s.reply_markup.inline_keyboard[i][0].callback_data, message: { chat, date: 1, text: s.text, reply_markup: s.reply_markup } } }; };

test("only requests carrying our password are accepted", async () => {
  assert.equal(await fromTelegram(await hookSecret("t"), "t"), true); assert.match(await hookSecret("t"), /^[0-9a-f]{64}$/);
  for (const [h, t] of [[await hookSecret("other"), "t"], [null, "t"], ["", "t"], [await hookSecret("t"), undefined], [await hookSecret(""), ""]] as const) assert.equal(await fromTelegram(h, t), false);
});
test("text, photos and commands are read", () => {
  assert.deepEqual(readUpdate(up({ text: "BP 128/78" })), { id: "tg:7", from: "tg:42", text: "BP 128/78", hasPhoto: false, sentAt: 1_700_000_000_000 });
  const photo = readUpdate(up({ photo: [{}], caption: "chest pain" }))!; assert.deepEqual([photo.text, photo.hasPhoto], ["chest pain", true]);
  assert.equal(readUpdate(up({ document: { mime_type: "application/pdf" } }))!.hasPhoto, true);
  assert.equal(codeIn(readUpdate(up({ text: "/start XNY8W93B" }))!.text), "XNY8W93B");
  for (const [a, b] of [["/start", "start"], ["/stop", "stop"], ["/help@famcarebot", "help"], ["128/78", "128/78"]]) assert.equal(readUpdate(up({ text: a }))!.text, b);
});
test("groups, edits and broken requests are left out", () => {
  for (const x of [null, 5, {}, up({ chat: { id: -1, type: "group" }, text: "Hi" }), { update_id: 1, edited_message: { chat, text: "Hi" } }, { message: { chat, text: "Hi" } }]) assert.equal(readUpdate(x), undefined);
});
test("a tap carries its question, so an older one cannot answer the newest", () => {
  const old = say.confirm("BP 128/78"), now = say.confirm("BP 138/88"), open = openAfter([now], undefined), read = (q: typeof old) => { const r = readUpdate(tap(q))!; return readTap(r.text, r.tapOf, open); };
  assert.equal(read(now), now.buttons![0]); assert.equal(read(old), ""); assert.equal(readUpdate(tap(now))!.sentAt, 0);
});
test("buttons fit Telegram's limit", () => {
  for (const row of (toTelegram("tg:42", say.confirm("BP 128/78")) as any).reply_markup.inline_keyboard) assert.ok(row[0].callback_data.length <= 64);
  assert.equal("reply_markup" in toTelegram("tg:42", say.thanks()), !!say.thanks().buttons);
});

test("the BP / Sugar / Report buttons stay under the typing box; question buttons still win", () => {
  const m = toTelegram("tg:42", say.hi("Meena")) as any;
  assert.deepEqual(m.reply_markup, { keyboard: [[{ text: "🩺 BP" }, { text: "🩸 Sugar" }, { text: "📄 Report" }]], resize_keyboard: true, is_persistent: true });
  assert.ok("inline_keyboard" in (toTelegram("tg:42", say.confirm("BP 128/78")) as any).reply_markup);
  assert.equal("reply_markup" in toTelegram("tg:42", say.askSugar()), false);
});
