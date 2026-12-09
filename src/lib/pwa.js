/**
 * تطبيق قابل للتثبيت (PWA):
 * - يسجّل الـ Service Worker في نسخة الإنتاج فقط (`npm run build` / Vercel).
 * - يعرض زر «ثبّت التطبيق» في الهيدر وشريطاً رفيعاً أعلى الموقع،
 *   ويفتح حوار تثبيت أصلياً في Chrome/Edge، أو تعليمات يدوية في Safari وآيفون.
 * - شريط الأعلى يختفي مع التمرير، ويُغلق نهائياً بزر (×) ويُحفظ إغلاقه.
 */

let deferredPrompt = null;

const STRIP_DISMISSED_KEY = 'robotit-install-strip-dismissed';

const storageGet = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const storageSet = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* التخزين غير متاح — يبقى الشريط ظاهراً في هذه الجلسة فقط */
  }
};

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isAndroid = () => /Android/i.test(navigator.userAgent);

function installSteps() {
  if (isIOS()) {
    return [
      'اضغط زر المشاركة (⤴) في شريط المتصفح.',
      'اختر «إضافة إلى الشاشة الرئيسية».',
      'اضغط «إضافة» — وبيظهر ROBOT IT على شاشتك الرئيسية جنب التطبيقات.',
    ];
  }
  if (isAndroid()) {
    return [
      'افتح قائمة المتصفح (⋮) أعلى الشاشة.',
      'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
      'اضغط «تثبيت» — وبيفتح ROBOT IT كتطبيق مستقل بعدها.',
    ];
  }
  return [
    'اضغط أيقونة التثبيت في نهاية شريط عنوان المتصفح،',
    'أو من قائمة المتصفح (⋮) ← «تثبيت ROBOT IT» / «إضافة إلى الشاشة الرئيسية».',
    'في Safari على ماك: من قائمة «ملف» ← «إضافة إلى Dock».',
  ];
}

export function initPWA() {
  /* التثبيت والـ Service Worker يعملان عبر http(s) فقط، لا عند فتح الملفات مباشرة */
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

  const triggers = [...document.querySelectorAll('[data-install-btn], [data-install-action]')];
  const panel = document.querySelector('[data-install-panel]');
  const steps = document.querySelector('[data-install-steps]');
  const closeButton = panel?.querySelector('[data-install-close]');
  const strip = document.querySelector('[data-install-strip]');

  const setExpanded = (value) => {
    triggers.forEach((trigger) => trigger.setAttribute('aria-expanded', String(value)));
  };

  const closePanel = () => {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    setExpanded(false);
  };

  const dismissStrip = () => {
    storageSet(STRIP_DISMISSED_KEY, '1');
    if (strip) strip.hidden = true;
  };

  const openPanel = () => {
    if (steps) {
      steps.replaceChildren(
        ...installSteps().map((text) => {
          const item = document.createElement('li');
          item.textContent = text;
          return item;
        }),
      );
    }
    if (panel) {
      panel.hidden = false;
      setExpanded(true);
      closeButton?.focus({ preventScroll: true });
    }
  };

  const requestInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
      deferredPrompt = null;
      if (outcome === 'accepted') {
        triggers.forEach((trigger) => {
          trigger.hidden = true;
        });
        closePanel();
        dismissStrip();
      }
      return;
    }
    openPanel();
  };

  if (!isStandalone()) {
    triggers.forEach((trigger) => {
      trigger.hidden = false;
      trigger.addEventListener('click', requestInstall);
    });

    if (strip && storageGet(STRIP_DISMISSED_KEY) !== '1') {
      strip.hidden = false;
      strip.querySelector('[data-install-strip-close]')?.addEventListener('click', dismissStrip);
    }

    closeButton?.addEventListener('click', () => {
      closePanel();
      document.querySelector('[data-install-btn]')?.focus({ preventScroll: true });
    });

    panel?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closePanel();
        document.querySelector('[data-install-btn]')?.focus({ preventScroll: true });
      }
    });
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    triggers.forEach((trigger) => {
      trigger.hidden = true;
    });
    closePanel();
    dismissStrip();
  });

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => {
        /* التثبيت يبقى متاحاً يدوياً حتى لو فشل تسجيل الـ Service Worker */
      });
  }
}
