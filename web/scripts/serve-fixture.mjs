import { createServer } from "node:http";
import { extname } from "node:path";
import { build } from "vite";

// Serve the generated files directly so the tests require no URL rewriting.
// Keeping this small fixture in memory also avoids WSL mount read failures.
const base = process.argv[2] ?? "/";
const output = await build({ base, build: { write: false } });
const responses = new Map();
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

for (const bundle of [output].flat()) {
  for (const file of bundle.output) {
    const path = base + file.fileName;
    const body = file.type === "chunk" ? file.code : file.source;
    const headers = {
      "Content-Type": types[extname(path)] ?? "application/octet-stream",
      "Cache-Control": path.startsWith(base + "assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    };
    responses.set(path, { body, headers });
    if (file.fileName === "index.html") responses.set(base, { body, headers });
  }
}

createServer((request, response) => {
  const path = (request.url ?? "/").split("?")[0];
  const match = responses.get(path);
  if (!match) return response.writeHead(404).end();
  response.writeHead(200, match.headers);
  return response.end(request.method === "HEAD" ? undefined : match.body);
}).listen(4173, "127.0.0.1");
