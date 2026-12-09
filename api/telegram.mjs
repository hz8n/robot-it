/**
 * دالة Vercel: ترسل نسخة من رسائل الموقع إلى بوت تيليجرام.
 *
 * متغيرات البيئة المطلوبة على Vercel (Project → Settings → Environment Variables):
 *   TELEGRAM_BOT_TOKEN  — توكن البوت من BotFather
 *   TELEGRAM_CHAT_ID    — معرّف المحادثة أو المجموعة التي سيتلقى البوت الرسائل فيها
 * متغيرات اختيارية:
 *   TELEGRAM_ALLOWED_ORIGIN — أصل/أصول الموقع المسموحة (مفصولة بفواصل)
 *   TELEGRAM_API_BASE       — لتجاوز عنوان Telegram API في الاختبارات فقط
 */

const MAX_BODY_CHARS = 12_000;
const MAX_MESSAGE_CHARS = 1_500;

const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });

const escapeHtml = (value = '') =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/* نقبل النصوص فقط من الـ JSON — أي نوع آخر (object/array/number) يُعامل كفارغ.
   بدون هذا، كان message:{} يتحول لـ "[object Object]" ويمر بالتحقق. */
const asStr = (value) => (typeof value === 'string' ? value : '');

/* القص بعدّ النقاط البرمجية حتى لا ينكسر حرف مركّب (emoji) بنصف وحدة.
   ونجرّد حروف التحكم وحروف التوجيه البيدي (مثل U+202E) التي تعيد ترتيب
   النص المعروض وتمكّن من تزوير أسطر بالرسالة المرئية على تيليجرام. */
const clean = (value, max) =>
  [...String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')]
    .slice(0, max)
    .join('')
    .trim();

/* حقول سطر واحد: نطوي المسافات والأسطر الجديدة لمنع حقن أسطر مزيفة بالرسالة */
const cleanLine = (value, max) => clean(String(value ?? '').replace(/\s+/g, ' '), max);

/* حدّ طلبات بالذاكرة: 10 بالدقيقة لكل IP + حد عام 120 بالدقيقة لكل الدالة */
const RATE_LIMIT_PER_IP = 10;
const RATE_LIMIT_GLOBAL = 120;
const RATE_WINDOW_MS = 60_000;
const rateBuckets = new Map();

function hitBucket(key, limit) {
  const now = Date.now();
  let bucket = rateBuckets.get(key);

  if (!bucket || now - bucket.startedAt >= RATE_WINDOW_MS) {
    rateBuckets.set(key, { startedAt: now, count: 1 });
    bucket = rateBuckets.get(key);
  } else {
    bucket.count += 1;
  }

  /* منع نمو الخريطة بلا نهاية بهجمات تدوير IP: إخلاء الأقدم عند الامتلاء */
  if (rateBuckets.size > 1000) {
    for (const oldest of rateBuckets.keys()) {
      if (rateBuckets.size <= 1000) break;
      rateBuckets.delete(oldest);
    }
  }

  if (bucket.count > limit) {
    return Math.max(1, Math.ceil((bucket.startedAt + RATE_WINDOW_MS - now) / 1000));
  }
  return 0;
}

function rateLimited(request) {
  /* على Vercel تُستبدل ترويسة X-Forwarded-For بعنوان العميل الحقيقي فلا تُزوَّر */
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const ip = forwarded.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown';
  return hitBucket(`ip:${ip}`, RATE_LIMIT_PER_IP) || hitBucket('global', RATE_LIMIT_GLOBAL);
}

const channelLabel = (channel) => (channel === 'mail' ? 'البريد الإلكتروني' : 'واتساب');

function formattedDate() {
  try {
    return new Intl.DateTimeFormat('ar-JO', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Amman',
    }).format(new Date());
  } catch {
    return new Date().toISOString();
  }
}

/**
 * يحدد دولة الزائر من ترويسة Vercel ‏`x-vercel-ip-country` (رمز ISO من حرفين)،
 * ويعيد اسمها بالعربية. لا يتم إرسال عنوان IP نفسه.
 */
function resolveCountry(request) {
  const code = clean(
    request.headers.get('x-vercel-ip-country') || request.headers.get('x-country') || '',
    2,
  ).toUpperCase();

  if (code) {
    try {
      const localized = new Intl.DisplayNames(['ar'], { type: 'region' }).of(code);
      if (localized) return localized;
    } catch {
      return code;
    }
  }

  return 'غير معروفة';
}

function formatMessage(data) {
  const isSuggestion = data.source === 'suggestions';
  const lines = [isSuggestion ? '<b>اقتراح جديد على الموقع</b>' : '<b>رسالة جديدة من الموقع</b>'];

  lines.push(`<b>الاسم:</b> ${data.name ? escapeHtml(data.name) : 'غير مذكور'}`);
  lines.push(`<b>الدولة:</b> ${escapeHtml(data.country)}`);
  if (data.service) lines.push(`<b>الخدمة:</b> ${escapeHtml(data.service)}`);
  if (data.topic) lines.push(`<b>نوع الاقتراح:</b> ${escapeHtml(data.topic)}`);
  lines.push(`<b>طريقة الإرسال:</b> ${channelLabel(data.channel)}`);
  lines.push('');
  lines.push(`<b>${isSuggestion ? 'الاقتراح' : 'الرسالة'}:</b>`);
  lines.push(escapeHtml(data.message));
  lines.push('');
  lines.push(`<i>${formattedDate()}</i>`);

  return lines.join('\n').slice(0, 4000);
}

