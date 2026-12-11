(() => {
  const main = document.getElementById('main');
  const nav = main?.querySelector(':scope > .contribution-section-links');
  if (!nav || nav.closest('.ren-reader')) return;
  const list = nav.querySelector('ul');
  const sought = [
    ['main', 'Overview', 'Aperçu'],
    ['network', 'About the network', 'À propos du réseau'],
    ['evidence', 'Key findings', 'Principaux résultats'],
    ['representation', 'Representation', 'Représentation'],
    ['careers', 'Career progression', 'Progression de carrière'],
    ['workplace', 'Workplace experiences', 'Expérience au travail'],
    ['organizations', 'Organization comparisons', 'Comparaisons des organisations'],
    ['barriers', 'Systemic barriers', 'Obstacles systémiques'],
    ['contribute', 'Contribute', 'Contribuer'],
    ['resources', 'Leadership resources', 'Ressources de leadership'],
    ['sources', 'Sources and downloads', 'Sources et téléchargements'],
    ['join', 'Join the network', 'Se joindre au réseau'],
  ];
  const targets = sought.map(([id]) => document.getElementById(id));
  if (!list || targets.some(target => !target)) return;
  const previous = new Map(Array.from(list.querySelectorAll('a')).map(a => [a.hash.slice(1), a.closest('li')]));
  const reader = document.createElement('div');
  reader.className = 'ren-reader';
  const content = document.createElement('div');
  content.className = 'ren-reader-content';
  const rail = document.createElement('details');
  rail.className = 'ren-reader-rail desktop-toc';
  const summary = document.createElement('summary');
  rail.append(summary, nav);
  reader.append(rail, content);
  main.querySelector(':scope > .hero').after(reader);
  for (const node of Array.from(main.children).slice(Array.from(main.children).indexOf(reader) + 1)) content.append(node);
  for (const [id] of sought) {
    let item = previous.get(id);
    if (!item) {
      item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + id;
      item.append(link);
    }
    list.append(item);
  }
  const desktop = matchMedia('(min-width:1100px)');
  const width = () => { rail.open = desktop.matches; };
  width();
  desktop.addEventListener('change', width);
  const header = document.querySelector('.site-header');
  const reconcileHeader = () => {
    if (!header || !document.getElementById('gce-global-shell')) return;
    header.inert = true;
    header.setAttribute('aria-hidden','true');
  };
  reconcileHeader();
  const chromeObserver = new MutationObserver(() => {
    if (document.getElementById('gce-global-shell')) {
      reconcileHeader();
      chromeObserver.disconnect();
    }
  });
  if (!document.getElementById('gce-global-shell')) chromeObserver.observe(document.body, {childList:true});
  const links = Array.from(list.querySelectorAll('a'));
  let current = 0;
  let frame = 0;
  const locale = () => document.documentElement.lang === 'fr' ? 2 : 1;
  const paint = () => {
    summary.textContent = (locale() === 2 ? 'Sur cette page : ' : 'On this page: ') + sought[current][locale()];
    for (const [index,a] of links.entries()) {
      if (index === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  };
  const translate = () => {
    for (const [i,a] of links.entries()) {
      const labels = sought[i];
      a.dataset.en = labels[1];
      a.dataset.fr = labels[2];
      a.textContent = labels[locale()];
    }
    paint();
  };
  const update = () => {
    frame = 0;
    const sticky = header && getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().height : 0;
    reader.style.setProperty('--ren-header-height', sticky + 'px');
    current = 0;
    const rootStyle = getComputedStyle(document.documentElement);
    const scrollPadding = Number.parseFloat(rootStyle.scrollPaddingTop) || 0;
    for (let i = 1; i < targets.length; i++) {
      const margin = Number.parseFloat(getComputedStyle(targets[i]).scrollMarginTop) || 0;
      if (targets[i].getBoundingClientRect().top <= Math.max(sticky + 30, scrollPadding + margin + 5)) current = i;
      else break;
    }
    const hash = location.hash.slice(1);
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    if (atEnd && hash) {
      const dest = sought.findIndex(([id]) => id === hash);
      if (dest >= 0 && targets[dest].getBoundingClientRect().top < innerHeight) current = dest;
    }
    paint();
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  nav.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (!desktop.matches) rail.open = false;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    target.setAttribute('tabindex', '-1');
    target.focus({preventScroll:true});
  });
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  window.addEventListener('hashchange', schedule);
  new MutationObserver(() => { translate(); schedule(); }).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  translate();
  schedule();
})();
