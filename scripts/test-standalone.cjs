/**
 * يتحقق أن النسخة المبنية تعمل بفتحها مباشرة (file://) بدون خادم،
 * وأن فتح ملفات المصدر يحوّل مباشرةً إلى النسخة الجاهزة.
 */
const { chromium } = require('playwright');
const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const root = resolve(__dirname, '..');
let failures = 0;

const pass = (name) => console.log(`✓ ${name}`);
const expect = (name, condition, detail = '') => {
  if (condition) {
    pass(name);
  } else {
    failures += 1;
    console.error(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

(async () => {
  if (!existsSync(resolve(root, 'dist/index.html'))) {
    console.error('✗ النسخة المبنية غير موجودة. شغّل npm run build أولاً.');
    process.exit(1);
  }

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    const distHome = pathToFileURL(resolve(root, 'dist/index.html')).href;
    await page.goto(distHome, { waitUntil: 'networkidle' });
    const home = await page.evaluate(() => ({
      background: getComputedStyle(document.body).backgroundColor,
      header: Boolean(document.querySelector('.site-header')),
      services: document.querySelectorAll('.service-card').length,
      layout: getComputedStyle(document.querySelector('.site-header')).display,
      logo: (() => {
        const img = document.querySelector('.site-header .brand__logo');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      })(),
    }));
    expect('النسخة الجاهزة: تصميم مطبّق', home.background === 'rgb(255, 255, 255)', home.background);
    expect('النسخة الجاهزة: الهيدر مرسوم', home.header);
    expect('النسخة الجاهزة: الشعار محمّل', home.logo);
    expect('النسخة الجاهزة: الخدمات مرسومة', home.services === 6, `count=${home.services}`);
    expect('النسخة الجاهزة: أسلوب الشبكة يعمل', home.layout === 'block' || home.layout === 'grid', home.layout);

    await page.locator('[data-theme-toggle]').click();
    expect('النسخة الجاهزة: الوضع الداكن', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');

    await page.locator('.main-nav a[data-nav-id="suggestions"]').click();
    await page.waitForLoadState('networkidle');
    expect('النسخة الجاهزة: صفحة الاقتراحات', page.url().endsWith('/dist/suggestions.html'), page.url());
    expect('النسخة الجاهزة: نموذج الاقتراحات', (await page.locator('#suggestion-form .form-field').count()) === 3);

    const sourceHome = pathToFileURL(resolve(root, 'index.html')).href;
    await page.goto(sourceHome, { waitUntil: 'domcontentloaded' });
    await page.waitForURL((url) => url.pathname.endsWith('/dist/index.html'), { timeout: 5000 });
    await page.waitForLoadState('networkidle');
    expect('ملف المصدر: تحويل مباشر للنسخة الجاهزة', page.url().endsWith('/dist/index.html'), page.url());
    expect('ملف المصدر: بدون حارس', (await page.locator('#dev-guard').count()) === 0);
    expect('الفتح المباشر: زر التثبيت مخفي (يحتاج استضافة)', !(await page.locator('[data-install-btn]').isVisible()));
    expect('الفتح المباشر: شريط التثبيت مخفي', !(await page.locator('[data-install-strip]').isVisible()));

    /* ملفات التثبيت PWA موجودة بالنسخة المبنية */
    const pwaManifest = JSON.parse(readFileSync(resolve(root, 'dist/manifest.webmanifest'), 'utf8'));
    expect('PWA: المانيفست بالنسخة المبنية', pwaManifest.display === 'standalone' && pwaManifest.icons.length === 3);
    expect('PWA: الـ Service Worker موجود', existsSync(resolve(root, 'dist/sw.js')));
    expect(
      'PWA: أيقونات التثبيت موجودة',
      ['public/icons/icon-192.png', 'public/icons/icon-512.png', 'public/icons/icon-maskable-512.png'].every(
        (file) => existsSync(resolve(root, 'dist', file.replace('public/', ''))),
      ),
    );
    expect(
      'ملف المصدر: الموقع مرسوم بعد التحويل',
      (await page.locator('.service-card').count()) === 6,
    );

    expect('بدون أخطاء صفحات في النسخة الجاهزة', errors.length === 0, errors.join(' | '));
  } finally {
    await browser.close();
  }

  if (failures) {
    console.error(`\n${failures} فحص/فحوصات فشلت.`);
    process.exitCode = 1;
    return;
  }
  console.log('\nالنسخة الجاهزة تعمل بالفتح المباشر بنجاح.');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
