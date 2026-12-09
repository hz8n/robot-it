import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import telegramApi from './api/telegram.mjs';

/**
 * يشغّل دالة تيليجرام نفسها محلياً أثناء `npm run dev`،
 * حتى تعمل إشعارات النماذج عند وجود المتغيرات في ملف `.env`.
 */
function telegramDevEndpoint() {
  return {
    name: 'telegram-dev-endpoint',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/telegram', async (req, res) => {
        try {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);

          const headers = new Headers();
          for (const [name, value] of Object.entries(req.headers)) {
            if (!value) continue;
            if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
            else headers.set(name, value);
          }

          const host = req.headers.host || '127.0.0.1:5173';
          const request = new Request(`http://${host}/api/telegram`, {
            method: req.method,
            headers,
            body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
          });

          const response = await telegramApi.fetch(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: 'dev_proxy_error' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of [
    'TELEGRAM_BOT_TOKEN',
    'TELEGRAM_CHAT_ID',
    'TELEGRAM_ALLOWED_ORIGIN',
    'TELEGRAM_API_BASE',
  ]) {
    if (!process.env[key] && env[key]) process.env[key] = env[key];
  }

  return {
    base: './',
    plugins: [telegramDevEndpoint()],
    build: {
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          suggestions: resolve(import.meta.dirname, 'suggestions.html'),
        },
      },
    },
  };
});
