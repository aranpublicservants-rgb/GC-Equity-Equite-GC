(() => {
  for (const section of document.querySelectorAll('[data-occ-locale]')) {
    const controls = section.querySelector('[data-occ-control]');
    const select = controls.querySelector('select');
    const panels = [...section.querySelectorAll('[data-occ-question]')];
    if (panels.length !== select.options.length) continue;
    const showQuestion = () => {
      for (const panel of panels) panel.hidden = panel.dataset.occQuestion !== select.value;
    };
    select.addEventListener('change', showQuestion);
    showQuestion();
    controls.hidden = false;
  }
})();
