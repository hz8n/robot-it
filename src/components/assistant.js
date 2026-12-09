import { assistant as assistantConfig, contact } from '../data/site.js';
import { icon } from '../lib/icons.js';

const PRICE_PATTERN =
  /سعر|اسعار|تكلف|قديش|قداش|اديش|كم بتاخ|كم بياخ|كم حق|بكم|بكام|ثمن|مصاري|price|cost/;

const SUGGESTION_PATTERN = /اقتراح|اقترح|تحسين|ملاحظه|شكوي|مشكله بالموقع/;

const normalizeArabic = (text) =>
  text
    .toLowerCase()
    .replace(/[ً-ٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');

const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

function localReply(query) {
  const text = normalizeArabic(query);

  if (PRICE_PATTERN.test(text)) {
    return { type: 'text', text: assistantConfig.priceReply };
  }
  if (SUGGESTION_PATTERN.test(text)) {
    return { type: 'text', text: assistantConfig.suggestionsReply };
  }

  for (const [pattern, reply] of assistantConfig.rules) {
    if (pattern.test(text)) {
      return reply === 'links' ? { type: 'links' } : { type: 'text', text: reply };
    }
  }

  return { type: 'text', text: assistantConfig.fallback };
}

function buildAssistantMarkup() {
  return `
    <button
      class="assistant-launcher"
      type="button"
      data-assistant-toggle
      aria-expanded="false"
      aria-controls="assistant-panel"
      aria-label="افتح مساعد ROBOT IT"
      title="مساعد ROBOT IT"
    >
      <span class="assistant-launcher__open">${icon('bot')}</span>
      <span class="assistant-launcher__close" aria-hidden="true">${icon('close')}</span>
    </button>

    <section
      class="assistant-panel"
      id="assistant-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="assistant-title"
      hidden
    >
      <header class="assistant-panel__head">
        <div class="assistant-panel__identity">
          <span class="assistant-panel__avatar">${icon('bot')}</span>
          <span>
            <strong id="assistant-title">مساعد ROBOT IT</strong>
            <small><i aria-hidden="true"></i> متاح للرد</small>
          </span>
        </div>
        <button class="assistant-panel__close" type="button" data-assistant-close aria-label="إغلاق المحادثة">
          ${icon('close')}
        </button>
      </header>

      <div class="assistant-panel__messages" data-assistant-messages role="log" aria-live="polite"></div>

      <div class="assistant-quick" data-assistant-quick aria-label="أسئلة سريعة"></div>

      <form class="assistant-panel__form" data-assistant-form>
        <label class="sr-only" for="assistant-input">اكتب سؤالك</label>
        <input
          id="assistant-input"
          type="text"
          placeholder="اكتب سؤالك..."
          autocomplete="off"
          maxlength="500"
          data-assistant-input
        />
        <button type="submit" aria-label="إرسال السؤال">${icon('send')}</button>
      </form>
    </section>
  `;
}

export function initAssistant() {
  const mount = document.querySelector('[data-assistant]');
  if (!mount) return;

  mount.classList.add('assistant');
  mount.innerHTML = buildAssistantMarkup();

  const toggle = mount.querySelector('[data-assistant-toggle]');
  const panel = mount.querySelector('.assistant-panel');
  const closeButton = mount.querySelector('[data-assistant-close]');
  const messages = mount.querySelector('[data-assistant-messages]');
  const quick = mount.querySelector('[data-assistant-quick]');
  const form = mount.querySelector('[data-assistant-form]');
  const input = mount.querySelector('[data-assistant-input]');

  let started = false;
  let open = false;
  const history = [];

  const scrollToBottom = () => {
    messages.scrollTop = messages.scrollHeight;
  };

  function addMessage(text, type = 'bot', extraClass = '') {
    const element = document.createElement('div');
    element.className = `assistant-message assistant-message--${type} ${extraClass}`.trim();
    element.textContent = text;
    messages.append(element);
    /* حد أقصى لرسائل المحادثة المعروضة حتى لا تنمو الشجرة بلا نهاية */
    while (messages.children.length > 40) messages.firstElementChild?.remove();
    scrollToBottom();
    return element;
  }

  function addLinksMessage() {
    const element = document.createElement('div');
    element.className = 'assistant-message assistant-message--bot';

    const title = document.createElement('p');
    title.className = 'assistant-links__title';
    title.textContent = 'هاي حساباتنا وطرق التواصل:';
    element.append(title);

    const list = document.createElement('div');
    list.className = 'assistant-links';

    contact.methods.forEach((method) => {
      const link = document.createElement('a');
      link.className = 'assistant-link';
      link.href = method.href;
      if (method.external) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }

      const iconWrap = document.createElement('span');
      iconWrap.className = 'assistant-link__icon';
      iconWrap.innerHTML = icon(method.icon);

      const content = document.createElement('span');
      content.className = 'assistant-link__content';
      const label = document.createElement('span');
      label.className = 'assistant-link__label';
      label.textContent = method.label;
      const value = document.createElement('span');
      value.className = 'assistant-link__value';
      value.dir = method.id === 'whatsapp' || method.id === 'email' || method.id === 'instagram' ? 'ltr' : 'auto';
      value.textContent = method.value;
      content.append(label, value);

      link.append(iconWrap, content);
      list.append(link);
    });

    element.append(list);
    messages.append(element);
    scrollToBottom();
  }

  function renderQuickReplies() {
    /* بناء بالـ DOM بدل innerHTML: نصوص الردود لا تُحقن كـ HTML أبداً */
    quick.replaceChildren(
      ...assistantConfig.quickReplies.map((reply) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.quickReply = reply;
        button.textContent = reply;
        return button;
      }),
    );
  }

  async function getRemoteText(query, placeholder) {
    try {
      const model = window.claude && (await window.claude.use('sample'));
      if (!model) return null;

      const prompt = `${assistantConfig.prompt}\n\nالمحادثة السابقة:\n${history
        .slice(-6)
        .join('\n')}\nالزائر: ${query}\nالمساعد:`;

      const result = await model(prompt, {
        cache: false,
        modelTier: 'quick',
        onText: ({ text }) => {
          placeholder.classList.remove('assistant-message--typing');
          placeholder.textContent = text;
          scrollToBottom();
        },
      });

      if (!result || !result.text) return null;
      return result.text;
    } catch {
      return null;
    }
  }

  async function send(query) {
    const trimmed = String(query).trim().slice(0, 500);
    if (!trimmed) return;

    addMessage(trimmed, 'user');
    const placeholder = addMessage('', 'bot', 'assistant-message--typing');
    placeholder.innerHTML = '<span></span><span></span><span></span>';

    const fixed = localReply(trimmed);
    let finalText = fixed.type === 'text' ? fixed.text : '';

    if (fixed.type !== 'links' && !PRICE_PATTERN.test(normalizeArabic(trimmed))) {
      const remoteText = await getRemoteText(trimmed, placeholder);
      if (remoteText) finalText = remoteText;
    }

    await delay(fixed.type === 'links' || finalText ? 320 : 0);

    if (fixed.type === 'links') {
      placeholder.remove();
      addLinksMessage();
      history.push(`الزائر: ${trimmed}`, 'المساعد: [عرض طرق التواصل]');
      if (history.length > 24) history.splice(0, history.length - 24);
      return;
    }

    placeholder.classList.remove('assistant-message--typing');
    placeholder.innerHTML = '';
    placeholder.textContent = finalText || fixed.text;
    history.push(`الزائر: ${trimmed}`, `المساعد: ${placeholder.textContent}`);
    if (history.length > 24) history.splice(0, history.length - 24);
    scrollToBottom();
  }

  function openAssistant() {
    open = true;
    panel.hidden = false;
    mount.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'إغلاق مساعد ROBOT IT');

    if (!started) {
      started = true;
      addMessage(assistantConfig.welcome, 'bot');
    }

    window.setTimeout(() => input.focus(), 80);
  }

  function closeAssistant({ restoreFocus = false } = {}) {
    open = false;
    panel.hidden = true;
    mount.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'افتح مساعد ROBOT IT');
    if (restoreFocus) toggle.focus();
  }

  toggle.addEventListener('click', () => {
    if (open) closeAssistant({ restoreFocus: true });
    else openAssistant();
  });

  closeButton.addEventListener('click', () => closeAssistant({ restoreFocus: true }));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) closeAssistant({ restoreFocus: true });
  });

  document.addEventListener('click', (event) => {
    if (open && !mount.contains(event.target)) closeAssistant();
  });

  quick.addEventListener('click', (event) => {
    const button = event.target.closest('[data-quick-reply]');
    if (button) send(button.dataset.quickReply);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = input.value;
    input.value = '';
    send(query);
  });

  renderQuickReplies();
}
