"use strict";

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const suggest = require("../api/suggest");

const root = path.resolve(__dirname, "..");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json"
};
const port = Number(process.env.PORT || 4178);

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/suggest") {
      req.query = Object.fromEntries(url.searchParams);
      return await suggest(req, res);
    }
    const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = path.resolve(root, `.${pathname}`);
    const relative = path.relative(root, file);
    if (relative.startsWith("..") || relative.split(path.sep).some((part) => part.startsWith(".")) || !types[path.extname(file)]) {
      res.writeHead(404);
      return res.end();
    }
    const data = await fs.readFile(file);
    res.setHeader("Content-Type", types[path.extname(file)]);
    res.setHeader("Cache-Control", "no-store");
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
