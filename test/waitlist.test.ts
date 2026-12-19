import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDetails, cleanPhone, CODE, FULL } from "../convex/details.ts";

test("Indian numbers are saved one way, however they are typed", () => {
  for (const s of ["9876543210", "98765 43210", "098765-43210", "+91 98765 43210", "919876543210", "0091 98765 43210"]) assert.deepEqual(cleanPhone(s), { phone: "+919876543210" }, s);
});
test("numbers from other countries need a country code", () => {
  assert.deepEqual(cleanPhone("+44 7700 900123"), { phone: "+447700900123" });
  assert.deepEqual(cleanPhone("+1 (415) 555-0123"), { phone: "+14155550123" });
  assert.deepEqual(cleanPhone("0044 7700 900123"), { phone: "+447700900123" });
  for (const s of ["4155550123", "02079460123"]) assert.deepEqual(cleanPhone(s), { message: CODE }, s);
});
test("short, long and wrong numbers are refused", () => {
  for (const s of ["", "98765", "987654321", "+91 98765", "+91 1234567890", "call me"]) assert.deepEqual(cleanPhone(s), { message: FULL }, s);
  assert.ok("message" in cleanPhone("+1234567890123456"));
});
test("missing or odd details never reach the list", () => {
  for (const b of [null, "x", {}, { name: " ", phone: "9876543210" }, { name: 5, phone: "9876543210" }, { name: "a".repeat(81), phone: "9876543210" }]) assert.equal(checkDetails(b).ok, false);
  assert.deepEqual(checkDetails({ name: "  Test   Person ", phone: "98765 43210", extra: 1 }), { ok: true, name: "Test Person", phone: "+919876543210" });
});
