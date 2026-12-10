import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import handler from '../api/store.js';
await import('./build.mjs');
const root = resolve('dist'),
  mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.ttf': 'font/ttf',
    '.svg': 'image/svg+xml'
  };
const server = http.createServer(async (req, res) => {
  try {
    const p = new URL(req.url, 'http://local').pathname;
    if (p.replace(/\/$/, '') === '/account/signup') { res.writeHead(307, {Location:'/signup'}); return res.end(); }
    if (p === '/api/store') return handler(req, res);
    const path = decodeURIComponent(p).replace(/\/$/, '');
    const name = !path ? '/index.html' : extname(path) ? path : path + '.html';
    const file = resolve(root, '.' + name);
    if (!file.startsWith(root + sep)) {
      res.writeHead(403);
      return res.end();
    }
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': mime[extname(file)] || 'application/octet-stream'
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});
const i = process.argv.indexOf('--port');
const port = Number(i >= 0 ? process.argv[i + 1] : process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log('Tidalis Group listening on port ' + port));
