#!/usr/bin/env node
/*
 * Tiny static server for the web export (Node `http` only). Unknown paths fall back to
 * index.html so expo-router client-side routes (/paywall, /session?...) load on reload.
 *
 *   node e2e/serve.js [dir=dist] [port=8081]
 *
 * Also used by e2e/run.js through startServer().
 */
/* global __dirname */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function resolveFile(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch {
    return null;
  }
  const candidate = path.normalize(path.join(root, decoded));
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return null; // path traversal
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  const html = `${candidate}.html`; // expo export may emit /route.html
  if (fs.existsSync(html) && fs.statSync(html).isFile()) return html;
  return null;
}

/** Starts the server; resolves to { server, url }. port 0 picks a free port. */
function startServer(dir, port = 0) {
  const root = path.resolve(dir);
  const index = path.join(root, 'index.html');
  if (!fs.existsSync(index)) {
    return Promise.reject(new Error(`${index} not found. Run \`npm run export:web\` first.`));
  }
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }
    const file = resolveFile(root, req.url || '/') || index; // SPA fallback
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

module.exports = { startServer };

if (require.main === module) {
  const dir = process.argv[2] || path.join(__dirname, '..', 'dist');
  const port = Number(process.argv[3] || 8081);
  startServer(dir, port).then(
    ({ url }) => console.log(`[serve] ${path.resolve(dir)} at ${url}`),
    (e) => { console.error(`[serve] ${e.message}`); process.exit(1); },
  );
}
