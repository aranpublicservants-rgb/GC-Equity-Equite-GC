(() => {
  'use strict';
  const here = new URL(location.href);
  const requested = here.searchParams.get('lang');
  const current = document.documentElement.lang.slice(0, 2);
  if (!['en', 'fr'].includes(requested) || requested === current) return;
  const target = new URL(requested === 'fr' ? './fr.html' : './', here);
  target.search = here.search;
  target.hash = here.hash;
  location.replace(target.href);
})();
