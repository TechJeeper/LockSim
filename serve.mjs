// Local preview: node serve.mjs, then open http://localhost:5188
import http from 'node:http'; import { readFile } from 'node:fs/promises';
const ok = { 'index.html': 'text/html', 'style.css': 'text/css', 'main.js': 'text/javascript', 'scene.js': 'text/javascript', 'sim.js': 'text/javascript', 'audio.js': 'text/javascript' };
http.createServer(async (q, r) => { const f = q.url.split('?')[0].slice(1) || 'index.html'; if (!ok[f]) { r.writeHead(404).end(); return } r.writeHead(200, { 'content-type': ok[f] + ';charset=utf-8', 'cache-control': 'no-store' }); r.end(await readFile(new URL(f, import.meta.url))) }).listen(5188, '127.0.0.1');
