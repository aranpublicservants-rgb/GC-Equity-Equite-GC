/* Career keeps its live language/display controls when its app redraws. */
(() => {
  'use strict';
  let chrome;
  function mount() {
    const app = document.getElementById('app');
    const bar = document.getElementById('gce-global-shell');
    const inner = bar?.querySelector('.gce-global-inner');
    const native = app?.querySelector(':scope > .utility');
    const own = Array.from(native?.querySelectorAll('#text-size,#contrast,#lang') || []);
    if (!inner || !native || own.length !== 3) return;
    if (!chrome) {
      const brand = bar.querySelector('.gce-global-brand');
      const assistant = bar.querySelector('[data-gce-site-guide]');
      const nav = inner.querySelector(':scope > nav');
      const display = bar.querySelector('.gce-display-controls');
      if (!brand || !assistant || !nav || !display) return;
      const make = (tag, cls) => Object.assign(document.createElement(tag), {className:cls});
      const band = make('div','career-aran-band');
      const row = make('div','career-aran-band-inner');
      const utilities = make('div','career-aran-utilities');
      const access = make('details','career-aran-access');
      const accessLabel = make('summary','career-aran-access-label');
      const accessPanel = make('div','career-aran-access-panel');
      const ownDisplay = make('div','career-aran-native-display');
      const language = make('span','career-aran-language');
      const product = make('div','career-aran-product');
      const scope = make('span','career-aran-scope');
      const menu = make('details','career-aran-menu');
      const menuLabel = make('summary','career-aran-menu-label');
      const mode = matchMedia('(min-width:721px)');
      const setMenu = () => { menu.open = mode.matches; };
      mode.addEventListener('change', setMenu);
      setMenu();
      accessPanel.append(display,ownDisplay);
      access.append(accessLabel,accessPanel);
      utilities.append(access,language);
      row.append(brand,utilities);
      band.append(row);
      bar.prepend(band);
      product.append(scope,assistant);
      menu.append(menuLabel,nav);
      inner.prepend(product);
      inner.append(menu);
      const entry = inner.querySelector('.gce-global-entry');
      if (entry && !entry.children.length) entry.remove();
      chrome = {accessLabel,ownDisplay,language,scope,menuLabel};
      if (window.ResizeObserver) new ResizeObserver(() => {
        document.documentElement.style.setProperty('--career-aran-header-height', Math.ceil(bar.getBoundingClientRect().height) + 'px');
      }).observe(bar);
    }
    const fr = document.documentElement.lang.startsWith('fr');
    const {accessLabel,ownDisplay,language,scope,menuLabel} = chrome;
    const newLanguage = own.find(el => el.id === 'lang');
    const newDisplay = own.filter(el => el.id !== 'lang');
    newLanguage.removeAttribute('aria-hidden');
    newLanguage.removeAttribute('tabindex');
    newLanguage.removeAttribute('data-gce-native-language');
    const originalScope = native.querySelector('.utility-inner > span');
    if (originalScope) scope.replaceChildren(originalScope);
    ownDisplay.replaceChildren(...newDisplay);
    language.replaceChildren(newLanguage);
    accessLabel.textContent = fr ? 'Accessibilité' : 'Accessibility';
    menuLabel.textContent = 'Menu';
    document.body.classList.add('gce-aran','career-aran-page');
    bar.dataset.careerAranReady = '1';
    native.hidden = true;
    const picker = app.querySelector('.site-header .mobile-toc:has(#section-jump)');
    if (picker && !picker.closest('.career-aran-contents')) {
      const legacy = picker.closest('.gce-legacy-mobile-menu');
      const contents = document.createElement('details');
      contents.className = 'career-aran-contents';
      const summary = document.createElement('summary');
      const current = document.createElement('span');
      current.id = 'mobile-current';
      current.textContent = picker.querySelector('select')?.selectedOptions[0]?.textContent || '';
      summary.append((fr ? 'Sur cette page : ' : 'On this page: '), current);
      (legacy || picker).before(contents);
      contents.append(summary,picker);
      legacy?.remove();
    }
    const localSkip = app.querySelector(':scope > .skip-link');
    const sharedSkip = document.querySelector('[data-gce-primary-skip]');
    if (localSkip && sharedSkip && localSkip.hash === sharedSkip.hash) localSkip.hidden = true;
  }
  function initialize() {
    mount();
    if (chrome) return;
    // The shared shell can arrive after Career's first render.
    const observer = new MutationObserver(() => {
      mount();
      if (chrome) observer.disconnect();
    });
    observer.observe(document.body,{childList:true,subtree:true});
    setTimeout(() => observer.disconnect(),3000);
  }
  document.addEventListener('career:render', mount);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once:true});
  else initialize();
})();
