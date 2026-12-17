/* GC Equity shared download and copy helper.
   Plumbing only: callers keep responsibility for rows, filters, calculations,
   source wording, suppression and population/period labels. */
(() => {
  'use strict';
  if (window.GCEDownloads) return;

  const language = value => String(value || document.documentElement.lang || 'en')
    .toLowerCase().startsWith('fr') ? 'fr' : 'en';
  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const slug = (value, lang) => {
    const text = clean(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72)
      .replace(/-+$/g, '');
    return text || (language(lang) === 'fr' ? 'tableau' : 'table');
  };
  const dateStamp = value => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return String(value);
    const date = value instanceof Date ? value : new Date();
    const pad = number => String(number).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };
  const filename = ({title, scope, lang, date, extension = 'csv'} = {}) => {
    const locale = language(lang);
    const prefix = locale === 'fr' ? 'equite-gc' : 'gc-equity';
    const parts = [prefix, slug(title, locale)];
    if (scope) parts.push(slug(scope, locale));
    parts.push(locale, dateStamp(date));
    return `${parts.join('-')}.${String(extension).replace(/^\./, '').toLowerCase()}`;
  };
  const formulaGuard = value => {
    const text = String(value ?? '');
    return /^[=+@]/.test(text) || /^-[^0-9.]/.test(text) || /^[\t\r]/.test(text)
      ? `'${text}` : text;
  };
  const csvCell = value => `"${formulaGuard(value).replace(/"/g, '""')}"`;
  const csvText = (rows, {bom = true} = {}) =>
    `${bom ? '\ufeff' : ''}${(rows || []).map(row => (row || []).map(csvCell).join(',')).join('\r\n')}\r\n`;
  const tsvText = rows => (rows || [])
    .map(row => (row || []).map(value => clean(value).replace(/\t/g, ' ')).join('\t'))
    .join('\n');
  const downloadBlob = (name, blob) => {
    try {
      if (!blob) return false;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = name;
      anchor.hidden = true;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      return true;
    } catch {
      return false;
    }
  };
  const downloadText = (name, text, type = 'text/plain;charset=utf-8') =>
    downloadBlob(name, new Blob([text], {type}));
  const copyText = async text => {
    try {
      if (!navigator.clipboard?.writeText) return false;
      await navigator.clipboard.writeText(String(text ?? ''));
      return true;
    } catch {
      return false;
    }
  };
  const statusText = (kind, lang) => {
    const fr = language(lang) === 'fr';
    const messages = {
      downloadStarted: ['Download started.', 'Téléchargement commencé.'],
      downloadFailed: [
        'The download could not start. Try copy or print instead.',
        'Le téléchargement n’a pas pu commencer. Essayez plutôt de copier ou d’imprimer.',
      ],
      copied: ['Copied.', 'Copié.'],
      copyFailed: [
        'Copy the selected text manually, or use the CSV download.',
        'Copiez le texte sélectionné manuellement ou utilisez le téléchargement CSV.',
      ],
    };
    return (messages[kind] || messages.downloadFailed)[fr ? 1 : 0];
  };

  window.GCEDownloads = Object.freeze({
    language,
    slug,
    filename,
    csvCell,
    csvText,
    tsvText,
    downloadBlob,
    downloadText,
    copyText,
    statusText,
  });
})();
