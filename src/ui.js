// © MBOGLABS. All rights reserved.
// Small helpers to build screens safely.
//
// SECURITY: we never put user-typed text (like a student's name) into
// innerHTML. el() always uses text nodes, so text such as
// "<script>..." is shown as plain text and cannot run (prevents XSS).

import { t, getLang, setLang } from './i18n.js';

/**
 * el('button', { class: 'btn', onclick: fn }, 'Save')
 * - attrs starting with "on" become event listeners
 * - children can be strings (shown as text) or other elements
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(value));
    }
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/**
 * A labelled input with an optional hint, linked for screen readers.
 * field({ id: 'email', label: 'Email', hint: '...', type: 'email', autocomplete: 'email' })
 * Returns { wrapper, input }.
 */
export function field({ id, label, hint, ...inputAttrs }) {
  const hintId = hint ? `${id}-hint` : null;
  const input = el('input', { id, name: id, 'aria-describedby': hintId, ...inputAttrs });
  const wrapper = el('div', { class: 'field' },
    el('label', { for: id }, label),
    input,
    hint ? el('p', { id: hintId, class: 'hint' }, hint) : null,
  );
  return { wrapper, input };
}

/** Error area for a form. role="alert" makes screen readers announce it. */
export function formError() {
  const box = el('p', { class: 'form-error', role: 'alert', hidden: true });
  return {
    box,
    show(text) { box.textContent = text; box.hidden = false; },
    clear() { box.textContent = ''; box.hidden = true; },
  };
}

/** "Show password" checkbox that toggles one or more password inputs. */
export function showPasswordToggle(inputs) {
  const box = el('input', {
    type: 'checkbox',
    id: 'show-password',
    onchange: () => inputs.forEach((i) => { i.type = box.checked ? 'text' : 'password'; }),
  });
  return el('div', { class: 'checkbox' }, box, el('label', { for: 'show-password' }, t('field.showPassword')));
}

/**
 * Runs an async action while the button shows "Please wait…" and is disabled,
 * so a slow network cannot cause double submissions.
 */
export async function withBusy(button, action) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = t('common.wait');
  try {
    return await action();
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

/** EN / FR switch shown on the shell's screens. */
export function languageToggle() {
  const current = getLang();
  const button = (code) =>
    el(
      'button',
      {
        type: 'button',
        class: 'lang-btn',
        lang: code,
        'aria-pressed': String(current === code),
        onclick: () => setLang(code),
      },
      t(`lang.${code}`),
    );
  return el(
    'div',
    { class: 'lang-toggle', role: 'group', 'aria-label': t('lang.label') },
    button('en'),
    button('fr'),
  );
}
