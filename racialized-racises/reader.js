(() => {
  'use strict';
  const page = document.querySelector('main[data-gce-reader-hub="racialized"]');
  const sources = page?.querySelector('#sources');
  if (!sources) return;
  const nativeTools = document.body.classList.contains('racialized-aran-reader');
  const pending = new Set(nativeTools ? ['gce-group-comparison-links'] : ['gcw-header','gce-group-comparison-links']);
  function placeSecondaryTools() {
    for (const id of pending) {
      const node = document.getElementById(id);
      if (!node) continue;
      sources.append(node);
      pending.delete(id);
    }
    const settings = document.querySelector('body > header > details.settings');
    if (settings && !nativeTools) sources.append(settings);
    if (!pending.size) observer.disconnect();
  }
  const observer = new MutationObserver(changes => {
    if (changes.some(change => [...change.addedNodes].some(node => pending.has(node.id)))) placeSecondaryTools();
  });
  observer.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('DOMContentLoaded',placeSecondaryTools,{once:true});
})();
