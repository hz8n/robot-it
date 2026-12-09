export function initNavigation() {
  const page = document.body.dataset.page || 'home';

  if (page === 'home' && window.location.hash === '#suggestions') {
    window.location.replace('suggestions.html');
    return;
  }

  const navLinks = [...document.querySelectorAll('[data-nav-id]')];
  const header = document.querySelector('.site-header');
  const sectionBar = document.querySelector('[data-section-bar]');
  let activeId = null;

  function revealInSectionBar(id) {
    if (!sectionBar || sectionBar.offsetParent === null) return;
    const track = sectionBar.querySelector('.section-bar__track');
    const link = sectionBar.querySelector(`[data-nav-id="${id}"]`);
    if (!track || !link) return;

    const trackRect = track.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const delta = linkRect.left + linkRect.width / 2 - (trackRect.left + trackRect.width / 2);
    if (Math.abs(delta) < 2) return;
    track.scrollBy({ left: delta, behavior: 'smooth' });
  }

  function setActive(id) {
    if (id === activeId) return;
    activeId = id;

    navLinks.forEach((link) => {
      const isActive = link.dataset.navId === id;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', id === 'suggestions' ? 'page' : 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    revealInSectionBar(id);
  }

  if (page === 'suggestions') {
    setActive('suggestions');
  } else {
    setActive('home');
  }

  /* تمييز القسم الظاهر في القوائم */
  if (page === 'home') {
    const sectionIds = ['home', 'services', 'projects', 'about', 'contact'];
    const sections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    let ticking = false;

    const updateActiveSection = () => {
      ticking = false;
      const headerOffset = (header?.offsetHeight || 0) + 96;
      let current = 'home';

      sections.forEach((section) => {
        if (section.getBoundingClientRect().top <= headerOffset) current = section.id;
      });

      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      if (nearBottom) current = 'contact';
      setActive(current);
    };

    const requestUpdate = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(updateActiveSection);
    };

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('load', requestUpdate);
    updateActiveSection();

    /* بعد بناء المحتوى الديناميكي، نعيد التمرير للرابط المطلوب إن وجد.
       لا نستخدم querySelector مع الهاش: هاش مصنوعي غير صالح (مثل #%5B)
       يرمي SyntaxError ويوقف بقية تهيئة الموقع (النماذج والمساعد). */
    if (window.location.hash) {
      requestAnimationFrame(() => {
        let target = null;
        try {
          target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
        } catch {
          target = document.getElementById(window.location.hash.slice(1));
        }
        if (target) target.scrollIntoView();
        requestUpdate();
      });
    }
  }

  /* اختيار الخدمة تلقائياً عند الضغط على «اطلب الخدمة» */
  const serviceSelect = document.querySelector('[data-service-select]');
  document.querySelectorAll('[data-service]').forEach((link) => {
    link.addEventListener('click', () => {
      if (!serviceSelect) return;
      const service = link.dataset.service;
      const hasOption = [...serviceSelect.options].some((option) => option.value === service);
      if (!hasOption) return;
      serviceSelect.value = service;
      serviceSelect.dispatchEvent(new Event('change', { bubbles: true }));
      const field = serviceSelect.closest('.form-field');
      if (field) {
        field.classList.add('is-prefilled');
        window.setTimeout(() => field.classList.remove('is-prefilled'), 1400);
      }
    });
  });
}
