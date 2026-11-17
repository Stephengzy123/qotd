from pathlib import Path
import shutil
w=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
source=Path('/Users/stephengzy/Documents/Codex/2026-09-09/create-an-image-of/work/source-reader')
shutil.copyfile(source/'source-preview.js',w/'src/source-preview.js')
shutil.copyfile(source/'source-reader.js',w/'public/source-reader.js')
p=w/'src/knowledge/index.js';s=p.read_text();s+='''
/** Read only passages already available through school search; never accept a filesystem path. */
export function getSourcePassages({ url, file, label } = {}) {
  if (dirty || !index) build();
  const address = value => { try { const u = new URL(value); u.hash = ''; return u.href; } catch { return null; } };
  const target = address(url);
  return docs.filter(doc => (target && address(doc.source.url) === target) ||
    (!target && file && doc.source.file === file) ||
    (!target && !file && label && doc.source.label === label));
}
''';p.write_text(s)
p=w/'src/integrations/announcements.js';s=p.read_text();s+='''
/** Public, visible message lookup; older announcements do not need to be in the latest page. */
export async function getAnnouncementById(id) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id))) {
    const error = new Error('Invalid announcement reference.'); error.status = 400; throw error;
  }
  const url = new URL('/api/live', config.announcements.url);
  url.searchParams.set('target', id);
  const data = await read(url);
  if (!data.message || data.message.id !== id || data.message.hidden) {
    const error = new Error('This announcement is unavailable or no longer public.'); error.status = 404; throw error;
  }
  return data.message;
}
''';p.write_text(s)
p=w/'src/routes/api.js';s=p.read_text().replace("import { config } from '../config.js';", "import { config } from '../config.js';\nimport { sourcePreview } from '../source-preview.js';")
s=s.replace('  r.use(requireUser);', '''  r.use(requireUser);

  r.get('/source-preview', async (req, res) => {
    const value = key => typeof req.query[key] === 'string' ? req.query[key] : '';
    try {
      res.set('Cache-Control', 'private, no-store');
      res.json(await sourcePreview({ url: value('url'), file: value('file'), label: value('label') }));
    } catch (error) {
      res.status(error.status || 502).json({ error: error.status === 404 ? error.message : 'This source could not be previewed. You can still open the full site.' });
    }
  });''')
p.write_text(s)
p=w/'public/app.js';s=p.read_text().replace("import { safeSourceUrl } from './source-links.js';", "import { safeSourceUrl } from './source-links.js';\nimport { initSourceReader } from './source-reader.js';")
s=s.replace('function sourcesEl(sources = []) {', "const openSource = initSourceReader({ api, renderMarkdown, h });\n\nfunction sourcesEl(sources = []) {")
s=s.replace("return safe ? h('a', { class: 'source', href: safe, target: '_blank', rel: 'noopener noreferrer' }, inner) : h('span', { class: 'source' }, inner);", "return safe ? h('a', { class: 'source', href: safe, 'aria-haspopup': 'dialog' }, inner) : h('button', { class: 'source', type: 'button', 'aria-haspopup': 'dialog', onclick: () => openSource(s) }, inner);")
p.write_text(s)
p=w/'public/index.html';s=p.read_text().replace('  <div id="toast"', '''  <dialog id="source-reader" class="modal modal-profile modal-source" aria-labelledby="sr-title">
    <div class="modal-head">
      <div class="grow"><div id="sr-kind" class="profile-type">Source</div><h2 id="sr-title" class="display">Source</h2></div>
      <button class="icon-btn" data-close aria-label="Close source"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
    </div>
    <div id="sr-body" class="profile-body source-reader-body"></div>
    <div class="source-reader-actions"><button id="sr-back" class="btn btn-ghost btn-sm" type="button" hidden>Back</button><a id="sr-full" class="btn btn-ghost btn-sm" data-source-external target="_blank" rel="noopener noreferrer" hidden>View full site ↗</a></div>
  </dialog>

  <div id="toast"''')
p.write_text(s)
p=w/'public/styles.css';s=p.read_text();s+='''
/* Native source reader: same profile shell and semantic theme as the directory. */
.modal-source { width: min(660px, calc(100% - 32px)); max-height: calc(100dvh - 48px); }
.source-reader-body { min-height: 100px; }
.source-reader-body .md { font-size: 15px; }
.source-reader-body .facts dd { overflow-wrap: anywhere; white-space: pre-wrap; }
.source-reader-section h3 { margin: 0 0 8px; font-size: 15px; font-weight: 600; }
.source-reader-section .md > :first-child { margin-top: 0; }
.source-reader-section .md > :last-child { margin-bottom: 0; }
.source-reader-note { padding-top: 12px; border-top: 1px solid var(--rule); }
.source-reader-actions { display: flex; gap: 8px; justify-content: flex-end; padding: 16px 24px; border-top: 1px solid var(--rule); }
.source-reader-list { display: flex; flex-direction: column; gap: 8px; }
.source-reader-item { display: flex; flex-direction: column; gap: 4px; text-align: left; border: 1px solid var(--rule); border-radius: 8px; background: var(--surface); color: var(--ink); padding: 12px 14px; font: inherit; }
.source-reader-item:hover { border-color: var(--crimson); background: var(--hover); }
.source-reader-item small { color: var(--muted); font-size: 12px; }
.source-table-scroll { overflow-x: auto; }
.source-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.source-table th, .source-table td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--rule); overflow-wrap: anywhere; }
.source-table th { color: var(--muted); font-size: 12px; font-weight: 500; }
@media (max-width: 560px) { .modal-source { width: calc(100% - 20px); max-height: calc(100dvh - 24px); } }
''';p.write_text(s)
