import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { publicFiles } from "./build.mjs";

const types = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" };
const port = Number(process.env.PORT ?? 4173);

createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  const file = path === "/" || path.startsWith("/trips/") ? "index.html" : path === "/share" ? "share.html" : path.slice(1);
  if (!publicFiles.includes(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL("../" + file, import.meta.url));
    response.writeHead(200, { "Content-Type": types[extname(file)] + "; charset=utf-8" }).end(body);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, "127.0.0.1", () => console.log("Demo running at http://localhost:" + port));
