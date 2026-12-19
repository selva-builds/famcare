// Shows the design previews on this computer only. Run: npm run designs
import { createServer } from "node:http"; import { readFile } from "node:fs/promises"; import { extname, join, normalize, sep } from "node:path";
const root = import.meta.dirname, port = Number(process.env.PORT ?? 4321);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/" || path === "/designs") return res.writeHead(302, { location: "/designs/" }).end();
  if (!path.startsWith("/designs/")) return res.writeHead(404).end("Not found");
  const rest = path.slice(9);
  if (!rest.endsWith("/") && rest && !extname(rest)) return res.writeHead(302, { location: path + "/" }).end();
  const file = normalize(join(root, rest.endsWith("/") || !rest ? rest + "index.html" : rest));
  if (!file.startsWith(root + sep) || !types[extname(file)]) return res.writeHead(404).end("Not found");
  try { const body = await readFile(file); res.writeHead(200, { "content-type": types[extname(file)], "cache-control": "no-store" }).end(body); } catch { res.writeHead(404).end("Not found"); }
}).listen(port, "127.0.0.1", () => console.log(`Designs: http://localhost:${port}/designs/`));
