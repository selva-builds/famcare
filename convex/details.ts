// Checks what someone typed in the join form. No imports, so the tests can run it directly.
export type Checked = { ok: true; name: string; phone: string } | { ok: false; field: "name" | "phone"; message: string };

export const FULL = "Please type the full number, for example 98765 43210.";
export const CODE = "Please check the number. If you live outside India, start with your country code, for example +44.";

/** Returns the number as +<country code><number>, or null with a reason. A plain 10-digit Indian mobile gets +91. */
export function cleanPhone(typed: string): { phone: string } | { message: string } {
  const s = typed.trim().replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (!/^\+?\d+$/.test(s) || s.replace("+", "").length < 8) return { message: FULL };
  const indian = s.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  if (indian) return { phone: "+91" + indian[1] };
  if (/^\+(?!91)[1-9]\d{7,14}$/.test(s)) return { phone: s };
  return { message: s.startsWith("+91") || s.length < 10 ? FULL : CODE };
}

export function checkDetails(body: unknown): Checked {
  const { name, phone } = (body ?? {}) as Record<string, unknown>;
  const who = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (!who || who.length > 80) return { ok: false, field: "name", message: "Please type a name." };
  const p = cleanPhone(typeof phone === "string" ? phone : "");
  return "phone" in p ? { ok: true, name: who, phone: p.phone } : { ok: false, field: "phone", message: p.message };
}
