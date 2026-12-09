const THEME_KEY = 'robotit-theme';
const TEXT_SIZE_KEY = 'robotit-text-size';
const SIZES = ['normal', 'large', 'small'];
const SIZE_LABELS = { normal: 'عادي', large: 'كبير', small: 'صغير' };

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* التخزين قد يكون معطلاً في المتصفح */
  }
}

function updateThemeMeta(theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0b0c' : '#ffffff');
}

export function initThemeToggle() {
  const button = document.querySelector('[data-theme-toggle]');
  if (!button) return;

  const root = document.documentElement;
  const apply = (theme) => {
    root.dataset.theme = theme;
    button.setAttribute(
      'aria-label',
      theme === 'dark' ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن',
    );
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    button.title = theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن';
    updateThemeMeta(theme);
  };

  let theme = root.dataset.theme === 'dark' ? 'dark' : 'light';
  apply(theme);
  button.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    apply(theme);
    writeStorage(THEME_KEY, theme);
  });
}

export function initTextSizeToggle() {
  const button = document.querySelector('[data-text-size-toggle]');
  if (!button) return;

  const label = button.querySelector('[data-text-size-label]');
  const root = document.documentElement;

  const saved = readStorage(TEXT_SIZE_KEY);
  let index = SIZES.includes(saved) ? SIZES.indexOf(saved) : 0;

  const apply = () => {
    const size = SIZES[index];
    root.dataset.textSize = size;
    if (label) label.textContent = size === 'large' ? 'A+' : size === 'small' ? 'A−' : 'A';
    button.setAttribute('aria-label', `حجم النص: ${SIZE_LABELS[size]}. اضغط للتغيير`);
    button.title = `حجم النص: ${SIZE_LABELS[size]}`;
  };

  apply();
  button.addEventListener('click', () => {
    index = (index + 1) % SIZES.length;
    apply();
    writeStorage(TEXT_SIZE_KEY, SIZES[index]);
  });
}
