/* One profile finder using the authored directory links and approved aliases. */
(() => {
  'use strict';
  const root = document.getElementById('static-org-directory');
  if (!root) return;
  const form = root.querySelector('form');
  const input = root.querySelector('input');
  const status = root.querySelector('#count');
  const popup = root.querySelector('#org-profile-suggestions');
  let wantsSuggestions = false, active = -1, suggestionLinks = [];
  const index = root.querySelector('.org-alpha-index');
  const groups = [...root.querySelectorAll('#org-profile-groups>details')];
  const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const local = (en, fr) => document.documentElement.lang.startsWith('fr') ? fr : en;
  const displayNames = a => [...a.querySelectorAll('span[lang]')].map(span => span.textContent.trim());
  const shownName = row => row.a.querySelector('span[lang="'+local('en','fr')+'"]')?.textContent.trim() || row.a.textContent.trim();
  const links = new Map(), unitLinks = new Map();
  const canonical = groups.flatMap(panel => [...panel.querySelectorAll('li:not([data-directory-alias])>a[href]')].map(a => {
    const path = a.getAttribute('href');
    const entry = {a, path, names:new Set(displayNames(a).map(normalize)), li:a.closest('li'), panel};
    links.set(path, entry);
    // Newly consolidated units have an explicit anchor on their parent profile.
    const unit = path.match(/#unit-([a-z0-9-]+)$/);
    if (unit) unitLinks.set(unit[1], unitLinks.has(unit[1]) ? null : entry);
    return entry;
  }));
  for (const li of root.querySelectorAll('[data-directory-alias]')) {
    const entry = links.get(li.dataset.directoryAlias);
    if (entry) for (const name of displayNames(li.firstElementChild)) entry.names.add(normalize(name));
  }

  const acronyms = new Map();
  let lookupPending = true, lookupFailed = false, matches = [], exact = [], wasFiltering = false;
  let savedDisclosure = new Map();
  const legacyHashes = new Set(['#rows','#details','#category','#download']);
  function currentLocale() {
    const query = new URL(location.href).searchParams.get('lang');
    if (query === 'fr' || query === 'en') return query;
    try { return localStorage.getItem('gcEquityLang') === 'fr' ? 'fr' : 'en'; } catch (_) { return 'en'; }
  }
  function localizedPath(path) {
    const url = new URL(path, location.href);
    url.searchParams.set('lang', local('en','fr'));
    if (/^#unit-[a-z0-9-]+$/.test(url.hash)) url.hash = local(url.hash,url.hash.replace(/^#unit-/,'#unite-'));
    return url.href;
  }
  function setLanguage(next, updateUrl = false) {
    if (document.documentElement.lang !== next) document.documentElement.lang = next;
    if (updateUrl) {
      const url = new URL(location.href); url.searchParams.set('lang', next);
      history.replaceState(history.state, '', url);
      try { localStorage.setItem('gcEquityLang', next); } catch (_) {}
    }
    const words = {
      skip:['Skip to main content','Passer au contenu principal'], home:['Home','Accueil'], data:['Equity data','Données sur l’équité'],
      staffing:['Staffing','Dotation'], sources:['Sources','Sources'], title:['Federal departments and agencies','Ministères et organismes fédéraux'],
      official:['Official current federal directory','Répertoire fédéral officiel à jour'], youth:['Youth and student resources','Ressources pour les jeunes et les étudiants'],
      compare:['Explore published equity statistics','Explorer les statistiques publiées sur l’équité'], related:['Other federal public service resources','Autres ressources sur la fonction publique fédérale'],
      footer:['Independent research resource. Figures and links come from the identified published sources, not from estimates made by this website.','Ressource de recherche indépendante. Les chiffres et liens proviennent des sources publiées indiquées, sans estimation ajoutée par ce site.']
    };
    for (const el of document.querySelectorAll('[data-i18n]')) {
      if (words[el.dataset.i18n]) el.textContent = local(...words[el.dataset.i18n]);
    }
    const button = document.getElementById('lang');
    if (button) button.textContent = local('Français','English');
    const official = document.getElementById('official');
    if (official) official.href = local('https://www.canada.ca/en/government/dept.html','https://www.canada.ca/fr/gouvernement/min.html');
    index.setAttribute('aria-label', local('Alphabetical groups','Groupes alphabétiques'));
    popup.setAttribute('aria-label', local('Matching departments and agencies','Ministères et organismes correspondants'));
    input.placeholder = local('e.g., ISC or Indigenous Services Canada','p. ex. SAC ou Services aux Autochtones Canada');
    for (const row of canonical) row.a.href = localizedPath(row.path);
    render();
  }
  window.gcSetLang = next => setLanguage(next === 'fr' ? 'fr' : 'en', true);
  document.getElementById('lang')?.addEventListener('click', () => window.gcSetLang(local('fr','en')));

  function paintActive() {
    for (const [n,a] of suggestionLinks.entries()) a.setAttribute('aria-selected', String(n === active));
    if (active >= 0 && suggestionLinks[active]) input.setAttribute('aria-activedescendant', suggestionLinks[active].id);
    else input.removeAttribute('aria-activedescendant');
  }
  function closeSuggestions() {
    wantsSuggestions = false;
    active = -1;
    popup.hidden = true;
    input.setAttribute('aria-expanded','false');
    paintActive();
  }
  function makeSuggestions(term) {
    suggestionLinks = [];
    popup.replaceChildren();
    active = -1;
    const show = wantsSuggestions && document.activeElement === input && term.length >= 2 && matches.length > 0;
    popup.hidden = !show;
    input.setAttribute('aria-expanded',String(show));
    input.removeAttribute('aria-activedescendant');
    if (!show) return;
    const lang = local('en-CA','fr-CA');
    function rank(row) {
      const name = shownName(row);
      if (normalize(name).startsWith(term)) return 0;
      if ([...row.names].some(n=>n.startsWith(term))) return 1;
      if (name.split(/\s+/).some(w=>normalize(w).startsWith(term))) return 2;
      return 3;
    }
    const ordered=[...matches].sort((a,b)=>rank(a)-rank(b)||shownName(a).localeCompare(shownName(b),lang)).slice(0,8);
    for (const [i,row] of ordered.entries()) {
      const li=document.createElement('li'),a=document.createElement('a');
      li.setAttribute('role','presentation');
      a.id='org-profile-suggestion-'+i;
      a.href=localizedPath(row.path);
      a.setAttribute('role','option');
      a.setAttribute('aria-selected','false');
      a.tabIndex=-1;
      a.textContent=shownName(row);
      li.append(a);popup.append(li);suggestionLinks.push(a);
    }
  }
  function render() {
    const term = normalize(input.value), filtering = Boolean(term);
    if (filtering && !wasFiltering) savedDisclosure = new Map(groups.map(g => [g, g.open]));
    const tokens = (input.value.match(/[\p{L}\p{N}]+/gu) || []).map(normalize).filter(Boolean);
    const acronym = term ? acronyms.get(term) : null;
    const exactName = term ? canonical.filter(row => row.names.has(term)) : [];
    exact = acronym ? [...acronym] : exactName;
    const raw = input.value.trim();
    const possibleAcronym = /^[A-ZÀ-ÖØ-Þ0-9][A-ZÀ-ÖØ-Þ0-9 .-]{1,12}$/.test(raw) || /^[a-z0-9]{2,4}$/i.test(raw);
    // Until the approved acronym lookup is known, a short query must not suggest the wrong department.
    if (!acronym && !exactName.length && possibleAcronym && (lookupPending || lookupFailed)) matches = canonical.filter(row => displayNames(row.a).some(name => normalize(name).startsWith(term)));
    else matches = acronym ? [...acronym] : canonical.filter(row => !term || [...row.names].some(name => name.includes(term) || tokens.every(token => name.includes(token))));
    const shown = new Set(matches);
    const counts = new Map();
    for (const row of canonical) {
      row.li.hidden = !shown.has(row);
      if (!row.li.hidden) counts.set(row.panel, (counts.get(row.panel) || 0) + 1);
    }
    for (const panel of groups) {
      const size = counts.get(panel) || 0;
      const isEmptyLetter = panel.hasAttribute('data-directory-empty-letter');
      panel.hidden = filtering && size === 0;
      if (filtering) panel.open = size > 0;
      else if (wasFiltering) panel.open = savedDisclosure.get(panel) ?? true;
      panel.querySelector('summary').textContent = panel.id.slice(-1) + ' · ' + size;
      const a = index.querySelector('[href="#' + panel.id + '"]');
      if (a) a.hidden = isEmptyLetter || !size;
    }
    wasFiltering = filtering;
    makeSuggestions(term);
    status.hidden = !filtering;
    if (!filtering) return;
    if (matches.length === 0) {
      status.textContent = lookupPending ? local('Checking acronyms…','Recherche dans les sigles…')
        : lookupFailed ? local('No names match. Acronym search is unavailable.','Aucun nom ne correspond. La recherche par sigle est indisponible.')
        : local('No matching departments or agencies.','Aucun ministère ou organisme ne correspond.');
    } else {
      const displayed = matches.length.toLocaleString(local('en-CA','fr-CA'));
      status.textContent = local(displayed + (matches.length === 1 ? ' profile found.' : ' profiles found.'), displayed + (matches.length === 1 ? ' profil trouvé.' : ' profils trouvés.'));
    }
  }
  function readQuery() {
    input.value = new URL(location.href).searchParams.get('q') || '';
  }
  input.addEventListener('input', () => {
    const url = new URL(location.href), value = input.value.trim();
    wantsSuggestions = true;
    if (value) {
      url.searchParams.set('q', value);
      if (/^#org-alpha-[A-Z]$/.test(url.hash)) url.hash = 'static-org-directory';
    } else url.searchParams.delete('q');
    history.replaceState(history.state, '', url);
    render();
  });
  function openMatchingProfile(event) {
    event.preventDefault();
    if (!normalize(input.value)) return;
    if (!popup.hidden && active >= 0 && suggestionLinks[active]) {
      location.assign(suggestionLinks[active].href);
      return;
    }
    const choice = exact.length === 1 ? exact[0] : (!lookupPending && !lookupFailed && matches.length === 1) ? matches[0] : null;
    if (choice) location.assign(choice.a.href);
    else if (matches.length) matches[0].a.focus();
  }
  form.addEventListener('submit', openMatchingProfile);
  input.addEventListener('focus', () => { wantsSuggestions = true; makeSuggestions(normalize(input.value)); });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter') { openMatchingProfile(event); return; }
    if (event.key === 'Escape' && !popup.hidden) { event.preventDefault(); closeSuggestions(); return; }
    if ((event.key === 'ArrowDown'||event.key === 'ArrowUp')&&normalize(input.value).length>=2&&matches.length) {
      event.preventDefault();
      if(popup.hidden){wantsSuggestions=true;makeSuggestions(normalize(input.value));}
      const count=suggestionLinks.length;if(!count)return;
      if(event.key==='ArrowDown')active=active<0?0:(active+1)%count;
      else active=active<0?count-1:(active+count-1)%count;
      paintActive();
    }
  });
  popup.addEventListener('pointerdown', event => {
    // Keep keyboard focus in the input until the reader activates the option.
    if(event.target.closest('[role="option"]')&&event.pointerType==='mouse')event.preventDefault();
  });
  // Hiding the in-flow suggestions on pointerdown moves the filtered result
  // before pointerup. Keep the tapped profile in place until it can open.
  const profileLink = target => target instanceof Element && target.closest('#org-profile-groups li > a[href]');
  form.addEventListener('focusout', event=>{
    if(event.relatedTarget&&!form.contains(event.relatedTarget)&&!profileLink(event.relatedTarget))closeSuggestions();
  });
  document.addEventListener('pointerdown',event=>{
    if(!form.contains(event.target)&&!profileLink(event.target))closeSuggestions();
  });
  function openLetter(hash, focus = false, activated = false) {
    if (legacyHashes.has(hash)) {
      const url = new URL(location.href); url.hash = 'static-org-directory';
      history.replaceState(history.state, '', url);
      root.scrollIntoView();
      return;
    }
    if (!/^#org-alpha-[A-Z]$/.test(hash)) return;
    const panel = document.getElementById(hash.slice(1));
    if (!groups.includes(panel)) return;
    if (panel.hidden) {
      // Only an explicit alphabet link can replace a search the reader typed.
      // A delayed hashchange event must not clear a newer search on phones.
      if (!activated) return;
      input.value = '';
      input.dispatchEvent(new Event('input'));
    }
    panel.open = true;
    if (focus) requestAnimationFrame(() => panel.querySelector('summary')?.focus({preventScroll:true}));
  }
  index.addEventListener('click', event => {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const a = event.target.closest('a[href^="#org-alpha-"]');
    if (a) openLetter(a.hash, true, true);
  });
  window.addEventListener('hashchange', () => openLetter(location.hash));
  window.addEventListener('popstate', () => { readQuery(); render(); openLetter(location.hash); });
  new MutationObserver(() => setLanguage(document.documentElement.lang.startsWith('fr') ? 'fr' : 'en')).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  readQuery();
  setLanguage(currentLocale());
  form.hidden = false;
  openLetter(location.hash);

  const get = path => fetch(path).then(response => {
    if (!response.ok) throw new Error('Directory lookup unavailable');
    return response.json();
  });
  get('assets/organization-acronyms.json').then(payload => {
    for (const [id, codes] of Object.entries(payload)) {
      const entry = links.get(id + '/') || unitLinks.get(id);
      if (!entry || !Array.isArray(codes)) continue;
      for (const code of codes) {
        const key = normalize(code);
        if (!key) continue;
        if (!acronyms.has(key)) acronyms.set(key, new Set());
        acronyms.get(key).add(entry);
      }
    }
  }).catch(() => { lookupFailed = true; }).finally(() => { lookupPending = false; render(); });
  get('assets/department-pages.json').then(payload => {
    for (const org of payload.organizations) {
      const entry = links.get(org.path) || unitLinks.get(org.id);
      if (entry && Array.isArray(org.aliases)) for (const name of org.aliases) entry.names.add(normalize(name));
    }
    render();
  }).catch(() => {});
})();
