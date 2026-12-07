import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TERMINAL_DIR = path.resolve(__dirname, '../web');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

// 开发与预览时把 ../web/ 挂载到 /terminal/，与 GitHub Pages 线上独立子路径 100% 一致
function serveTerminalSimulator(): Plugin {
  const attach = (middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      const rawUrl = (req.url || '').split('?')[0];
      if (rawUrl === '/terminal') {
        res.statusCode = 302;
        res.setHeader('Location', '/terminal/');
        res.end();
        return;
      }
      if (!rawUrl.startsWith('/terminal/')) {
        next();
        return;
      }
      const rel = rawUrl.slice('/terminal/'.length) || 'index.html';
      const full = path.resolve(TERMINAL_DIR, rel);
      if (!full.startsWith(TERMINAL_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        next();
        return;
      }
      res.setHeader('Content-Type', MIME[path.extname(full)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(full).pipe(res);
    });
  };
  return {
    name: 'serve-terminal-simulator',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), serveTerminalSimulator()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4174,
  },
});
