/* Language and saved display choice for hidden-facts.html. */
(() => {
  'use strict';
  const root = document.documentElement;
  try {
    const theme = localStorage.getItem('gcEquityTheme');
    if (theme === 'dark' || theme === 'contrast') root.dataset.theme = theme;
    const asked = new URLSearchParams(location.search).get('lang');
    root.lang = asked === 'fr' || asked === 'en' ? asked : localStorage.getItem('gcEquityLang') === 'fr' ? 'fr' : 'en';
  } catch { /* storage can be blocked */ }
  const words = () => {
    const fr = root.lang.toLowerCase().startsWith('fr');
    document.title = fr ? 'Faits cachés par thème | Équité-GC' : 'Hidden facts by theme | GC Equity';
    document.querySelectorAll('.hf-page [data-en]').forEach(e => { e.textContent = fr ? e.dataset.fr : e.dataset.en; });
  };
  document.addEventListener('DOMContentLoaded', () => { words(); new MutationObserver(words).observe(root, { attributes: true, attributeFilter: ['lang'] }); });
})();
