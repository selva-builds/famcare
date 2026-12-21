// Checks what the child typed in the "Add your parent" form. No imports, so the tests can run it directly.
export type Answer = "yes" | "no" | "check";
export type InviteForm = { child: string; parent: string; told: { bp?: "yes" | "no"; diabetes?: "yes" | "no" }; lang: "en" | "ta" };
export type InviteChecked = { ok: true; form: InviteForm } | { ok: false; field: "access" | "child" | "parent" | "bp" | "diabetes" | "lang"; message: string };

const name = (x: unknown) => typeof x === "string" ? x.trim().replace(/\s+/g, " ") : "";
const answer = (x: unknown): Answer | undefined => x === "yes" || x === "no" || x === "check" ? x : undefined;

// codes: the access codes we gave the first families, from FAMILY_ACCESS_CODES. None set means the form is closed.
export function checkInvite(body: unknown, codes: string | undefined): InviteChecked {
  const b = (body ?? {}) as Record<string, unknown>;
  const list = (codes ?? "").split(",").map(c => c.trim().toUpperCase()).filter(c => c.length >= 8);
  const typed = typeof b.access === "string" ? b.access.trim().toUpperCase() : "";
  if (!list.length || !list.includes(typed)) return { ok: false, field: "access", message: "Please check your access code. We send one to each family we invite." };
  const child = name(b.child), parent = name(b.parent);
  if (!child || child.length > 60) return { ok: false, field: "child", message: "Please type your name." };
  if (!parent || parent.length > 60) return { ok: false, field: "parent", message: "Please type what you call them, for example Mom." };
  const bp = answer(b.bp), diabetes = answer(b.diabetes);
  if (!bp) return { ok: false, field: "bp", message: "Please choose one." };
  if (!diabetes) return { ok: false, field: "diabetes", message: "Please choose one." };
  if (b.lang !== "en" && b.lang !== "ta") return { ok: false, field: "lang", message: "Please choose a language." };
  // "Check with my parents" leaves the question out, so the parent is asked in the chat.
  const told = { ...(bp !== "check" ? { bp } : {}), ...(diabetes !== "check" ? { diabetes } : {}) };
  return { ok: true, form: { child, parent, told, lang: b.lang } };
}
