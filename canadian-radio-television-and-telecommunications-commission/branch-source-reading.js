/* Present CRTC's published branch response shares without changing raw records. */
(() => {
  const data = document.getElementById('dp-data');
  if (!data || JSON.parse(data.textContent).id !== 'canadian-radio-television-and-telecommunications-commission') return;
  const source = 'https://open.canada.ca/data/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f/resource/6e005f62-530c-4bc1-babe-126d9cbab128';
  for (const root of document.querySelectorAll('.dp-library')) {
    const picker = root.querySelector('.dp-file-picker');
    const view = root.querySelector('.dp-data-view');
    const fr = root.closest('[lang]').lang === 'fr';
    const headings = {
      'Unit (English)': 'Unit', 'Unit (French)': 'Unité',
      'Group (English)': 'Group', 'Group (French)': 'Groupe',
      'ANS1': fr ? 'Réponse 1 (%)' : 'Answer 1 (%)',
      'ANS2': fr ? 'Réponse 2 (%)' : 'Answer 2 (%)'
    };
    const initialized = new WeakSet();
    const refresh = () => {
      const chooser = view.querySelector('.dp-columns');
      if (picker.value !== 'pses-2024-branches' || !chooser || view.getAttribute('aria-busy') === 'true') return;
      if (!initialized.has(chooser)) {
        const labels = [...chooser.querySelectorAll('label')];
        const shares = ['ANS1', 'ANS2'].map(code => labels.find(label => label.textContent.trim() === code));
        if (shares.some(label => !label)) return;
        initialized.add(chooser);
        shares.forEach(label => {
          const input = label.querySelector('input');
          if (!input.checked) input.click();
        });
        const note = document.createElement('p');
        const link = document.createElement('a');
        note.className = 'small';
        note.append(fr ? 'Les choix de réponse varient selon la question. Consultez le ' : 'Answer choices vary by question. See the ');
        link.href = source;
        link.textContent = fr ? 'dictionnaire bilingue du sondage' : 'bilingual survey data dictionary';
        note.append(link, '.');
        chooser.before(note);
      }
      for (const label of view.querySelectorAll('.dp-record-filters label, .dp-columns label')) {
        const node = [...label.childNodes].find(n => n.nodeType === Node.TEXT_NODE && Object.hasOwn(headings, n.textContent.trim()));
        if (node) node.textContent = headings[node.textContent.trim()];
      }
      for (const button of view.querySelectorAll('thead [data-sort]')) {
        const raw = button.textContent.trim();
        if (Object.hasOwn(headings, raw)) button.textContent = headings[raw];
      }
    };
    new MutationObserver(refresh).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] });
    refresh();
  }
})();
