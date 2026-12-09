/**
 * اختبارات أمان: XSS وSQL Injection ومحاولات كسر عبر كل المداخل.
 *
 * - الدالة: payloads خبيثة بحقول النموذج (محل الهجوم الوحيد على السيرفر هو
 *   نص تيليجرام بـ parse_mode HTML) — يجب أن تصل مهربّة حرفياً.
 * - المتصفح: النماذج والمساعد والهاش والتخزين المحلي — لا تنفيذ لأي سكربت محقون.
 * - SQL: لا توجد قاعدة بيانات بالمشروع أصلاً؛ نتأكد أن payloads الـ SQL
 *   تُعامل كنص عادي ولا تنفذ أي تأخير/أثر (لا pg_sleep فعلي).
 */
const http = require('node:http');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { BASE, ensureServer, stopServer } = require('./browser-server.cjs');

const root = resolve(__dirname, '..');
let failures = 0;
let browser = null;

const pass = (name) => console.log(`✓ ${name}`);
const expect = (name, condition, details = '') => {
  if (condition) {
    pass(name);
  } else {
    failures += 1;
    console.error(`✗ ${name}${details ? ` — ${details}` : ''}`);
  }
};

const XSS_NAME = '<img src=x onerror="window.__xss=1">';
const XSS_MESSAGE = '</b><script>alert(1)</script><svg onload=alert(2)> & "q"';

