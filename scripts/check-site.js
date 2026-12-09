#!/usr/bin/env node
/**
 * فحص بنيوي خفيف للموقع قبل النشر:
 * - الملفات الأساسية موجودة.
 * - لا توجد معرّفات مكررة.
 * - روابط الأقسام الداخلية تشير لعناصر موجودة.
 * - عناصر التركيب الديناميكي موجودة في الصفحات المناسبة.
 * - كل label مرتبط بحقل موجود.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

const requiredFiles = [
  'index.html',
  'suggestions.html',
  'src/main.js',
  'src/data/site.js',
  'src/lib/icons.js',
  'src/lib/forms.js',
  'src/lib/navigation.js',
  'src/lib/theme.js',
  'src/components/layout.js',
  'src/components/assistant.js',
  'public/logo.png',
  'public/favicon.png',
  'public/apple-touch-icon.png',
  'public/manifest.webmanifest',
  'public/sw.js',
  'public/icons/icon-192.png',
  'public/icons/icon-512.png',
  'public/icons/icon-maskable-512.png',
  'src/lib/pwa.js',
  'api/telegram.mjs',
  'vercel.json',
  'public/.well-known/security.txt',
];

for (const file of requiredFiles) {
  if (!existsSync(resolve(root, file))) errors.push(`ملف مفقود: ${file}`);
}

/* حارس الأسرار: قيم .env الحقيقية يجب ألا تظهر بأي ملف مشروع أو نسخة مبنية */
const envPath = resolve(root, '.env');
if (existsSync(envPath)) {
  const secretValues = readFileSync(envPath, 'utf8')
    .split('\n')
    .map((line) => line.slice(line.indexOf('=') + 1).trim())
    .filter((value) => value.length >= 10);

  if (secretValues.length) {
    const textExtensions = new Set(['.html', '.js', '.mjs', '.cjs', '.css', '.json', '.md', '.txt', '.webmanifest', '.toml']);
    const scanDir = (dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', '.git'].includes(entry.name)) continue;
        const full = resolve(dir, entry.name);
        if (entry.isDirectory()) scanDir(full);
        else if (textExtensions.has(extname(entry.name)) && resolve(full) !== envPath) {
          let content = '';
          try {
            content = readFileSync(full, 'utf8');
          } catch {
            continue;
          }
          if (secretValues.some((secret) => content.includes(secret))) {
            errors.push(`سر مسرّب في ملف: ${full.replace(`${root}/`, '')}`);
          }
        }
      }
    };
    scanDir(root);
  }
}

const pages = new Map(
  ['index.html', 'suggestions.html'].map((file) => [file, readFileSync(resolve(root, file), 'utf8')]),
);

const ids = new Map();
for (const [file, html] of pages) {
  const matches = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  const seen = new Set();
  for (const id of matches) {
    if (seen.has(id)) errors.push(`معرّف مكرر في ${file}: #${id}`);
    seen.add(id);
  }
  ids.set(file, seen);
}

for (const [file, html] of pages) {
  /* سكربت التوجيه المباشر في المصدر يشير لـ dist؛ لا نفحصه لأنه قد لا يكون مبنيّاً بعد */
  const checkedHtml = html.replace(
    /<!-- direct-open:start -->[\s\S]*?<!-- direct-open:end -->/g,
    '',
  );

  for (const match of checkedHtml.matchAll(/href="([^"]+)"/g)) {
    const href = match[1];
    if (href.startsWith('#') && href.length > 1) {
      const id = href.slice(1);
      if (!ids.get(file).has(id)) errors.push(`رابط داخلي مكسور في ${file}: ${href}`);
    }
    if (href.endsWith('.html') && !existsSync(resolve(root, href))) {
      errors.push(`صفحة مفقودة في ${file}: ${href}`);
    }
  }

  for (const match of html.matchAll(/<label[^>]*for="([^"]+)"/g)) {
    if (!ids.get(file).has(match[1])) {
      errors.push(`label يشير لحقل غير موجود في ${file}: ${match[1]}`);
    }
  }

  for (const attribute of ['aria-labelledby', 'aria-describedby']) {
    const pattern = new RegExp(`${attribute}="([^"]+)"`, 'g');
    for (const match of html.matchAll(pattern)) {
      for (const id of match[1].split(/\s+/)) {
        if (id === 'about-title') continue; /* يُنشأ ديناميكياً داخل قسم من نحن */
        if (id && !ids.get(file).has(id)) {
          errors.push(`${attribute} يشير لعنصر غير موجود في ${file}: ${id}`);
        }
      }
    }
  }
}

for (const [file, html] of pages) {
  for (const match of html.matchAll(/<form[^>]*data-form[^>]*>([\s\S]*?)<\/form>/g)) {
    if (!match[1].includes('form-status')) {
      errors.push(`نموذج بلا منطقة حالة في ${file}`);
    }
  }
}

const mounts = {
  'index.html': [
    'data-header',
    'data-footer',
    'data-hero-tags',
    'data-services',
    'data-projects',
    'data-about',
    'data-process',
    'data-contact-methods',
    'data-service-select',
    'data-form',
    'data-assistant',
  ],
  'suggestions.html': [
    'data-header',
    'data-footer',
    'data-topic-select',
    'data-form',
    'data-assistant',
  ],
};

for (const [file, attributes] of Object.entries(mounts)) {
  const html = pages.get(file);
  for (const attribute of attributes) {
    if (!new RegExp(attribute).test(html)) {
      errors.push(`عنصر التركيب مفقود في ${file}: ${attribute}`);
    }
  }
}

const iconSource = readFileSync(resolve(root, 'src/lib/icons.js'), 'utf8');
const dataSource = readFileSync(resolve(root, 'src/data/site.js'), 'utf8');
const iconNames = new Set([...iconSource.matchAll(/^\s{2}(['\w-]+):/gm)].map((match) => match[1]));
const usedIcons = new Set([...dataSource.matchAll(/icon:\s*'([^']+)'/g)].map((match) => match[1]));
for (const name of usedIcons) {
  if (!iconNames.has(name)) errors.push(`أيقونة غير معرّفة: ${name}`);
}

if (errors.length) {
  console.error('فشل الفحص:\n');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log('✓ فحص الموقع ناجح: الملفات والمعرّفات والروابط والأيقونات سليمة.');
