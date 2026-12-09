/**
 * بعد بناء Vite: نُضمّن CSS وJS داخل صفحتي dist حتى تعمل النسخة
 * الجاهزة بالنقر المزدوج مباشرة (file://) بدون خادم.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const pages = ['index.html', 'suggestions.html'];

const localPath = (href) => resolve(dist, href.replace(/^\.?\//, ''));

for (const file of pages) {
  const path = resolve(dist, file);
  if (!existsSync(path)) {
    console.warn(`! تخطّي ${file}: غير موجود في dist`);
    continue;
  }

  let html = readFileSync(path, 'utf8');

  /* إزالة توجيه الفتح المباشر — النسخة المبنية تعمل بنفسها عبر file:// */
  html = html.replace(/<!-- direct-open:start -->[\s\S]*?<!-- direct-open:end -->\s*/g, '');

  /* تضمين ملفات CSS */
  html = html.replace(
    /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
    (match, href) => {
      const css = readFileSync(localPath(href), 'utf8');
      return `<style>\n${css}</style>`;
    },
  );

  /* إزالة preload — لا حاجة لها بعد التضمين */
  html = html.replace(/\s*<link rel="modulepreload"[^>]*>/g, '');

  /* تضمين ملفات JS */
  html = html.replace(
    /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
    (match, src) => {
      const js = readFileSync(localPath(src), 'utf8');
      return `<script type="module">\n${js}</script>`;
    },
  );

  if (/<script[^>]+src=|<link[^>]+href="\.?\/?assets\//.test(html)) {
    throw new Error(`ملفات خارجية لم تُضمَّن في ${file}`);
  }

  writeFileSync(path, html);
  console.log(`✓ ${file}: النسخة الجاهزة تعمل بالنقر المزدوج`);
}

/* لم تبقَ أي مراجع للمجلد بعد التضمين */
rmSync(resolve(dist, 'assets'), { recursive: true, force: true });
