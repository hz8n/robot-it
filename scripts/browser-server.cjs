/**
 * يضمن وجود خادم تطوير للاختبارات. إذا لم يكن هناك خادم يعمل،
 * يشغّل Vite على المنفذ 4173 ويغلقه بعد انتهاء الاختبار.
 */
const { spawn } = require('node:child_process');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173';
let child = null;

async function isUp() {
  try {
    const response = await fetch(BASE, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await isUp()) return false;

  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  child = spawn(
    command,
    ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    {
      cwd: root,
      stdio: 'ignore',
      detached: process.platform !== 'win32',
    },
  );

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await isUp()) return true;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 400));
  }

  stopServer();
  throw new Error('تعذّر تشغيل خادم التطوير للاختبارات.');
}

function stopServer() {
  if (!child) return;
  try {
    if (process.platform === 'win32') child.kill();
    else process.kill(-child.pid, 'SIGTERM');
  } catch {
    /* الخادم متوقف مسبقاً */
  }
  child = null;
}

process.on('exit', stopServer);
process.on('SIGINT', () => {
  stopServer();
  process.exit(130);
});

module.exports = { BASE, ensureServer, stopServer };