async function readBodyLimited(request) {
  /* نقرأ الجسم على قطع ونوقف فور تجاوز الحد — بدل تحميله كاملاً بالذاكرة ثم الفحص */
  if (!request.body?.getReader) {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) {
      const error = new Error('too_large');
      error.tooLarge = true;
      throw error;
    }
    return text;
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = '';
  let bytes = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BODY_CHARS) {
      await reader.cancel().catch(() => {});
      const error = new Error('too_large');
      error.tooLarge = true;
      throw error;
    }
    raw += decoder.decode(value, { stream: true });
  }
  raw += decoder.decode();
  return raw;
}

export async function handleTelegram(request) {
  if (request.method !== 'POST') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }

  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    return json({ ok: false, error: 'telegram_not_configured' }, 503);
  }

  const allowedOrigins = (process.env.TELEGRAM_ALLOWED_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origin = request.headers.get('origin') || '';

  if (allowedOrigins.length) {
    /* عند ضبط الأصول المسموحة نلزم وجود Origin مطابق — طلبات المتصفح الشرعية ترسله دائماً */
    if (!allowedOrigins.includes(origin)) {
      return json({ ok: false, error: 'forbidden_origin' }, 403);
    }
  } else {
    /* افتراضياً: نفس الأصل فقط (Origin == أصل الطلب نفسه) حتى بدون ضبط متغيرات */
    let sameOrigin = '';
    try {
      const url = new URL(request.url);
      const host = request.headers.get('x-forwarded-host') || url.host;
      const proto = (request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '')).trim();
      sameOrigin = `${proto}://${host}`;
    } catch {
      sameOrigin = '';
    }
    if (!origin || origin !== sameOrigin) {
      return json({ ok: false, error: 'forbidden_origin' }, 403);
    }
  }

  if (!(request.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
    return json({ ok: false, error: 'unsupported_media_type' }, 415);
  }

  const retryAfter = rateLimited(request);
  if (retryAfter > 0) {
    return json({ ok: false, error: 'rate_limited' }, 429, { 'Retry-After': String(retryAfter) });
  }

  let raw;
  try {
    raw = await readBodyLimited(request);
  } catch (error) {
    if (error?.tooLarge) {
      return json({ ok: false, error: 'too_large' }, 413);
    }
    return json({ ok: false, error: 'invalid_body' }, 400);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return json({ ok: false, error: 'invalid_payload' }, 400);
  }

  /* حقل خفي: تعبئته تعني أن المرسل روبوت، نتجاهله بهدوء */
  if (cleanLine(asStr(data.website), 200)) {
    return json({ ok: true, skipped: true });
  }

  const message = clean(asStr(data.message), MAX_MESSAGE_CHARS);
  if (message.length < 2) {
    return json({ ok: false, error: 'invalid_message' }, 400);
  }

  const payload = {
    source: data.source === 'suggestions' ? 'suggestions' : 'contact',
    channel: data.channel === 'mail' ? 'mail' : 'wa',
    name: cleanLine(asStr(data.name), 80),
    service: cleanLine(asStr(data.service), 120),
    topic: cleanLine(asStr(data.topic), 120),
    message,
    country: resolveCountry(request),
  };

  /* تجاوز عنوان API للاختبارات فقط — يُتجاهل بالإنتاج منعاً لتسريب التوكن لخادم غريب لو ضُبط بالخطأ */
  const apiBaseRaw =
    process.env.NODE_ENV === 'production'
      ? 'https://api.telegram.org'
      : process.env.TELEGRAM_API_BASE || 'https://api.telegram.org';
  const apiBase = apiBaseRaw.replace(/\/+$/, '');
  const telegramUrl = `${apiBase}/bot${token}/sendMessage`;
  const telegramBody = JSON.stringify({
    chat_id: chatId,
    text: formatMessage(payload),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  });

  /* محاولتان كحد أقصى: الثانية فقط عند فشل شبكة أو خطأ خادم عابر من تيليجرام */
  let response = null;
  let lastErrorName = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(telegramUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: telegramBody,
        signal: AbortSignal.timeout(4000),
      });
      lastErrorName = null;
      if (response.ok || response.status < 500 || attempt === 1) break;
    } catch (error) {
      response = null;
      lastErrorName = error?.name || 'fetch_error';
      if (attempt === 1) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  if (!response) {
    /* نسجّل اسم الخطأ فقط — رسائل fetch قد تحتوي الرابط والتوكن */
    console.error('Telegram request failed:', lastErrorName || 'unknown');
    return json({ ok: false, error: 'telegram_unreachable' }, 502);
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) {
    console.error('Telegram API error:', response.status, result?.description || 'unknown');
    return json({ ok: false, error: 'telegram_error' }, 502);
  }

  return json({ ok: true });
}

export default {
  fetch: handleTelegram,
};
