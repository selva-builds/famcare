// Invitation codes and private links. Only a scrambled copy (a hash) is stored, so the database never holds the real ones.
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 characters, without I, O, 0 and 1, which look alike
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => LETTERS[b % 32]).join("");
export const newKey = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join("");
export async function scramble(secret: string): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
export const codeIn = (text: string) => text.toUpperCase().match(/\bCODE(?: IS)?[: ]+([A-HJ-NP-Z2-9]{8})\b/)?.[1];
