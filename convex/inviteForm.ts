// Checks what the child typed in the "Add your parent" form. No imports, so the tests can run it directly.
// The form sends { child, parents: [ one or two parents ] }. An older form sent one parent's fields at the top level: still accepted.
export type Answer = "yes" | "no" | "check";
export type Told = { bp?: "yes" | "no"; diabetes?: "yes" | "no"; diabetesType?: "1" | "2"; insulin?: "yes" | "no"; kidneyHeart?: "yes" | "no"; age?: number };
export type ParentForm = { parent: string; phone?: string; told: Told; lang: "en" | "ta" };
export type InviteForm = { child: string; parents: ParentForm[] };
type Field = "child" | "parent" | "phone" | "age" | "bp" | "diabetes" | "diabetesType" | "insulin" | "kidneyHeart" | "lang" | "parents";
// index: which parent (0 or 1) the problem is with, when it is about a parent.
export type InviteChecked = { ok: true; form: InviteForm } | { ok: false; field: Field; index?: number; message: string };

// Words that are what someone calls a parent, not a person's own name.
const PARENT_WORDS = /^(mom|mum|mummy|mommy|mummi|mommi|mumma|mamma|mammi|mama|mother|ma|amma|ammaa|ammi|maa|mata|mataji|dad|daddy|father|papa|pappa|pa|appa|appaa|abba|baba|pita|pitaji|parent|parents|son|daughter|beta|beti|அம்மா|அப்பா|माँ|मां|मम्मी|माता|पापा|पिता|अम्मा)$/u;
const LINK_WORDS = /^(and|n|in|law|ji|जी|और)$/u;
const ownName = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\s]/gu, " ").replace(/\s+/g, " ").trim().replace(/^my /, "").replace(/ ji$/, "");
// "Mom", "Mummyji", "Mom and Dad", "Mother-in-law": every word is a parent word (or "and", "ji"). "Ma Li" has a real name in it, so it passes.
const isParentWord = (s: string) => { const w = ownName(s).split(" ").filter(Boolean); const parent = (x: string) => PARENT_WORDS.test(x) || (/(ji|जी)$/u.test(x) && PARENT_WORDS.test(x.replace(/(ji|जी)$/u, ""))); return w.some(parent) && w.every(x => parent(x) || LINK_WORDS.test(x)); };
const name = (x: unknown) => typeof x === "string" ? x.trim().replace(/\s+/g, " ") : "";
const answer = (x: unknown): Answer | undefined => x === "yes" || x === "no" || x === "check" ? x : undefined;
const optional = (x: unknown) => x === undefined || x === null || x === "";

// An Indian mobile number, with or without +91 or 0 in front. Kept as +91 and 10 digits.
export function indianPhone(x: unknown): string | undefined {
  if (typeof x !== "string") return undefined;
  const d = x.replace(/[\s()-]/g, "").replace(/^(\+?91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : undefined;
}

function checkParent(b: Record<string, unknown>, index: number | undefined): { ok: true; parent: ParentForm } | { ok: false; field: Field; index?: number; message: string } {
  const bad = (field: Field, message: string) => ({ ok: false as const, field, ...(index === undefined ? {} : { index }), message });
  const parent = name(b.parent);
  if (!parent || parent.length > 60) return bad("parent", "Please type what you call them, for example Mom.");
  let phone: string | undefined;
  if (!optional(b.phone)) { phone = indianPhone(b.phone); if (!phone) return bad("phone", "Please type a 10-digit Indian mobile number, or leave it empty."); }
  let age: number | undefined;
  if (!optional(b.age)) { age = Number(b.age); if (!Number.isInteger(age) || age < 18 || age > 115) return bad("age", "Please type their age as a number, such as 64, or leave it empty."); }
  const bp = answer(b.bp), diabetes = answer(b.diabetes), kidneyHeart = answer(b.kidneyHeart ?? "check");
  if (!bp) return bad("bp", "Please choose one.");
  if (!diabetes) return bad("diabetes", "Please choose one.");
  if (!kidneyHeart) return bad("kidneyHeart", "Please choose one.");
  // Type and insulin are only asked when the child said Yes to diabetes. Anything else is ignored.
  const type = diabetes === "yes" ? b.diabetesType ?? "check" : "check", insulin = diabetes === "yes" ? answer(b.insulin ?? "check") : "check";
  if (type !== "1" && type !== "2" && type !== "check") return bad("diabetesType", "Please choose one.");
  if (!insulin) return bad("insulin", "Please choose one.");
  if (b.lang !== "en" && b.lang !== "ta") return bad("lang", "Please choose a language.");
  // "Not sure" leaves the question out, so the parent is asked in the chat.
  const told: Told = {
    ...(bp !== "check" ? { bp } : {}), ...(diabetes !== "check" ? { diabetes } : {}), ...(type !== "check" ? { diabetesType: type } : {}),
    ...(insulin !== "check" ? { insulin } : {}), ...(kidneyHeart !== "check" ? { kidneyHeart } : {}), ...(age !== undefined ? { age } : {}),
  };
  return { ok: true, parent: { parent, ...(phone ? { phone } : {}), told, lang: b.lang } };
}

// The form is open to everyone: the access code was removed on 22 Dec (decision P22). An "access" field sent by an old page is ignored.
export function checkInvite(body: unknown): InviteChecked {
  const b = (body ?? {}) as Record<string, unknown>;
  const child = name(b.child);
  if (!child || child.length > 60) return { ok: false, field: "child", message: "Please type your name." };
  const many = Array.isArray(b.parents);
  const raw = many ? (b.parents as unknown[]) : [b];
  if (raw.length < 1 || raw.length > 2) return { ok: false, field: "parents", message: "Please add one or two parents." };
  const parents: ParentForm[] = [];
  for (const [i, p] of raw.entries()) {
    const c = checkParent((p ?? {}) as Record<string, unknown>, many ? i : undefined);
    if (!c.ok) return c;
    parents.push(c.parent);
  }
  // The parent sees the child's name in their chat ("Asha told us…"), so it must be the child's own name, not "Mom".
  const own = ownName(child);
  if (isParentWord(child) || parents.some(p => ownName(p.parent) === own)) return { ok: false, field: "child", message: `Please type your own name. ${parents.map(p => p.parent).join(" and ")} will see it in the chat.` };
  if (parents.length === 2 && parents[0].parent.toLowerCase() === parents[1].parent.toLowerCase()) return { ok: false, field: "parent", index: 1, message: "Please use a different name for each parent, for example Mom and Dad." };
  return { ok: true, form: { child, parents } };
}
