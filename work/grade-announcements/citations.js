// Search candidates remain internal. Only explicit answer citations become cards.
const MARKER = /\[\[\s*source\s*:\s*(S\d+)\s*\]\]/gi;
export function attributedAnswer(text, candidates) {
  const ids = new Set([...text.matchAll(MARKER)].map(match => match[1].toUpperCase()));
  const urls = new Set([...text.matchAll(/\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g)].map(match => match[1]));
  return { text: text.replace(MARKER, '').trim(), sources: candidates.filter((source, index) => ids.has(`S${index+1}`) || (source.url && urls.has(source.url))) };
}

/** Buffer bracket tokens so citation spacing and chunk boundaries cannot expose markers. */
export function citationStream(emit) {
  let pending = '';
  const drain = final => {
    while (pending) {
      const start = pending.indexOf('[');
      if (start < 0) { emit(pending); pending=''; break; }
      if (start) { emit(pending.slice(0,start)); pending=pending.slice(start); }
      if (pending.length === 1 && !final) break;
      if (!pending.startsWith('[[')) { emit(pending[0]); pending=pending.slice(1); continue; }
      const end = pending.indexOf(']]',2);
      if (end < 0 && !final && pending.length < 120) break;
      if (end < 0) { emit(pending[0]); pending=pending.slice(1); continue; }
      const token = pending.slice(0,end+2);
      const visible = token.replace(MARKER,'');
      if (visible) emit(visible);
      pending=pending.slice(end+2);
    }
  };
  return {write(text) {pending+=text;drain(false);},end() {drain(true);}};
}
