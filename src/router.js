// © MBOGLABS. All rights reserved.
// Very small "router": shows one screen at a time inside <main id="app">.
//
// The screen name lives in the URL hash, e.g. index.html#/login.
// Using the hash means the phone's Back button works, and it needs no
// server configuration, which matters for offline use.

import { onLangChange } from './i18n.js';

const routes = {};
let fallback = null;
let guard = null;
let params = {}; // small values passed to the next screen, e.g. go('login', { identifier })

/** Register a screen: addRoute('welcome', (container) => { ... }) */
export function addRoute(name, render) {
  routes[name] = render;
  if (!fallback) fallback = name; // first registered screen = default
}

/**
 * Optional check run before each screen (added in step 2).
 * Return a different screen name to redirect, e.g. to 'login'.
 */
export function setGuard(fn) {
  guard = fn;
}

export function go(name, newParams = {}) {
  params = newParams;
  if (currentName() === name) render();
  else location.hash = `#/${name}`; // triggers 'hashchange' -> render()
}

/** Values passed with go(); empty after a page reload. */
export function getParams() {
  return params;
}

export function currentName() {
  return location.hash.replace(/^#\//, '') || fallback;
}

export function startRouter() {
  window.addEventListener('hashchange', render);
  onLangChange(render); // redraw in the new language
  render();
}

async function render() {
  let name = routes[currentName()] ? currentName() : fallback;
  if (guard) {
    const redirect = await guard(name);
    if (redirect && redirect !== name) {
      location.replace(`#/${redirect}`); // replace = Back won't loop here
      return;
    }
  }
  const app = document.getElementById('app');
  app.replaceChildren(); // clear the previous screen
  document.body.classList.remove('lesson-mode'); // only the lesson screen turns it on
  try {
    await routes[name](app);
  } catch (err) {
    console.error(err);
    app.textContent = err.message;
  }
  // Move keyboard / screen-reader focus to the new screen's title,
  // unless the screen already focused something (e.g. the password box).
  const heading = app.querySelector('h1');
  if (heading && !app.contains(document.activeElement)) {
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  }
}
