const { chromium } = require('playwright');
const { BASE, ensureServer, stopServer } = require('./browser-server.cjs');
let failures = 0;
const pass = (name) => console.log(`✓ ${name}`);
const fail = (name, error) => {
  failures += 1;
  console.error(`✗ ${name}: ${error}`);
};
const expect = (name, condition, details = '') => {
  if (condition) pass(name);
  else fail(name, details || 'failed');
};

let browser = null;

(async () => {
  await ensureServer();
  browser = await chromium.launch();
  const errors = [];

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });

  /* نعترض إشعارات تيليجرام ونتحقق من محتواها بدل إرسالها فعلياً */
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
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`http ${response.status()}: ${response.url()}`);
  });

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });

  /* المحتوى الديناميكي */
  expect('خدمات مرسومة', (await page.locator('.service-card').count()) === 6);
  expect('مشاريع مرسومة', (await page.locator('.project-card').count()) === 4);
  expect('خيارات الخدمة + placeholder', (await page.locator('[data-service-select] option').count()) === 8);
  expect('طرق تواصل مرسومة', (await page.locator('.contact-method').count()) === 5);
  expect(
    'شعار الموقع محمّل',
    await page.locator('.site-header .brand__logo').evaluate((img) => img.complete && img.naturalWidth > 0),
  );

  /* هاش مصنوعي غير صالح لا يجب أن يعطّل تهيئة الموقع (النماذج والمساعد) */
  await page.goto(BASE + '/#%5B', { waitUntil: 'networkidle' });
  await page.locator('#contact-form button[value="mail"]').click();
  await page.waitForTimeout(250);
  expect(
    'هاش خبيث لا يكسر النماذج',
    (await page.locator('#contact-form .form-status').innerText()).includes('راجع الحقول'),
  );
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });

  /* التنقل بالهاش */
  await page.locator('.main-nav__link[data-nav-id="projects"]').click();
  await page.waitForTimeout(250);
  expect('التنقل إلى المشاريع', page.url().endsWith('#projects'), page.url());

  /* اختيار خدمة تلقائي */
  await page.locator('.service-card [data-service]').first().click();
  await page.waitForTimeout(400);
  const prefill = await page.evaluate(() => ({
    hash: window.location.hash,
    value: document.querySelector('[data-service-select]').value,
  }));
  expect('تعبئة الخدمة من الرابط', prefill.hash === '#contact' && prefill.value === 'تصميم وبرمجة المواقع', JSON.stringify(prefill));

  /* التحقق من النموذج */
  await page.locator('#contact-form button[value="wa"]').click();
  await page.waitForTimeout(150);
  const validation = await page.evaluate(() => ({
    nameError: document.querySelector('#contact-name-error').textContent,
    messageError: document.querySelector('#contact-message-error').textContent,
    status: document.querySelector('#contact-form .form-status').textContent,
    focused: document.activeElement.id,
  }));
  expect(
    'رسائل أخطاء النموذج',
    validation.nameError.length > 0 && validation.messageError.length > 0 && validation.status.includes('راجع'),
    JSON.stringify(validation),
  );
  expect('التركيز على أول حقل خاطئ', validation.focused === 'contact-name', validation.focused);

  /* إرسال عبر واتساب */
  await page.fill('#contact-name', 'أحمد');
  await page.selectOption('#contact-service', 'تطوير التطبيقات');
  await page.fill('#contact-message', 'أريد تطبيقاً لحجز المواعيد في عيادتي.');
  const popupPromise = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
  await page.locator('#contact-form button[value="wa"]').click();
  const popup = await popupPromise;
  const sendState = await page.evaluate(() => {
    const status = document.querySelector('#contact-form .form-status');
    return {
      text: status.textContent,
      link: status.querySelector('a')?.href || '',
      nameInvalid: document.querySelector('#contact-name').getAttribute('aria-invalid'),
    };
  });
  expect('حالة نجاح الإرسال', sendState.text.includes('جاهزة') && sendState.text.includes('واتساب'), sendState.text);
  expect('رابط واتساب جاهز', sendState.link.startsWith('https://wa.me/962779122780?text='), sendState.link);
  expect(
    'فتح واتساب',
    Boolean(popup && /wa\.me|whatsapp\.com/.test(popup.url()) && popup.url().includes('962779122780')),
    popup ? popup.url() : 'no popup',
  );
  if (popup) await popup.close();

  await page.waitForTimeout(250);
  const waTelegram = telegramPayloads.at(-1);
  expect(
    'إشعار تيليجرام عبر واتساب',
    Boolean(
      waTelegram &&
        waTelegram.source === 'contact' &&
        waTelegram.channel === 'wa' &&
        waTelegram.name === 'أحمد' &&
        waTelegram.service === 'تطوير التطبيقات' &&
        waTelegram.message.includes('حجز المواعيد'),
    ),
    JSON.stringify(waTelegram),
  );

  /* إرسال عبر الإيميل: نتحقق من الرسالة والرابط */
  await page.locator('#contact-form button[value="mail"]').click();
  const mailState = await page.evaluate(() => {
    const status = document.querySelector('#contact-form .form-status');
    return { text: status.textContent, link: status.querySelector('a')?.href || '' };
  });
  expect('حالة نجاح البريد', mailState.text.includes('جاهزة'), mailState.text);
  expect('رابط البريد جاهز', mailState.link.startsWith('mailto:robott10itt@gmail.com'), mailState.link);

  await page.waitForTimeout(250);
  const mailTelegram = telegramPayloads.at(-1);
  expect(
    'إشعار تيليجرام عبر الإيميل',
    Boolean(mailTelegram && mailTelegram.source === 'contact' && mailTelegram.channel === 'mail'),
    JSON.stringify(mailTelegram),
  );

  /* الثيم */
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(100);
  const dark = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    stored: localStorage.getItem('robotit-theme'),
  }));
  expect('الوضع الداكن', dark.theme === 'dark' && dark.stored === 'dark', JSON.stringify(dark));
  await page.reload({ waitUntil: 'networkidle' });
  expect('ثبات الوضع الداكن', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await page.locator('[data-theme-toggle]').click();

  /* حجم النص */
  await page.locator('[data-text-size-toggle]').click();
  expect('تكبير النص', (await page.evaluate(() => document.documentElement.dataset.textSize)) === 'large');
  await page.reload({ waitUntil: 'networkidle' });
  expect('ثبات حجم النص', (await page.evaluate(() => document.documentElement.dataset.textSize)) === 'large');

  /* المساعد */
  await page.locator('[data-assistant-toggle]').click();
  await page.waitForTimeout(150);
  expect('فتح المساعد', await page.locator('.assistant-panel').isVisible());
  expect('رسالة الترحيب', (await page.locator('.assistant-message').first().innerText()).includes('مساعد ROBOT IT'));
  expect('بدء المحادثة بدون قائمة مزدحمة', (await page.locator('.assistant-link').count()) === 0);
  await page.locator('[data-quick-reply="كيف أتواصل معكم؟"]').click();
  await page.waitForTimeout(800);
  expect('روابط التواصل في المساعد', (await page.locator('.assistant-link').count()) === 5);
  await page.locator('[data-quick-reply="كم الأسعار؟"]').click();
  await page.waitForTimeout(800);
  const assistantMessages = await page.locator('.assistant-message').allInnerTexts();
  expect(
    'رد المساعد عن الأسعار',
    assistantMessages.some((message) => message.includes('تواصل معنا') && message.includes('مشروعك')),
    assistantMessages.join(' | '),
  );
  await page.fill('[data-assistant-input]', 'شو خدماتكم؟');
  await page.locator('[data-assistant-form] button[type="submit"]').click();
  await page.waitForTimeout(500);
  const serviceReply = await page.locator('.assistant-message').last().innerText();
  expect('رد المساعد عن الخدمات', serviceReply.includes('خدماتنا') || serviceReply.includes('المواقع'), serviceReply);
  await page.keyboard.press('Escape');
  expect('إغلاق المساعد', !(await page.locator('.assistant-panel').isVisible()));

  /* صفحة الاقتراحات */
  await page.locator('.main-nav__link[data-nav-id="suggestions"]').click();
  await page.waitForLoadState('networkidle');
  expect('الانتقال لصفحة الاقتراحات', page.url().includes('/suggestions.html'), page.url());
  expect('العنصر النشط', (await page.locator('.main-nav__link[aria-current="page"]').innerText()) === 'اقتراحات');
  expect('خيارات الاقتراح + placeholder', (await page.locator('[data-topic-select] option').count()) === 7);
  await page.locator('#suggestion-form button[value="wa"]').click();
  const suggestionErrors = await page.evaluate(() => ({
    topic: document.querySelector('#suggestion-topic-error').textContent,
    message: document.querySelector('#suggestion-message-error').textContent,
  }));
  expect('التحقق من نموذج الاقتراح', suggestionErrors.topic && suggestionErrors.message, JSON.stringify(suggestionErrors));
  await page.selectOption('#suggestion-topic', 'فكرة جديدة');
  await page.fill('#suggestion-message', 'أقترح إضافة قسم يعرض آراء العملاء.');
  await page.locator('#suggestion-form button[value="wa"]').click();
  const suggestionStatus = await page.locator('#suggestion-form .form-status').innerText();
  expect('نجاح إرسال الاقتراح', suggestionStatus.includes('رسالتك جاهزة'), suggestionStatus);

  await page.waitForTimeout(250);
  const suggestionTelegram = telegramPayloads.at(-1);
  expect(
    'إشعار تيليجرام للاقتراح',
    Boolean(
      suggestionTelegram &&
        suggestionTelegram.source === 'suggestions' &&
        suggestionTelegram.channel === 'wa' &&
        suggestionTelegram.topic === 'فكرة جديدة' &&
        suggestionTelegram.message.includes('آراء العملاء'),
    ),
    JSON.stringify(suggestionTelegram),
  );
  expect('عدد إشعارات تيليجرام', telegramPayloads.length === 3, `count=${telegramPayloads.length}`);

  /* تطبيق قابل للتثبيت PWA — سطح مكتب */
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const pwaManifest = await page.evaluate(async () => {
    const response = await fetch('manifest.webmanifest');
    return response.json();
  });
  expect(
    'مانيفست التطبيق صالح',
    pwaManifest.display === 'standalone' && pwaManifest.icons.some((icon) => icon.sizes === '192x192'),
    JSON.stringify(pwaManifest),
  );
  expect('زر تثبيت التطبيق ظاهر', await page.locator('[data-install-btn]').isVisible());
  expect('شريط التثبيت العلوي ظاهر', await page.locator('[data-install-strip]').isVisible());
  await page.locator('[data-install-action]').click();
  await page.waitForTimeout(250);
  expect('فتح تعليمات التثبيت', await page.locator('[data-install-panel]').isVisible());
  expect('خطوات التثبيت مكتملة', (await page.locator('[data-install-steps] li').count()) === 3);
  await page.locator('[data-install-close]').click();
  expect('إغلاق تعليمات التثبيت', !(await page.locator('[data-install-panel]').isVisible()));
  await page.locator('[data-install-strip-close]').click();
  expect('إخفاء شريط التثبيت', !(await page.locator('[data-install-strip]').isVisible()));
  await page.reload({ waitUntil: 'networkidle' });
  expect('يبقى الشريط مخفياً بعد الإغلاق', !(await page.locator('[data-install-strip]').isVisible()));

  /* شريط أقسام الموبايل */
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobile.newPage();
  mobilePage.on('pageerror', (error) => errors.push(`mobile pageerror: ${error.message}`));
  await mobilePage.goto(BASE + '/', { waitUntil: 'networkidle' });
  expect('إخفاء القائمة الرئيسية على الموبايل', !(await mobilePage.locator('.main-nav').isVisible()));
  expect('ظهور شريط الأقسام', await mobilePage.locator('[data-section-bar]').isVisible());
  expect('روابط الأقسام في الشريط', (await mobilePage.locator('[data-section-bar] [data-nav-id]').count()) === 6);
  expect(
    'تمييز القسم الحالي في الشريط',
    (await mobilePage.locator('[data-section-bar] [data-nav-id="home"]').getAttribute('class')).includes('is-active'),
  );
  await mobilePage.locator('[data-section-bar] [data-nav-id="contact"]').click();
  await mobilePage.waitForTimeout(600);
  expect('الانتقال لقسم التواصل', mobilePage.url().endsWith('#contact'), mobilePage.url());
  expect(
    'تحديث القسم النشط بعد التنقل',
    (await mobilePage.locator('[data-section-bar] [data-nav-id="contact"]').getAttribute('class')).includes('is-active') &&
      (await mobilePage.locator('[data-section-bar] [data-nav-id="contact"]').getAttribute('aria-current')) === 'location',
  );
  expect(
    'ثبات الهيدر وشريط الأقسام أثناء التمرير',
    await mobilePage.evaluate(() => Math.abs(document.querySelector('.site-header').getBoundingClientRect().top) < 1),
  );
  expect('زر التثبيت ظاهر على الموبايل', await mobilePage.locator('[data-install-btn]').isVisible());
  await mobilePage.locator('[data-install-btn]').click();
  await mobilePage.waitForTimeout(250);
  expect(
    'تعليمات التثبيت على الموبايل',
    (await mobilePage.locator('[data-install-panel]').isVisible()) &&
      (await mobilePage.locator('[data-install-steps] li').count()) === 3,
  );
  await mobilePage.locator('[data-install-close]').click();

  /* منع التمرير الأفقي */
  for (const width of [1440, 1024, 900, 768, 640, 480, 390, 360, 320]) {
    await mobilePage.setViewportSize({ width, height: 900 });
    await mobilePage.goto(BASE + '/', { waitUntil: 'networkidle' });
    const overflow = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(`لا تمرير أفقي عند ${width}px`, overflow <= 1, `overflow=${overflow}`);
  }

  /* روابط سليمة */
  const linkAudit = await page.evaluate(() =>
    [...document.querySelectorAll('a')].map((link) => link.getAttribute('href')).filter((href) => !href || href === '#'),
  );
  expect('لا روابط فارغة', linkAudit.length === 0, `count=${linkAudit.length}`);

  expect('لا أخطاء في الكونسول أو الشبكة', errors.length === 0, errors.join(' | '));

  await browser.close();
  browser = null;
  stopServer();

  if (failures) {
    console.error(`\n${failures} اختبار/اختبارات فشلت.`);
    process.exitCode = 1;
    return;
  }
  console.log('\nكل اختبارات الموقع ناجحة.');
})().catch(async (error) => {
  console.error(error);
  if (browser) await browser.close().catch(() => {});
  stopServer();
  process.exit(1);
});
