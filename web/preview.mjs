import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_DIR = path.dirname(fileURLToPath(import.meta.url));
const GUIDE_DIR = path.resolve(WEB_DIR, '../site/dist');
const PORT = Number(process.env.PORT || 4173);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function sendFile(res, baseDir, rel) {
  const full = path.resolve(baseDir, rel);
  if (!full.startsWith(baseDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found (如果是 /guide/ 404，请先运行 npm run site:build)');
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(full).pipe(res);
}

http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/guide') {
    res.writeHead(302, { Location: '/guide/' });
    res.end();
    return;
  }
  if (urlPath.startsWith('/guide/')) {
    const rel = urlPath.slice('/guide/'.length) || 'index.html';
    sendFile(res, GUIDE_DIR, rel);
    return;
  }
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  sendFile(res, WEB_DIR, rel);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`主站（Win11 模拟终端）：http://127.0.0.1:${PORT}/`);
  console.log(`副站（可视化图解站）：  http://127.0.0.1:${PORT}/guide/`);
});
