from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/sources/connectors/grade-announcements.js';t=p.read_text().replace('Sep(?:tember)?','Sep(?:t(?:ember)?)?');needle="    const links = (slide.blocks || [])";at=t.index(needle);t=t[:at]+'''    for (const match of text.matchAll(/\\b20\\d{2}-\\d{2}-\\d{2}\\b/g)) {
      if (Number.isFinite(Date.parse(match[0]+'T12:00:00Z')) && new Date(match[0]+'T12:00:00Z').toISOString().slice(0,10) === match[0]) dates.push(`${match[0]} (explicit ISO date)`);
    }
''' +t[at:];t=t.replace("  const year = Number(snapshot.source.schoolYearStart);", "  if (!Number.isInteger(snapshot.source.grade) || snapshot.source.grade < 8 || snapshot.source.grade > 12 || !Number.isFinite(Date.parse(snapshot.fetchedAt))) throw new Error('Invalid grade or retrieval timestamp.');\n  const year = Number(snapshot.source.schoolYearStart);");p.write_text(t)
p=root/'src/ai/tools.js';t=p.read_text().replace('hits.slice(0, 4).forEach((h) => addSource(h.source));','hits.forEach((h) => addSource(h.source));');t=t.replace("if (gradeQuery && /announc|upcoming|event|calendar|deadline|happening|coming up/i.test(queries.join(' '))) return gradeData(Number(gradeQuery[1]));", """if (gradeQuery && /announc|upcoming|event|calendar|deadline|happening|coming up/i.test(queries.join(' '))) {
        const dates = /upcoming|events?|calendar|deadlines?|happening|coming up/i.test(queries.join(' '));
        return gradeData(Number(gradeQuery[1]), dates ? 'dates' : 'all');
      }""");p.write_text(t)
p=root/'src/knowledge/index.js';t=p.read_text();a=t.index('  const address = value =>',t.index('export function getSourcePassages'));b=t.index('  const exact =',a);t=t[:a]+'''  const address = (value, keepSlide = true) => {
    try {
      const u = new URL(value);
      const deck = u.hostname === 'docs.google.com' && u.pathname.match(/^\\/presentation\\/d\\/([\\w-]+)(?:\\/(?:edit|view|preview))?\\/?$/);
      if (deck) { u.pathname = `/presentation/d/${deck[1]}/edit`; u.search = ''; }
      if (!(deck && keepSlide && u.hash.startsWith('#slide=id.'))) u.hash = '';
      return u.href;
    } catch { return null; }
  };
  const target = address(url);
  const deckOverview = target && /^https:\\/\\/docs\\.google\\.com\\/presentation\\/d\\/[\\w-]+\\/edit$/.test(target);
  const matching = docs.filter(doc => (target && (address(doc.source.url) === target || (deckOverview && address(doc.source.url, false) === target))) ||
    (!target && file && doc.source.file === file) ||
    (!target && !file && label && doc.source.label === label));
''' +t[b:];p.write_text(t)
p=root/'src/sources/index.js';t=p.read_text();a=t.index('function isDue(src)');b=t.index('\n/** Load config',a);t=t[:a]+'''export function sourceRefreshDue(src, cached = {}, now = Date.now()) {
  // A failed attempt also starts the retry interval; don't hammer an unavailable service.
  const latest = Math.max(0, ...[cached.lastRefresh, cached.lastAttempt].map(value => Date.parse(value)).filter(Number.isFinite));
  const every = Math.max(5, Number(src.refreshMinutes) || 60) * 60_000;
  return !latest || now - latest >= every;
}
''' +t[b:];t=t.replace('if (isDue(s))', 'if (sourceRefreshDue(s, cache.data.sources[s.id]))');p.write_text(t)
p=root/'public/source-reader.js';t=p.read_text().replace("dialog.addEventListener('close', () => { controller?.abort(); request++; history = []; current = null; });", "dialog.addEventListener('close', () => { controller?.abort(); request++; history = []; current = null; body.removeAttribute('aria-busy'); });");p.write_text(t)
