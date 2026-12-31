// Makes the public website in site/ from design B. Nothing else from designs/ is copied.
// node site-src/build.mjs --origin https://<site> --save https://<name>.convex.site/waitlist --contact <public contact> --test https://<test copy>.convex.site
// --test: the "Add your parent" and child's pages (add.html, live.html) use the TEST copy, with made-up readings only, until a doctor approves the rules.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
const { origin, save, contact, test } = parseArgs({ options: { origin: { type: "string" }, save: { type: "string" }, contact: { type: "string" }, test: { type: "string" } } }).values;
if (!origin || !save || !contact || !test) throw new Error("Needs --origin, --save, --contact and --test");
const root = join(import.meta.dirname, ".."), B = join(root, "designs/close-to-home"), S = join(root, "designs/shared"), out = join(root, "site");
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, "fonts"), { recursive: true });
const swap = (text, pairs) => pairs.reduce((t, [a, b]) => { if (!t.includes(a)) throw new Error("Not found: " + a); return t.replaceAll(a, b); }, text);
const links = t => t.replaceAll("join.html", "signup.html").replaceAll("health.html", "sample.html").replaceAll("setup.html", "invite.html").replaceAll("../shared/", "");
const write = (name, text) => writeFileSync(join(out, name), text);
const icon = '<link rel="icon" href="icon.svg" type="image/svg+xml">', foot = '<footer class="foot"><a class="brand" href="index.html"><svg class="mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="M4.56 28.44A17 17 0 0 1 33.51 11.74A1.7 1.7 0 0 1 33.87 13.26A15.2 15.2 0 0 0 57.82 29.09A1.7 1.7 0 0 1 60.42 31.09A50 50 0 0 1 34.9 57.39A4.6 4.6 0 0 1 31.1 57.39A50 50 0 0 1 4.56 28.44Z"/><circle cx="48.6" cy="17" r="10.6"/></svg><span>FamCare</span></a><p class="limits"><a href="privacy.html">How we use your details</a></p></footer></body></html>';
const title = "Go beyond “I’m fine.” See weeks of Mom or Dad’s BP and sugar.", about = "For anyone living away from a parent with hypertension or diabetes. Your parent sends their BP and sugar readings on Telegram. You see them together on one private page.";
const share = `<meta name="description" content="${about}"><meta property="og:type" content="website"><meta property="og:site_name" content="FamCare"><meta property="og:title" content="${title}"><meta property="og:description" content="${about}"><meta property="og:url" content="${origin}/"><meta property="og:image" content="${origin}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
const page = (from, to, pairs = []) => write(to, links(swap(readFileSync(join(B, from), "utf8"), [['<html lang="en">', `<html lang="en" data-live data-family="${test}/family">`], ['<link rel="icon" href="data:,">', icon], ...pairs])));
const index = ['<meta name="robots" content="noindex">', share];
page("index.html", "index.html", [index, ['<a class="btn" href="join.html">Sign up</a></section>', '<a class="btn" href="join.html">Sign up</a><p><a href="add.html">Already invited? Add your parent</a></p></section>'], ["or suggest changing medicines.</p></footer>", 'or suggest changing medicines. <a href="privacy.html">How we use your details</a></p></footer>']]);
page("join.html", "signup.html", [index, [/data-save="[^"]+"/.exec(readFileSync(join(B, "join.html"), "utf8"))[0], `data-save="${save}"`], ["</body></html>", foot]]);
page("health.html", "sample.html");
page("setup.html", "invite.html", [["Invite your parent | FamCare", "After you invite your parent | FamCare sample"], ["</body></html>", foot]]);
write("privacy.html", swap(readFileSync(join(import.meta.dirname, "privacy.html"), "utf8"), [["{{CONTACT}}", contact.includes("@") ? `<a href="mailto:${contact}">${contact}</a>` : contact], ["</title>", `</title>${icon}`]]));
for (const f of ["data.js", "core.js", "landing.js", "health.js", "style.css"]) write(f, links(readFileSync(join(B, f), "utf8")));
for (const f of ["join.js", "setup.js"]) cpSync(join(S, f), join(out, f));
// The test pages, from app/. Their file paths are flattened like the rest of the site.
const A = join(root, "app"), flat = t => swap(t, [["shared/base.css", "base.css"], ["d/style.css", "style.css"], ["d/core.js", "core.js"], ['<link rel="icon" href="data:,">', icon]]);
write("add.html", swap(flat(readFileSync(join(A, "add.html"), "utf8")), [['data-save="/api/invite"', `data-save="${test}/invite"`]]));
write("live.html", swap(flat(readFileSync(join(A, "family.html"), "utf8")), [['data-source="/api/family"', `data-source="${test}/family"`]]));
for (const f of ["app.css", "family-data.js", "family.js", "add.js"]) cpSync(join(A, f), join(out, f));
write("base.css", readFileSync(join(S, "base.css"), "utf8").split("\n").filter(l => !/font-family:"(Instrument Sans|Anek Latin)";src/.test(l)).join("\n"));
for (const f of ["newsreader.woff2", "figtree.woff2"]) cpSync(join(S, "fonts", f), join(out, "fonts", f));
cpSync(join(import.meta.dirname, "icon.svg"), join(out, "icon.svg"));
if (existsSync(join(import.meta.dirname, "share.jpg"))) cpSync(join(import.meta.dirname, "share.jpg"), join(out, "share.jpg")); else console.warn("No share.jpg yet");
const csp = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src ${new URL(save).origin} ${new URL(test).origin}; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`;
write("vercel.json", JSON.stringify({ headers: [{ source: "/(.*)", headers: [{ key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] }] }, null, 2));
console.log("Built site/ for " + origin);
