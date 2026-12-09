/**
 * يختبر دالة تيليجرام محلياً مقابل خادم وهمي — بدون توكن أو شبكة حقيقية.
 */
const http = require('node:http');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const root = resolve(__dirname, '..');
let failures = 0;

const pass = (name) => console.log(`✓ ${name}`);
const expect = (name, condition, details = '') => {
  if (condition) {
    pass(name);
  } else {
    failures += 1;
    console.error(`✗ ${name}${details ? ` — ${details}` : ''}`);
  }
};

(async () => {
  const calls = [];
  let failNextTelegram = 0;
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      calls.push({
        url: req.url,
        method: req.method,
        body: raw ? JSON.parse(raw) : null,
      });
      if (failNextTelegram > 0) {
        failNextTelegram -= 1;
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, description: 'temporary failure' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, result: { message_id: 1 } }));
    });
  });

  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();

  process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${port}`;
  process.env.TELEGRAM_BOT_TOKEN = 'TEST_TOKEN';
  process.env.TELEGRAM_CHAT_ID = '-100123';
  delete process.env.TELEGRAM_ALLOWED_ORIGIN;

  const { default: telegramApi } = await import(
    pathToFileURL(resolve(root, 'api/telegram.mjs')).href
  );
  const handler = telegramApi.fetch;

  const call = (payload, { headers = {} } = {}) =>
    handler(
      new Request('http://localhost/api/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost', ...headers },
        body: JSON.stringify(payload),
      }),
    );

  try {
    /* رسالة تواصل عبر واتساب */
    let response = await call(
      {
        source: 'contact',
        channel: 'wa',
        name: 'أحمد <b>',
        service: 'تطوير التطبيقات',
        message: 'أريد تطبيقاً <script>alert(1)</script> لحجز المواعيد.',
      },
      { headers: { 'x-vercel-ip-country': 'JO', 'x-forwarded-for': '203.0.113.10' } },
    );
    let data = await response.json();
    let sent = calls.at(-1);

    expect('استجابة ناجحة', response.status === 200 && data.ok === true, JSON.stringify(data));
    expect('استدعاء Telegram API', Boolean(sent && sent.url.includes('/botTEST_TOKEN/sendMessage')), sent?.url);
    expect('معرّف المحادثة صحيح', sent?.body?.chat_id === '-100123');
    expect('حماية HTML', sent?.body?.text.includes('&lt;script&gt;') && !sent?.body?.text.includes('<script>'));
    expect('تضمين الاسم والخدمة', sent?.body?.text.includes('أحمد') && sent?.body?.text.includes('تطوير التطبيقات'));
    expect('الدولة من Vercel', sent?.body?.text.includes('الدولة:</b> الأردن'), sent?.body?.text);
    expect('ذكر طريقة الإرسال', sent?.body?.text.includes('واتساب'));
    expect('إعدادات Telegram', sent?.body?.parse_mode === 'HTML');

    /* اقتراح عبر الإيميل */
    const beforeSuggestion = calls.length;
    response = await call(
      {
        source: 'suggestions',
        channel: 'mail',
        name: '',
        topic: 'فكرة جديدة',
        message: 'أقترح إضافة قسم يعرض آراء العملاء.',
      },
      { headers: { 'x-vercel-ip-country': 'US', 'x-forwarded-for': '203.0.113.11' } },
    );
    data = await response.json();
    sent = calls.at(-1);

    expect('اقتراح عبر الإيميل', response.status === 200 && calls.length === beforeSuggestion + 1);
    expect(
      'تمييز نوع الرسالة',
      sent?.body?.text.includes('اقتراح جديد') && sent?.body?.text.includes('البريد الإلكتروني'),
    );
    expect('الدولة من ترويسة Vercel', sent?.body?.text.includes('الدولة:</b> الولايات المتحدة'));
    expect('اسم غير مذكور', sent?.body?.text.includes('الاسم:</b> غير مذكور'));

    /* افتراضياً (بدون ضبط أصول): نفس الأصل فقط */
    response = await call(
      { source: 'contact', channel: 'wa', message: 'رسالة من أصل غريب' },
      { headers: { Origin: 'https://evil.example' } },
    );
    data = await response.json();
    expect('رفض أصل غريب افتراضياً', response.status === 403 && data.error === 'forbidden_origin');

    /* فحص الأصل عند ضبطه: غياب Origin أو أصل غير مطابق يُرفض */
    process.env.TELEGRAM_ALLOWED_ORIGIN = 'https://allowed.example';
    response = await call({ source: 'contact', channel: 'wa', message: 'رسالة اختبار' });
    data = await response.json();
    expect('رفض أصل غير مطابق', response.status === 403 && data.error === 'forbidden_origin');

    response = await call(
      { source: 'contact', channel: 'wa', message: 'رسالة اختبار' },
      { headers: { Origin: '' } },
    );
    expect('رفض طلب بدون Origin عند ضبط الأصول', response.status === 403);

    response = await call(
      { source: 'contact', channel: 'wa', message: 'رسالة اختبار' },
      { headers: { Origin: 'https://allowed.example', 'x-forwarded-for': '203.0.113.12' } },
    );
    expect('قبول الأصل المطابق', response.status === 200);
    delete process.env.TELEGRAM_ALLOWED_ORIGIN;

    /* نوع المحتوى يجب أن يكون JSON */
    response = await handler(
      new Request('http://localhost/api/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain', Origin: 'http://localhost' },
        body: '{}',
      }),
    );
    data = await response.json();
    expect('رفض نوع محتوى غير JSON', response.status === 415 && data.error === 'unsupported_media_type');

    /* حقن أسطر جديدة بالاسم لا يكوّن سطر دولة مزيفاً */
    response = await call(
      {
        source: 'contact',
        channel: 'wa',
        name: 'أحمد\nالدولة: مزيفة',
        message: 'رسالة اختبار.',
      },
      { headers: { 'x-forwarded-for': '203.0.113.13' } },
    );
    sent = calls.at(-1);
    const countryLines = (sent?.body?.text || '').split('\n').filter((line) => line.includes('الدولة:</b>'));
    expect('منع حقن سطر دولة مزيف', response.status === 200 && countryLines.length === 1, sent?.body?.text);

    /* إعادة محاولة واحدة عند فشل تيليجرام العابر */
    const beforeRetry = calls.length;
    failNextTelegram = 1;
    response = await call(
      { source: 'contact', channel: 'wa', message: 'رسالة تحتاج إعادة محاولة.' },
      { headers: { 'x-forwarded-for': '203.0.113.14' } },
    );
    data = await response.json();
    expect(
      'إعادة محاولة عند فشل عابر',
      response.status === 200 && data.ok === true && calls.length === beforeRetry + 2,
      `calls=${calls.length - beforeRetry}`,
    );

    /* أنواع JSON غير النصية لا تتحول لنصوص وهمية */
    response = await call({ source: 'contact', channel: 'wa', message: {} });
    data = await response.json();
    expect('رفض رسالة غير نصية', response.status === 400 && data.error === 'invalid_message', JSON.stringify(data));

    response = await call(
      { source: 'contact', channel: 'wa', name: 12345, message: 'رسالة باسم رقمي.' },
      { headers: { 'x-forwarded-for': '203.0.113.16' } },
    );
    sent = calls.at(-1);
    expect('تجاهل الاسم غير النصي', response.status === 200 && sent?.body?.text.includes('الاسم:</b> غير مذكور'));

    /* جسم ضخم يُقطع أثناء القراءة قبل التحميل الكامل */
    response = await call({ source: 'contact', channel: 'wa', message: 'أ'.repeat(13_000) });
    data = await response.json();
    expect('رفض الجسم الضخم 413', response.status === 413 && data.error === 'too_large');

    /* بالإنتاج يُتجاهل TELEGRAM_API_BASE حتى لا يُسرّب التوكن لخادم آخر */
    process.env.NODE_ENV = 'production';
    const beforeProdGate = calls.length;
    response = await call(
      { source: 'contact', channel: 'wa', message: 'رسالة بوضع الإنتاج.' },
      { headers: { 'x-forwarded-for': '203.0.113.17' } },
    );
    expect(
      'تجاهل عنوان API بالوضع الإنتاجي',
      response.status === 502 && calls.length === beforeProdGate,
      `status=${response.status} mockCalls=${calls.length - beforeProdGate}`,
    );
    delete process.env.NODE_ENV;

    /* حقل السبام */
    const beforeSpam = calls.length;
    response = await call({
      source: 'contact',
      channel: 'wa',
      message: 'رسالة تجريبية',
      website: 'https://spam.example',
    });
    data = await response.json();
    expect('تجاهل السبام بهدوء', response.status === 200 && data.skipped === true && calls.length === beforeSpam);

    /* تحقق المدخلات */
    response = await call({ source: 'contact', channel: 'wa', message: '' });
    data = await response.json();
    expect('رفض الرسالة الفارغة', response.status === 400 && data.error === 'invalid_message', JSON.stringify(data));

    response = await handler(
      new Request('http://localhost/api/telegram', { method: 'GET' }),
    );
    expect('رفض طلب GET', response.status === 405);

    /* حد الطلبات: بعد 10 طلبات بالدقيقة من نفس الـ IP يأتي 429 */
    const beforeRate = calls.length;
    const rateStatuses = [];
    for (let i = 0; i < 12; i += 1) {
      const rateResponse = await call(
        { source: 'contact', channel: 'wa', message: `رسالة حد الطلبات ${i}` },
        { headers: { 'x-forwarded-for': '203.0.113.99' } },
      );
      rateStatuses.push(rateResponse.status);
    }
    expect('تفعيل حد الطلبات 429', rateStatuses.includes(429), rateStatuses.join(','));
    expect('إيقاف الزيادة بعد الحد', calls.length - beforeRate === 10, `sent=${calls.length - beforeRate}`);

    /* غياب الإعدادات */
    delete process.env.TELEGRAM_BOT_TOKEN;
    response = await call({ source: 'contact', channel: 'wa', message: 'رسالة' });
    data = await response.json();
    expect(
      'تنبيه عند غياب الإعدادات',
      response.status === 503 && data.error === 'telegram_not_configured',
      JSON.stringify(data),
    );
    process.env.TELEGRAM_BOT_TOKEN = 'TEST_TOKEN';
  } finally {
    await new Promise((done) => server.close(done));
  }

  if (failures) {
    console.error(`\n${failures} اختبار/اختبارات فشلت.`);
    process.exitCode = 1;
    return;
  }
  console.log('\nكل اختبارات دالة تيليجرام ناجحة.');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
