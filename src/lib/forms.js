import { site } from '../data/site.js';

function openNewTab(url) {
  let opened = null;
  try {
    opened = window.open(url, '_blank');
  } catch {
    opened = null;
  }
  if (!opened) return false;
  try {
    opened.opener = null;
  } catch {
    /* بعض المتصفحات تمنع تعديل المرجع */
  }
  return true;
}

function openExternal(url) {
  if (/^(mailto|tel):/i.test(url)) {
    window.location.href = url;
    return;
  }

  let isFramed = false;
  try {
    isFramed = window.top !== window;
  } catch {
    isFramed = true;
  }

  if (isFramed) {
    if (openNewTab(url)) return;
    try {
      window.top.location.href = url;
      return;
    } catch {
      /* نكمل بالطريقة العادية */
    }
  }

  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);

  if (isMobile) {
    window.location.href = url;
    return;
  }

  if (!openNewTab(url)) window.location.href = url;
}

function getFieldError(field) {
  const value = field.value.trim();
  if (field.required && !value) {
    return field.tagName === 'SELECT' ? 'اختر خياراً من القائمة.' : 'هذا الحقل مطلوب.';
  }
  const minLength = Number(field.getAttribute('minlength') || 0);
  if (value && minLength && value.length < minLength) {
    return `اكتب ${minLength} أحرف على الأقل.`;
  }
  return '';
}

function setFieldError(field, message) {
  const wrapper = field.closest('.form-field');
  const error = wrapper?.querySelector('.form-error');
  if (error) error.textContent = message;
  if (message) {
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.removeAttribute('aria-invalid');
  }
}

function buildMessage(form, title) {
  const lines = [title];
  [...form.elements].forEach((field) => {
    if (!field.name || field.disabled || field.name === 'website') return;
    if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(field.tagName)) return;
    if (field.type === 'submit' || field.type === 'button' || field.type === 'hidden') return;
    const value = field.value.trim();
    if (value) lines.push(`${field.name}: ${value}`);
  });
  return lines.join('\n');
}

const TELEGRAM_ENDPOINT = '/api/telegram';

function sendTelegramCopy(form, channel) {
  if (window.location.protocol === 'file:') return;

  const read = (name) => {
    const field = form.elements.namedItem(name);
    return field && 'value' in field ? field.value.trim() : '';
  };

  const source = form.dataset.formSource === 'suggestions' ? 'suggestions' : 'contact';
  const payload = {
    source,
    channel,
    name: read('الاسم'),
    service: source === 'contact' ? read('الخدمة') : '',
    topic: source === 'suggestions' ? read('نوع الاقتراح') : '',
    message: read(source === 'contact' ? 'الرسالة' : 'الاقتراح'),
    website: read('website'),
    page: window.location.pathname,
  };

  try {
    fetch(TELEGRAM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* إشعار تيليجرام إضافي؛ لا نعطّل واتساب أو الإيميل إذا فشل */
  }
}

function showStatus(status, message, url, channel) {
  status.hidden = false;
  status.className = 'form-status is-success';
  status.textContent = message;
  if (url) {
    const link = document.createElement('a');
    link.href = url;
    link.textContent = channel === 'mail' ? 'اضغط هنا إذا ما فتح الإيميل' : 'اضغط هنا إذا ما فتح واتساب';
    if (channel !== 'mail') {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    status.append(' ', link);
  }
}

function setupForm(form) {
  const status = form.querySelector('.form-status');
  const fields = [...form.querySelectorAll('input, select, textarea')].filter(
    (field) => field.name && !field.disabled,
  );
  const title = form.dataset.formTitle || 'رسالة من موقع ROBOT IT';

  fields.forEach((field) => {
    const clear = () => {
      if (field.getAttribute('aria-invalid') === 'true') setFieldError(field, '');
      if (status && !status.hidden && status.classList.contains('is-error')) {
        status.hidden = true;
      }
    };
    field.addEventListener('input', clear);
    field.addEventListener('change', clear);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    let firstInvalid = null;
    fields.forEach((field) => {
      const message = getFieldError(field);
      setFieldError(field, message);
      if (message && !firstInvalid) firstInvalid = field;
    });

    if (firstInvalid) {
      if (status) {
        status.hidden = false;
        status.className = 'form-status is-error';
        status.textContent = 'راجع الحقول المحددة قبل الإرسال.';
      }
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    const channel = event.submitter?.value === 'mail' ? 'mail' : 'wa';

    sendTelegramCopy(form, channel);

    const message = buildMessage(form, title);
    const subject = encodeURIComponent(title);
    const body = encodeURIComponent(message);
    const url =
      channel === 'mail'
        ? `mailto:${site.email}?subject=${subject}&body=${body}`
        : `https://wa.me/${site.whatsapp}?text=${body}`;

    if (status) {
      const readyText =
        channel === 'mail'
          ? 'رسالتك جاهزة. افتح الإيميل واضغط إرسال.'
          : 'رسالتك جاهزة. افتح واتساب واضغط إرسال.';
      showStatus(status, readyText, url, channel);
    }

    openExternal(url);
  });
}

export function initForms() {
  document.querySelectorAll('[data-form]').forEach(setupForm);
}