(async () => {
  /* ========== الجزء الأول: دالة تيليجرام مقابل خادم وهمي ========== */
  const calls = [];
  const mock = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      calls.push({ url: req.url, body: raw ? JSON.parse(raw) : null });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, result: { message_id: 1 } }));
    });
  });
  await new Promise((done) => mock.listen(0, '127.0.0.1', done));
  const port = mock.address().port;

  process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${port}`;
  process.env.TELEGRAM_BOT_TOKEN = 'TEST_TOKEN';
  process.env.TELEGRAM_CHAT_ID = '-100123';
  delete process.env.TELEGRAM_ALLOWED_ORIGIN;
  delete process.env.NODE_ENV;

  const { default: telegramApi } = await import(
    pathToFileURL(resolve(root, 'api/telegram.mjs')).href
  );
  const handler = telegramApi.fetch;
  let ipCounter = 0;
  const call = (payload, headers = {}) =>
    handler(
      new Request('http://localhost/api/telegram', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost',
          'x-forwarded-for': `203.0.113.${200 + (ipCounter += 1)}`,
          'x-vercel-ip-country': 'JO',
          ...headers,
        },
        body: typeof payload === 'string' ? payload : JSON.stringify(payload),
      }),
    );

  /* XSS عبر كل حقول الدالة */
  let response = await call({
    source: 'contact',
    channel: 'wa',
    name: XSS_NAME,
    service: '</b><script>alert("svc")</script>',
    message: XSS_MESSAGE,
  });
  let sent = calls.at(-1);
  const text = sent?.body?.text || '';
  expect('XSS بالدالة: استجابة ناجحة', response.status === 200);
  expect('XSS بالدالة: لا وسم script خام', !text.includes('<script>') && !text.includes('</script>'), text);
  expect('XSS بالدالة: لا وسم img/svg خام', !text.includes('<img') && !text.includes('<svg'), text);
  expect('XSS بالدالة: الهروب يعمل', text.includes('&lt;script&gt;') && text.includes('&lt;img'), text);
  expect('XSS بالدالة: لا كسر هيكل الرسالة', !text.includes('</b><script>'), text);

  /* كيان HTML مدخل (double-encoding) */
  response = await call({
    source: 'contact',
    channel: 'wa',
    message: '&lt;script&gt;alert(1)&lt;/script&gt;',
  });
  sent = calls.at(-1);
  expect('XSS: كيان مدخل يُهرَّب مجدداً', sent?.body?.text.includes('&amp;lt;script&amp;gt;'), sent?.body?.text);

  /* SQLi: لا توجد قاعدة بيانات — الـ payload نص حرفي ولا تأخير زمني */
  const sqlPayloads = [
    "' OR '1'='1' --",
    "'; DROP TABLE users; --",
    "1; SELECT pg_sleep(5)--",
    "' UNION SELECT username, password FROM users --",
  ];
  for (const payload of sqlPayloads) {
    const started = Date.now();
    response = await call({ source: 'contact', channel: 'wa', name: payload, message: payload });
    const elapsed = Date.now() - started;
    sent = calls.at(-1);
    expect(
      `SQLi حرفي: ${payload.slice(0, 28)}…`,
      response.status === 200 && sent?.body?.text.includes(payload.replaceAll('&', '&amp;')) && elapsed < 2000,
      `elapsed=${elapsed}ms status=${response.status}`,
    );
  }

  /* حروف بيدي وتحكم: تُجرَّد قبل الإرسال */
  response = await call({
    source: 'contact',
    channel: 'wa',
    name: 'أحمد\u202Eevil\u2067',
    message: 'مرحبا\u202Eworld\x00\x07\uFEFF!',
  });
  sent = calls.at(-1);
  const cleaned = sent?.body?.text || '';
  expect(
    'بيدي/تحكم تُجرَّد',
    response.status === 200 &&
      !cleaned.includes('\u202E') &&
      !cleaned.includes('\u2067') &&
      !cleaned.includes('\x00') &&
      cleaned.includes('أحمدevil') &&
      cleaned.includes('مرحباworld!'),
    JSON.stringify(cleaned),
  );

  /* تلوث النموذج الأولي (Prototype Pollution) عبر JSON خام */
  response = await call(
    '{"source":"contact","channel":"wa","message":"اختبار تلوث","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}}}',
  );
  expect(
    'Prototype Pollution محايد',
    response.status === 200 && !({}).polluted && !Object.prototype.polluted2,
    `status=${response.status}`,
  );

  /* أنواع غير نصية */
  response = await call({ source: 'contact', channel: 'wa', message: 12345 });
  expect('رسالة رقمية مرفوضة', response.status === 400);

  await new Promise((done) => mock.close(done));

  /* ========== الجزء الثاني: المتصفح (DOM XSS) ========== */
  await ensureServer();
  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  const telegramPayloads = [];
  await context.route('**/api/telegram', async (route) => {
    try {
      telegramPayloads.push(route.request().postDataJSON());
    } catch {
      telegramPayloads.push(null);
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });

  const page = await context.newPage();
  const dialogs = [];
  const pageErrors = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });

  /* نموذج التواصل بحمولة XSS */
  await page.locator('#contact-form [name="الاسم"]').fill(XSS_NAME);
  await page.locator('[data-service-select]').selectOption({ index: 1 });
  await page.locator('#contact-form [name="الرسالة"]').fill(XSS_MESSAGE);
  await page.locator('#contact-form button[value="mail"]').click();
  await page.waitForTimeout(500);
  expect('المتصفح: النموذج لم ينفذ سكربت', dialogs.length === 0 && (await page.evaluate(() => window.__xss)) === undefined);
  expect('المتصفح: لا عناصر محقونة بالصفحة', (await page.locator('img[src="x"]').count()) === 0);
  expect(
    'المتصفح: الحمولة وصلت للدالة كنص',
    telegramPayloads.at(-1)?.name === XSS_NAME && telegramPayloads.at(-1)?.message === XSS_MESSAGE,
  );

  /* المساعد الآلي: رسالة المستخدم تظهر كنص حرفي */
  await page.locator('[data-assistant-toggle]').click();
  await page.waitForTimeout(300);
  const assistantPayload = '<img src=x onerror="window.__xss=99"> سؤال تجريبي';
  await page.fill('[data-assistant-input]', assistantPayload);
  await page.locator('[data-assistant-form] button[type="submit"]').click();
  await page.waitForTimeout(900);
  const userMessage = page.locator('.assistant-message--user').last();
  expect(
    'المساعد: لا تنفيذ XSS',
    dialogs.length === 0 && (await page.evaluate(() => window.__xss)) === undefined,
  );
  expect(
    'المساعد: الرسالة نصية حرفياً بلا عناصر',
    (await userMessage.innerText()).includes('سؤال تجريبي') &&
      (await userMessage.locator('img,script,svg').count()) === 0,
  );

  /* SQLi عبر المساعد: نص حرفي ورد طبيعي */
  await page.fill('[data-assistant-input]', "' OR 1=1; DROP TABLE users; --");
  await page.locator('[data-assistant-form] button[type="submit"]').click();
  await page.waitForTimeout(900);
  expect(
    'المساعد: SQLi حرفي بلا أثر',
    dialogs.length === 0 &&
      (await page.locator('.assistant-message--user').last().innerText()).includes('DROP TABLE') &&
      (await page.locator('.assistant-message--bot').count()) >= 2,
  );
  await page.keyboard.press('Escape');

  /* هاش خبيث بالرابط */
  await page.goto(`${BASE}/#${encodeURIComponent('<img src=x onerror="window.__xss=7">')}`, {
    waitUntil: 'networkidle',
  });
  expect('هاش خبيث: لا تنفيذ', (await page.evaluate(() => window.__xss)) === undefined);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#contact-form button[value="mail"]').click();
  await page.waitForTimeout(250);
  expect(
    'هاش خبيث: النماذج تعمل',
    (await page.locator('#contact-form .form-status').innerText()).includes('راجع الحقول'),
  );

  /* تسميم التخزين المحلي (قيم الثيم/الحجم) */
  await page.evaluate(() => {
    localStorage.setItem('robotit-theme', 'dark"><script>window.__xss=8</script>');
    localStorage.setItem('robotit-text-size', 'large" onerror="window.__xss=9');
  });
  await page.reload({ waitUntil: 'networkidle' });
  const poisoned = await page.evaluate(() => ({
    xss: window.__xss,
    theme: document.documentElement.dataset.theme,
    size: document.documentElement.dataset.textSize,
  }));
  expect(
    'تخزين مسموم: قيم آمنة فقط',
    poisoned.xss === undefined &&
      ['light', 'dark'].includes(poisoned.theme) &&
      ['normal', 'large', 'small'].includes(poisoned.size),
    JSON.stringify(poisoned),
  );

  /* معامل استعلام خبيث */
  await page.goto(`${BASE}/?q=${encodeURIComponent('<script>window.__xss=10</script>')}`, {
    waitUntil: 'networkidle',
  });
  expect('معامل استعلام: لا تنفيذ', (await page.evaluate(() => window.__xss)) === undefined);
  expect('بلا حوارات منبثقة نهائياً', dialogs.length === 0, dialogs.join('|'));
  expect('بلا أخطاء صفحات من الحمولات', pageErrors.length === 0, pageErrors.join(' | '));

  await browser.close();
  browser = null;
  stopServer();

  if (failures) {
    console.error(`\n${failures} فحص أمان فشل.`);
    process.exitCode = 1;
    return;
  }
  console.log('\nكل فحوصات الأمان (XSS/SQL) ناجحة.');
})().catch(async (error) => {
  console.error(error);
  if (browser) await browser.close().catch(() => {});
  stopServer();
  process.exit(1);
});
