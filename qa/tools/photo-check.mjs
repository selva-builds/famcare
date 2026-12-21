// Sends made-up meter and report pictures to the real AI on the test copy, and checks what comes back.
// Costs about ₹0.05 a picture (Claude Haiku). Never sends a real photo. The key is never read or printed here.
// Run from ~/famcare:  node qa/tools/photo-check.mjs [outdir]        (add --dry to only make the pictures, at no cost; --only=a.html,b.html for some)
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = join(import.meta.dirname, "../.."), pics = join(root, "qa/pictures");
const dry = process.argv.includes("--dry"), out = process.argv.slice(2).find(a => !a.startsWith("--")) ?? join(tmpdir(), "qa-photos");
mkdirSync(out, { recursive: true });
const { meterText } = await import(join(root, "src/photo.ts"));
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const only = process.argv.find(a => a.startsWith("--only="))?.slice(7).split(","); // --only=a.html,b.html sends just these
const cases = JSON.parse(readFileSync(join(pics, "cases.json"), "utf8")).filter(c => !only || only.includes(c.file));
const hide = s => String(s).replace(/sk-ant-[\w-]+/g, "(hidden)");
let fails = 0, n = 0, tin = 0, tout = 0;
const RUPEES_PER_DOLLAR = 85, IN_PER_M = 0.10, OUT_PER_M = 0.50; // Claude Haiku 5.5 prices, per million tokens (approximate rupee rate)

function render(file, pdf) {
  const prof = mkdtempSync(join(tmpdir(), "qa-chrome-")), name = file.replace(".html", pdf ? ".pdf" : ".png"), dest = join(out, name);
  const flag = pdf ? [`--print-to-pdf=${dest}`, "--no-pdf-header-footer"] : [`--screenshot=${dest}`, "--window-size=800,600"];
  spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${prof}`, ...flag, `file://${join(pics, file)}`], { stdio: "ignore" });
  rmSync(prof, { recursive: true, force: true });
  return dest;
}

function compare(got, want) {
  const bad = [];
  for (const [k, v] of Object.entries(want)) {
    if (k === "tests") { for (const [t, val] of Object.entries(v)) { const g = got.tests?.find(x => x.test === t); if (!g || g.value !== val) bad.push(`${t}: wanted ${val}, got ${g?.value ?? "nothing"}`); } }
    else if (got[k] !== v) bad.push(`${k}: wanted ${JSON.stringify(v)}, got ${JSON.stringify(got[k])}`);
  }
  return bad;
}

for (const c of cases) {
  const file = render(c.file, c.pdf), label = c.file + (c.pdf ? " (as PDF)" : "");
  if (dry) { console.log("made ", file); continue; }
  const data = readFileSync(file).toString("base64"), mime = c.pdf ? "application/pdf" : "image/png";
  let got;
  try { got = JSON.parse(execFileSync("npx", ["convex", "run", "photos:tryPhoto", JSON.stringify({ data, mime })], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 })); }
  catch (e) { got = { error: hide(e.stderr ?? e.message).slice(0, 300) }; }
  n++; if (got?.tokens) { tin += got.tokens.input; tout += got.tokens.output; }
  writeFileSync(join(out, label.replace(/\W+/g, "_") + ".answer.json"), JSON.stringify(got, null, 1));
  if (!got || got.error) { fails++; console.log("FAIL", label, "->", hide(got?.error ?? "no answer (refused or too long)")); continue; }
  const bad = compare(got, c.expect);
  // What the chat would turn the photo into: the same text as if the parent had typed it, or nothing (then the parent is asked to type).
  if ("chatText" in c) { const t = meterText(got) ?? null; if (t !== c.chatText) bad.push(`chat text: wanted ${JSON.stringify(c.chatText)}, got ${JSON.stringify(t)}`); }
  if (bad.length) fails++;
  console.log(bad.length ? "FAIL" : "ok  ", label, bad.length ? "-> " + bad.join("; ") : "");
}
if (!dry) { const rs = (tin * IN_PER_M + tout * OUT_PER_M) / 1e6 * RUPEES_PER_DOLLAR; console.log(`\n${n - fails} of ${n} pictures read as expected. Tokens: ${tin} in, ${tout} out. Cost: about ₹${rs.toFixed(2)} (₹${(rs / Math.max(n, 1)).toFixed(3)} a picture).`); }
writeFileSync(join(out, "last-run.txt"), new Date().toISOString());
process.exitCode = fails ? 1 : 0;
