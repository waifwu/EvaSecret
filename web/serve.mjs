// Serves this folder to this computer only. Usage: node serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), port = +(process.argv[2] ?? process.env.PORT ?? 8137);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
http.createServer((req, res) => {
  const end = (code, headers = {}) => { res.writeHead(code, headers); res.end(); };
  let file; try { file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { return end(400); }
  if (!['GET', 'HEAD'].includes(req.method)) return end(405); if (file !== root && !file.startsWith(root + path.sep)) return end(403);
  fs.stat(file, (err, stat) => {
    if (!err && stat.isDirectory()) { file = path.join(file, 'index.html'); try { stat = fs.statSync(file); } catch { return end(404); } }
    if (err) return end(404);
    const tag = `"${stat.size}-${Math.trunc(stat.mtimeMs)}"`, head = { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', ETag: tag, 'Cache-Control': 'no-cache' };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ''); let from = 0, to = stat.size - 1, code = 200;
    if (!range && req.headers['if-none-match'] === tag) return end(304, head);
    if (range && (range[1] || range[2])) { // movies need this to seek
      if (range[1]) { from = +range[1]; if (range[2]) to = Math.min(to, +range[2]); } else from = Math.max(0, stat.size - +range[2]);
      if (from > to) return end(416, { 'Content-Range': `bytes */${stat.size}` }); code = 206; head['Content-Range'] = `bytes ${from}-${to}/${stat.size}`;
    }
    res.writeHead(code, { ...head, 'Content-Length': to - from + 1 }); if (req.method === 'HEAD' || stat.size === 0) return res.end();
    fs.createReadStream(file, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
  });
}).listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port} in your browser. Press Ctrl+C here to stop.`));
