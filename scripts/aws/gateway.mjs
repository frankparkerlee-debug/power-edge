// Staging-only gateway: gives the app the same two Supabase paths it uses in
// production, in front of an isolated database, with no app code change.
//   /rest/v1/*            -> PostgREST (POSTGREST_URL)
//   /storage/v1/object/*  -> files under STORAGE_DIR (ephemeral in a Fargate task)
// It is the AWS twin of scripts/localdb/proxy.mjs, which runs the local copy.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.GATEWAY_PORT || 54321);
const UP = new URL(process.env.POSTGREST_URL || "http://127.0.0.1:54323");
const STORE = path.resolve(process.env.STORAGE_DIR || "/tmp/storage");
const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".pdf": "application/pdf" };

function storage(req, res) {
  const rel = decodeURIComponent(req.url.slice("/storage/v1/object/".length).split("?")[0]);
  const file = path.join(STORE, rel);
  if (!file.startsWith(STORE + path.sep)) return res.writeHead(400).end("bad path");
  if (req.method === "GET") {
    if (!fs.existsSync(file)) return res.writeHead(404).end(JSON.stringify({ error: "not_found" }));
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
    return fs.createReadStream(file).pipe(res);
  }
  if (req.method === "DELETE") {
    fs.rmSync(file, { force: true });
    return res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
  }
  if (req.method === "POST" || req.method === "PUT") {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const out = fs.createWriteStream(file);
    req.pipe(out);
    out.on("finish", () => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ Key: rel })));
    return;
  }
  res.writeHead(405).end();
}

const server = http.createServer((req, res) => {
  if (req.url === "/healthz") return res.writeHead(200).end("ok");
  if (req.url.startsWith("/storage/v1/object/")) return storage(req, res);
  if (!req.url.startsWith("/rest/v1")) return res.writeHead(404).end("gateway: only /rest/v1 and /storage/v1/object");
  const headers = { ...req.headers, host: UP.host };
  delete headers.apikey;
  const up = http.request(
    { hostname: UP.hostname, port: UP.port, path: req.url.slice("/rest/v1".length) || "/", method: req.method, headers },
    (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    },
  );
  up.on("error", (e) => res.writeHead(502).end(String(e)));
  req.pipe(up);
});
server.listen(PORT, "127.0.0.1", () => console.log(JSON.stringify({ gateway: "listening", port: PORT })));
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => server.close(() => process.exit(0)));
