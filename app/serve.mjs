// The demo: Mom's pretend WhatsApp beside the child's page. Run: npm run demo. Only this computer can open it.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { Practice } from "../src/practice.ts";
import { childView } from "../src/childView.ts";

const PORT = Number(process.env.PORT ?? 4330), here = import.meta.dirname, DAY = 1440;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const roots = [["/d/", join(here, "../designs/close-to-home")], ["/shared/", join(here, "../designs/shared")], ["/", here]];
const setup = ["Hi", "I agree", "I agree", "Yes", "Hypertension", "Yes", "Type 2", "No", "No", "64"];
const tap = text => [text, "Yes"];
// Numbers are minutes to wait. Everything here is made up.
const STORIES = {
  setup, 
  weeks: [...setup, ...tap("BP 126/78"), "28 Dec", "Yes", 3 * DAY, ...tap("sugar 118 before food"), 4 * DAY, ...tap("BP 124/76"), 3 * DAY, ...tap("sugar 162 after food"), 4 * DAY, ...tap("BP 128/78"), 4 * DAY, ...tap("sugar 124 before food"), DAY, ...tap("BP 136/84")],
  told: ["Hi", "I agree", "I agree"],
  low: [...setup, "sugar 62"], lowDone: [...setup, "sugar 62", "I took sugar", "Yes", 15, ...tap("sugar 96")],
  high: [...setup, "BP 186/112"], pain: [...setup, "I have chest pain"], stop: [...setup, ...tap("BP 126/78"), "Not booked yet", "STOP"],
};
// A made-up report date, some days before the pretend "now".
const UI_DATE = (t, days) => new Date(t + days * 86_400_000 + 19_800_000).toISOString().slice(0, 10);
const fresh = (days, told, lang) => new Practice("Meena", "Arun", Date.now() - days * 86_400_000, told, lang);
// Arun said when inviting: hypertension yes, diabetes no. Meena checks it in one step.
const TOLD = { told: { bp: "yes", diabetes: "no" } };
// Arun also chose Tamil for Meena. She is told Tamil is coming, and can change it with LANGUAGE.
const LANG = { told: "ta" };
let p = fresh(0); p.say("Hi");
const state = () => ({ lines: p.lines.slice(-60), buttons: p.buttons, now: new Date(p.t).toISOString(), child: p.chat.child, parent: p.chat.parent });
const json = (res, body, status = 200) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };

createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  try {
    if (path === "/api/state") return json(res, state());
    if (path === "/api/family") return json(res, childView(p.chat, p.saved, p.notes, new Date(p.t), p.reports));
    if (path.startsWith("/api/") && req.method === "POST") {
      if (req.headers["content-type"] !== "application/json") return json(res, {}, 415); // other websites cannot send this type here
      let text = ""; for await (const part of req) { text += part; if (text.length > 4000) return json(res, {}, 413); }
      const body = JSON.parse(text || "{}");
      if (path === "/api/say") p.say(String(body.text ?? "").slice(0, 500));
      else if (path === "/api/wait") p.wait(Math.min(Math.max(Number(body.minutes) || 0, 0), 60 * DAY));
      else if (path === "/api/report") p.report({ date: UI_DATE(p.t, -9), tests: [{ test: "hba1c", value: 7.2, unit: "%", low: 4, high: 5.6, range: "4.0 - 5.6", outside: true }, { test: "fasting", value: 96, unit: "mg/dL", low: 70, high: 100, range: "70 - 100", outside: false }] });
      else if (path === "/api/story") { const s = STORIES[body.name]; p = fresh(s ? s.filter(x => typeof x === "number").reduce((a, b) => a + b, 0) / DAY : 0, TOLD[body.name], LANG[body.name]); for (const x of s ?? ["Hi"]) typeof x === "number" ? p.wait(x) : p.say(x); }
      else return json(res, {}, 404);
      return json(res, state());
    }
    // The same page, reading from the test database. Open it with the private key: /live.html#key
    // "Add your parent", saving to the test database.
    if (path === "/add.html") { const page = await readFile(join(here, "add.html"), "utf8"); res.writeHead(200, { "Content-Type": "text/html", "Cache-Control": "no-store" }); return res.end(page.replace('data-save="/api/invite"', 'data-save="https://watchful-chameleon-507.convex.site/invite"')); }
    if (path === "/live.html") { const page = await readFile(join(here, "family.html"), "utf8"); res.writeHead(200, { "Content-Type": "text/html", "Cache-Control": "no-store" }); return res.end(page.replace('data-source="/api/family"', 'data-source="https://watchful-chameleon-507.convex.site/family"')); }
    const [base, dir] = roots.find(([b]) => path.startsWith(b)), file = normalize(path === "/" ? "demo.html" : path.slice(base.length));
    const type = types[extname(file)];
    if (!type || file.startsWith("..")) throw 0;
    const data = await readFile(join(dir, file));
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }); res.end(data);
  } catch { if (!res.headersSent) { res.writeHead(404); } res.end("Not found"); }
}).listen(PORT, "127.0.0.1", () => console.log(`FamCare demo: http://localhost:${PORT}/`));
