const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const { BASE, ensureServer, stopServer } = require('./browser-server.cjs');

let browser = null;
let violationsCount = 0;
const standards = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function scan(page, name) {
  const results = await new AxeBuilder({ page }).withTags(standards).analyze();
  const violations = results.violations;
  violationsCount += violations.length;

  if (!violations.length) {
    console.log(`✓ ${name}`);
    return;
  }

  console.log(`✗ ${name}`);
  for (const violation of violations) {
    console.log(`  [${violation.impact}] ${violation.id}: ${violation.help}`);
    for (const node of violation.nodes.slice(0, 4)) {
      console.log(`     ${node.target.join(' ')}`);
    }
  }
}

(async () => {
  await ensureServer();
  browser = await chromium.launch();

  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await desktop.newPage();

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await scan(page, 'الرئيسية — فاتح');

  await page.locator('#contact').scrollIntoViewIfNeeded();
  await page.locator('#contact-form button[value="wa"]').click();
  await scan(page, 'نموذج التواصل — أخطاء التحقق');

  await page.goto(BASE + '/suggestions.html', { waitUntil: 'networkidle' });
  await scan(page, 'الاقتراحات — فاتح');

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(120);
  await scan(page, 'الرئيسية — داكن');

  await page.locator('[data-assistant-toggle]').click();
  await page.waitForTimeout(250);
  await page.locator('[data-quick-reply="كيف أتواصل معكم؟"]').click();
  await page.waitForTimeout(700);
  await scan(page, 'المساعد — مفتوح مع روابط التواصل');

  await page.goto(BASE + '/suggestions.html', { waitUntil: 'networkidle' });
  await scan(page, 'الاقتراحات — داكن');

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobile.newPage();

  await mobilePage.goto(BASE + '/', { waitUntil: 'networkidle' });
  await scan(mobilePage, 'شريط أقسام الموبايل');

  await mobilePage.locator('[data-install-btn]').click();
  await mobilePage.waitForTimeout(250);
  await scan(mobilePage, 'تعليمات التثبيت — موبايل');
  await mobilePage.locator('[data-install-close]').click();

  await mobilePage.goto(BASE + '/', { waitUntil: 'networkidle' });
  await mobilePage.locator('[data-assistant-toggle]').click();
  await mobilePage.waitForTimeout(250);
  await scan(mobilePage, 'المساعد — موبايل');

  await mobilePage.goto(BASE + '/suggestions.html', { waitUntil: 'networkidle' });
  await scan(mobilePage, 'الاقتراحات — موبايل');

  await browser.close();
  browser = null;
  stopServer();

  if (violationsCount) {
    console.error(`\n${violationsCount} مخالفة وصول/وصولية.`);
    process.exitCode = 1;
    return;
  }
  console.log('\nكل فحوصات الوصول ناجحة (WCAG A / AA).');
})().catch(async (error) => {
  console.error(error);
  if (browser) await browser.close().catch(() => {});
  stopServer();
  process.exit(1);
});
