/* Download only the rendered disability-type result without changing its source or controls. */
(() => {
  'use strict';
  const panel = document.querySelector('#snps-2025-staffing-barriers details[data-snps-context="disability"]');
  const output = panel?.querySelector('[data-snps-output]');
  if (!output) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'disability-staffing-download';
  const tools = document.createElement('p');
  tools.hidden = true;
  tools.append(button);
  output.after(tools);
  const french = () => document.documentElement.lang.toLowerCase().startsWith('fr');
  function refresh() {
    button.textContent = french() ? 'Télécharger les résultats affichés (CSV)' : 'Download displayed results (CSV)';
    const hasSelection = !!output.querySelector('select[data-snps-control="group"]');
    tools.hidden = !hasSelection;
    button.disabled = !output.querySelector('tbody tr');
  }
  const quote = value => {
    const text = String(value).trim();
    const safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  button.addEventListener('click', () => {
    const table = output.querySelector('table');
    const selects = ['org', 'question'].map(key => output.querySelector('select[data-snps-control="' + key + '"]'));
    if (!table?.tBodies[0]?.rows.length || selects.some(select => !select?.selectedOptions[0])) return;
    const [org, question] = selects.map(select => select.selectedOptions[0].text);
    const fields = french() ? ['Ministère ou organisme', 'Code de question', 'Question du sondage'] : ['Department or agency', 'Question code', 'Survey question'];
    const headers = Array.from(table.tHead.rows[0].cells, cell => cell.textContent);
    const rows = Array.from(table.tBodies[0].rows, row => [org, selects[1].value, question, ...Array.from(row.cells, cell => cell.textContent)]);
    const blob = new Blob(['\ufeff', [fields.concat(headers), ...rows].map(row => row.map(quote).join(',')).join('\r\n'), '\r\n'], {type:'text/csv;charset=utf-8'});
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = 'snps-2025-disability-type-current.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  new MutationObserver(refresh).observe(output, {childList:true,subtree:true});
  new MutationObserver(refresh).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  refresh();
})();
