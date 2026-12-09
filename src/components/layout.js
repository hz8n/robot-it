import {
  about,
  contact,
  heroTags,
  navItems,
  projects,
  services,
  serviceOptions,
  site,
  socials,
  suggestions,
} from '../data/site.js';
import { icon } from '../lib/icons.js';
import { projectArt } from '../lib/projectArt.js';

const page = document.body.dataset.page || 'home';
const brandLogo = `${import.meta.env.BASE_URL}${site.logo}`;

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const homeHref = (hash) => (page === 'suggestions' ? `index.html${hash}` : hash);

export function resolveNavHref(item) {
  if (item.path) return item.path;
  return homeHref(item.hash);
}

function navLink(item, className = '') {
  const isCurrent = item.id === 'suggestions' && page === 'suggestions';
  return `<a class="${className}" href="${resolveNavHref(item)}" data-nav-id="${item.id}"${
    isCurrent ? ' aria-current="page"' : ''
  }>${item.label}</a>`;
}

export function renderHeader() {
  const mount = document.querySelector('[data-header]');
  if (!mount) return;

  mount.innerHTML = `
    <div class="install-strip" data-install-strip hidden>
      <div class="container install-strip__inner">
        <p class="install-strip__text">
          ${icon('download')}
          <span class="install-strip__text-full">ثبّت تطبيق <strong>ROBOT IT</strong> على جهازك وافتحه بسرعة بدون متصفح</span>
          <span class="install-strip__text-short">ثبّت <strong>ROBOT IT</strong> على جهازك</span>
          <button class="install-strip__action" type="button" data-install-action aria-expanded="false" aria-controls="install-panel">تثبيت</button>
        </p>
        <button class="install-strip__close" type="button" data-install-strip-close aria-label="إخفاء شريط التثبيت">
          ${icon('close')}
        </button>
      </div>
    </div>

    <header class="site-header">
      <div class="container header__inner">
        <a class="brand" href="${homeHref('#home')}" aria-label="ROBOT IT — الرئيسية">
          <span class="brand__mark"><img class="brand__logo" src="${brandLogo}" alt="" width="38" height="38" decoding="async" /></span>
          <span class="brand__text">
            <span class="brand__name">${site.name}</span>
            <span class="brand__tagline">${site.tagline}</span>
          </span>
        </a>

        <nav class="main-nav" aria-label="القائمة الرئيسية">
          ${navItems.map((item) => navLink(item, 'main-nav__link')).join('')}
        </nav>

        <div class="header__actions">
          <a class="btn btn--primary header__cta" href="${homeHref('#contact')}">تواصل معنا</a>
          <button class="btn btn--secondary install-btn" type="button" data-install-btn aria-expanded="false" aria-controls="install-panel" aria-label="ثبّت التطبيق على جهازك" hidden>
            ${icon('download')}<span>ثبّت التطبيق</span>
          </button>
          <button class="icon-btn theme-toggle" type="button" data-theme-toggle aria-label="تفعيل الوضع الداكن" title="تبديل الوضع الداكن">
            <span class="theme-toggle__sun">${icon('sun')}</span>
            <span class="theme-toggle__moon">${icon('moon')}</span>
          </button>
          <button class="text-size-btn" type="button" data-text-size-toggle aria-label="تغيير حجم النص" title="حجم النص: عادي">
            <span aria-hidden="true" data-text-size-label>A</span>
          </button>
        </div>
      </div>

      <div class="install-panel" id="install-panel" data-install-panel hidden>
        <div class="container install-panel__inner">
          <div class="install-panel__text">
            <h2 class="install-panel__title">ثبّت ROBOT IT على جهازك</h2>
            <ol class="install-panel__steps" data-install-steps>
              <li>من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</li>
            </ol>
            <p class="install-panel__hint">بعد التثبيت بيفتح الموقع كتطبيق مستقل بدون شريط المتصفح، وبيشتغل حتى بدون نت بعد أول فتح.</p>
          </div>
          <button class="icon-btn install-panel__close" type="button" data-install-close aria-label="إغلاق تعليمات التثبيت">
            ${icon('close')}
          </button>
        </div>
      </div>

      <nav class="section-bar" aria-label="أقسام الموقع" data-section-bar>
        <div class="section-bar__track">
          ${navItems.map((item) => navLink(item, 'section-bar__link')).join('')}
        </div>
      </nav>
    </header>
  `;
}

export function renderFooter() {
  const mount = document.querySelector('[data-footer]');
  if (!mount) return;

  mount.innerHTML = `
    <footer class="site-footer">
      <div class="container footer__grid">
        <div class="footer__brand">
          <a class="brand brand--footer" href="${homeHref('#home')}" aria-label="ROBOT IT — الرئيسية">
            <span class="brand__mark"><img class="brand__logo" src="${brandLogo}" alt="" width="38" height="38" decoding="async" /></span>
            <span class="brand__text">
              <span class="brand__name">${site.name}</span>
              <span class="brand__tagline">${site.tagline}</span>
            </span>
          </a>
          <p class="footer__description">${site.description}</p>
          <ul class="social-list" aria-label="حسابات ROBOT IT">
            ${socials
              .map(
                (social) => `<li>
                  <a class="social-link" href="${social.href}" aria-label="${escapeHtml(social.label)}" title="${escapeHtml(
                    social.label,
                  )}"${social.href.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>
                    ${icon(social.icon)}
                  </a>
                </li>`,
              )
              .join('')}
          </ul>
        </div>

        <div class="footer__column">
          <h3 class="footer__title">روابط سريعة</h3>
          <ul class="footer__links">
            ${navItems
              .map((item) => `<li>${navLink(item, 'footer__link')}</li>`)
              .join('')}
          </ul>
        </div>

        <div class="footer__column">
          <h3 class="footer__title">تواصل معنا</h3>
          <ul class="footer__contact">
            <li><a href="tel:${site.phone}">${icon('phone')}<span dir="ltr">${site.phoneDisplay}</span></a></li>
            <li><a href="mailto:${site.email}">${icon('mail')}<span>${site.email}</span></a></li>
            <li><span class="footer__location">${icon('map-pin')}${site.location}</span></li>
          </ul>
        </div>
      </div>

      <div class="container footer__bottom">
        <p>${site.copyright}</p>
        <p class="footer__note">صُمم وبُرمج بعناية في عمّان.</p>
      </div>
    </footer>
  `;

  const year = new Date().getFullYear();
  if (year !== 2026) {
    const copyright = mount.querySelector('.footer__bottom p');
    if (copyright) copyright.textContent = `© ${year} ROBOT IT. جميع الحقوق محفوظة.`;
  }
}

