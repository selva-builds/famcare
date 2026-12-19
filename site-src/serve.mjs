// Opens the built website on this computer with the same protection headers it will have online. Run: npm run site
import { createServer } from "node:http"; import { readFile } from "node:fs/promises"; import { readFileSync } from "node:fs"; import { extname, join, normalize, sep } from "node:path";
const root = join(import.meta.dirname, "../site"), rules = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")).headers[0].headers;
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname), file = normalize(join(root, path === "/" ? "index.html" : path));
  if (!file.startsWith(root + sep) || !types[extname(file)]) return res.writeHead(404).end("Not found");
  try { const body = await readFile(file); for (const h of rules) res.setHeader(h.key, h.value); res.writeHead(200, { "content-type": types[extname(file)], "cache-control": "no-store" }).end(body); } catch { res.writeHead(404).end("Not found"); }
}).listen(4322, "127.0.0.1", () => console.log("Website: http://localhost:4322/"));
