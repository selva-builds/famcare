// The end-to-end journey's 3 photos: one BP meter, one sugar meter, one blood report as a PDF. Made-up pictures only.
// Sends them to the real AI on the TEST copy (photos:tryPhoto), checks the answers and saves them so e2e-journey.mjs can hand them to the chat.
// Run from ~/famcare:  node qa/tools/photo-three.mjs <outdir>
import { execFileSync, spawnSync } from "node:child_process"; import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const root = "/Users/selva/famcare", pics = join(root, "qa/pictures"), out = process.argv[2]; mkdirSync(out, { recursive: true });
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const cases = JSON.parse(readFileSync(join(pics, "cases.json"), "utf8"));
const pick = [cases.find(c => c.file === "bp-clear.html"), cases.find(c => c.file === "sugar-mgdl.html"), cases.find(c => c.file === "lab-report.html" && c.pdf)];
const hide = s => String(s).replace(/sk-ant-[\w-]+/g, "(hidden)");
let tin = 0, tout = 0, fails = 0;
for (const c of pick) {
  const prof = mkdtempSync(join(tmpdir(), "qa-chrome-")), dest = join(out, c.file.replace(".html", c.pdf ? ".pdf" : ".png"));
  spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${prof}`, ...(c.pdf ? [`--print-to-pdf=${dest}`, "--no-pdf-header-footer"] : [`--screenshot=${dest}`, "--window-size=800,600"]), `file://${join(pics, c.file)}`], { stdio: "ignore" });
  rmSync(prof, { recursive: true, force: true });
  let got; try { got = JSON.parse(execFileSync("npx", ["convex", "run", "photos:tryPhoto", JSON.stringify({ data: readFileSync(dest).toString("base64"), mime: c.pdf ? "application/pdf" : "image/png" })], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 })); } catch (e) { got = { error: hide(e.stderr ?? e.message).slice(0, 300) }; }
  if (got?.tokens) { tin += got.tokens.input; tout += got.tokens.output; }
  const name = c.file.replace(".html", c.pdf ? "-pdf" : "");
  writeFileSync(join(out, name + ".answer.json"), JSON.stringify(got, null, 1));
  const bad = [];
  if (got.error) bad.push(got.error);
  else for (const [k, v] of Object.entries(c.expect)) { if (k === "tests") { for (const [t, val] of Object.entries(v)) { const g = got.tests?.find(x => x.test === t); if (g?.value !== val) bad.push(`${t}: wanted ${val}, got ${g?.value}`); } } else if (got[k] !== v) bad.push(`${k}: wanted ${v}, got ${got[k]}`); }
  if (bad.length) fails++;
  console.log(bad.length ? "FAIL" : "ok  ", "PHOTO-J", name, bad.join("; "));
}
const usd = tin / 1e6 * 0.10 + tout / 1e6 * 0.50;
console.log(`\n${pick.length} pictures, ${tin} tokens in, ${tout} out, about $${usd.toFixed(4)} = ₹${(usd * 85).toFixed(2)}; ${fails} failed`);