export function renderHeroTags() {
  const mount = document.querySelector('[data-hero-tags]');
  if (!mount) return;
  mount.innerHTML = heroTags.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('');
}

export function renderServices() {
  const mount = document.querySelector('[data-services]');
  if (!mount) return;

  mount.innerHTML = services
    .map(
      (service) => `
      <article class="service-card" data-reveal>
        <span class="service-card__icon">${icon(service.icon)}</span>
        <h3 class="service-card__title">${escapeHtml(service.title)}</h3>
        <p class="service-card__text">${escapeHtml(service.description)}</p>
        <a class="text-link" href="#contact" data-service="${escapeHtml(service.title)}">
          اطلب الخدمة ${icon('arrow-left')}
        </a>
      </article>`,
    )
    .join('');
}

export function renderProjects() {
  const mount = document.querySelector('[data-projects]');
  if (!mount) return;

  mount.innerHTML = projects
    .map(
      (project) => `
      <article class="project-card" data-reveal>
        <div class="project-card__media">
          ${projectArt[project.art]}
          <span class="project-card__badge">نموذج توضيحي</span>
        </div>
        <div class="project-card__body">
          <ul class="tag-list" aria-label="نوع المشروع">
            ${project.tags.map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`).join('')}
          </ul>
          <h3 class="project-card__title">${escapeHtml(project.title)}</h3>
          <p class="project-card__text">${escapeHtml(project.description)}</p>
          <a class="text-link" href="#contact" data-service="${escapeHtml(project.service)}">
            اطلب مشروعاً مشابهاً ${icon('arrow-left')}
          </a>
        </div>
      </article>`,
    )
    .join('');
}

export function renderContactMethods() {
  const mount = document.querySelector('[data-contact-methods]');
  if (!mount) return;

  mount.innerHTML = contact.methods
    .map(
      (method) => `
      <li>
        <a class="contact-method" href="${escapeHtml(method.href)}"${
          method.external ? ' target="_blank" rel="noopener noreferrer"' : ''
        }>
          <span class="contact-method__icon">${icon(method.icon)}</span>
          <span class="contact-method__content">
            <span class="contact-method__label">${escapeHtml(method.label)}</span>
            <span class="contact-method__value" dir="${method.id === 'email' || method.id === 'instagram' ? 'ltr' : 'auto'}">${escapeHtml(method.value)}</span>
          </span>
          <span class="contact-method__arrow">${icon('arrow-left')}</span>
        </a>
      </li>`,
    )
    .join('');
}

function fillSelect(select, placeholder, options) {
  if (!select) return;
  /* بناء بالـ DOM بدل innerHTML — القيم لا تُدرج كـ HTML */
  const placeholderOption = document.createElement('option');
  placeholderOption.value = '';
  placeholderOption.disabled = true;
  placeholderOption.selected = true;
  placeholderOption.textContent = placeholder;
  select.replaceChildren(
    placeholderOption,
    ...options.map((option) => {
      const element = document.createElement('option');
      element.value = option;
      element.textContent = option;
      return element;
    }),
  );
}

export function renderServiceOptions() {
  fillSelect(document.querySelector('[data-service-select]'), 'اختر نوع الخدمة', serviceOptions);
}

export function renderSuggestionTopics() {
  fillSelect(document.querySelector('[data-topic-select]'), 'اختر موضوع الاقتراح', suggestions.topics);
}

export function renderAbout() {
  const mount = document.querySelector('[data-about]');
  if (!mount) return;

  mount.innerHTML = `
    <div class="about__content" data-reveal>
      <p class="section-kicker">${about.title}</p>
      <h2 class="section-title" id="about-title">نبني المنتج، ونهتم بالتفاصيل.</h2>
      <p class="about__lead">${about.intro}</p>
      <p class="about__text"><strong>${about.whatWeDoTitle}</strong> ${about.whatWeDo}</p>
    </div>
    <aside class="about__quote" data-reveal>
      <span class="about__quote-mark" aria-hidden="true">”</span>
      <p>${about.quote}</p>
      <span class="about__quote-by">${about.quoteBy}</span>
    </aside>
  `;
}

export function renderProcess() {
  const mount = document.querySelector('[data-process]');
  if (!mount) return;

  mount.innerHTML = `
    <div class="process__heading" data-reveal>
      <p class="section-kicker">طريقة العمل</p>
      <h2 class="section-title">${about.stepsTitle}</h2>
      <p class="section-lead">${about.stepsLead}</p>
    </div>
    <ol class="process__list">
      ${about.steps
        .map(
          (step, index) => `
        <li class="process__step" data-reveal>
          <span class="process__number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
          <h3>${step.title}</h3>
          <p>${step.description}</p>
        </li>`,
        )
        .join('')}
    </ol>
  `;
}
