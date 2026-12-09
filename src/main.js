import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';

import {
  renderAbout,
  renderContactMethods,
  renderFooter,
  renderHeader,
  renderHeroTags,
  renderProcess,
  renderProjects,
  renderServiceOptions,
  renderServices,
  renderSuggestionTopics,
} from './components/layout.js';
import { initAssistant } from './components/assistant.js';
import { initForms } from './lib/forms.js';
import { initNavigation } from './lib/navigation.js';
import { initPWA } from './lib/pwa.js';
import { initTextSizeToggle, initThemeToggle } from './lib/theme.js';

function initReveal() {
  const elements = [...document.querySelectorAll('[data-reveal]')];
  if (!elements.length) return;

  if (!('IntersectionObserver' in window)) {
    elements.forEach((element) => element.classList.add('is-visible'));
    return;
  }

  document.documentElement.classList.add('has-reveal');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );

  elements.forEach((element) => observer.observe(element));
}

function init() {
  renderHeader();
  renderFooter();
  renderHeroTags();
  renderServices();
  renderProjects();
  renderAbout();
  renderProcess();
  renderContactMethods();
  renderServiceOptions();
  renderSuggestionTopics();

  initThemeToggle();
  initTextSizeToggle();
  initNavigation();
  initPWA();
  initForms();
  initAssistant();
  initReveal();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
