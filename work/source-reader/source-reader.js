import { safeSourceUrl } from './source-links.js';

// Source content shares the school directory's native dialog and theme tokens.
export function initSourceReader({ api, renderMarkdown, h }) {
  const dialog = document.querySelector('#source-reader');
  const title = document.querySelector('#sr-title');
  const kind = document.querySelector('#sr-kind');
  const body = document.querySelector('#sr-body');
  const fullSite = document.querySelector('#sr-full');
  const back = document.querySelector('#sr-back');
  let controller, request = 0, current = null, history = [];
  const setFullSite = raw => {
    const url = safeSourceUrl(raw);
    fullSite.hidden = !url;
    if (url) fullSite.href = url; else fullSite.removeAttribute('href');
  };
  function render(preview) {
    title.textContent = preview.title || 'Source';
    kind.textContent = preview.kind || 'Source';
    setFullSite(preview.url);
    const content = [];
    if (preview.subtitle) content.push(h('p', { class: 'muted small' }, preview.subtitle));
    if (preview.fields?.length) content.push(h('dl', { class: 'facts' }, preview.fields.map(field => h('div', {}, h('dt', {}, field.label), h('dd', {}, field.value)))));
    if (preview.table?.columns?.length) {
      content.push(h('div', { class: 'source-table-scroll' }, h('table', { class: 'source-table' },
        h('thead', {}, h('tr', {}, preview.table.columns.map(column => h('th', { scope: 'col' }, column)))),
        h('tbody', {}, (preview.table.rows || []).map(row => h('tr', {}, row.map(cell => h('td', {}, cell ?? ''))))))));
    }
    for (const block of preview.blocks || []) {
      if (!block.text) continue;
      const md = h('div', { class: 'md' });
      md.innerHTML = renderMarkdown(block.text);
      content.push(h('section', { class: 'source-reader-section' }, block.title ? h('h3', {}, block.title) : null, md));
    }
    if (preview.links?.length) content.push(h('div', { class: 'source-reader-list' }, preview.links.map(link => h('button', {
      type: 'button', class: 'source-reader-item', onclick: () => open({ url: link.url, label: link.title }, { nested: true }),
    }, h('span', {}, link.title), link.detail ? h('small', {}, link.detail) : null))));
    if (preview.note) content.push(h('p', { class: 'muted small source-reader-note' }, preview.note));
    body.replaceChildren(...content);
    body.scrollTop = 0;
  }
  async function open(source, { nested = false, fromHistory = false } = {}) {
    if (!nested) history = [];
    else if (current && !fromHistory) history.push(current);
    current = source;
    back.hidden = !history.length;
    controller?.abort();
    controller = new AbortController();
    const version = ++request;
    title.textContent = source.label || 'Source';
    kind.textContent = 'Source';
    setFullSite(source.url);
    body.replaceChildren(h('p', { class: 'muted', role: 'status' }, 'Loading source…'));
    body.setAttribute('aria-busy', 'true');
    if (!dialog.open) dialog.showModal();
    const params = new URLSearchParams();
    for (const key of ['url', 'file', 'label']) if (source[key]) params.set(key, source[key]);
    try {
      const preview = await api(`/api/source-preview?${params}`, { signal: controller.signal });
      if (version !== request) return;
      render(preview);
    } catch (error) {
      if (version !== request || error.name === 'AbortError') return;
      body.replaceChildren(h('p', { class: 'muted', role: 'status' }, error.message || 'This source could not be loaded.'));
    } finally { if (version === request) body.removeAttribute('aria-busy'); }
  }
  back.addEventListener('click', () => {
    const previous = history.pop();
    if (previous) void open(previous, { nested: true, fromHistory: true });
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
  });
  dialog.addEventListener('close', () => { controller?.abort(); request++; history = []; current = null; });
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest('a[href]');
    if (!anchor || anchor.hasAttribute('data-source-external') || !anchor.closest('.md, .sources, #sr-body')) return;
    const url = safeSourceUrl(anchor.href);
    if (!url) return;
    event.preventDefault();
    void open({ url, label: anchor.textContent.trim() || new URL(url).hostname }, { nested: Boolean(anchor.closest('#sr-body')) });
  });
  return source => open(source);
}
