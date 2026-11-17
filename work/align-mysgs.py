from pathlib import Path
import subprocess
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai')
w=root/'website'
def old(file):return subprocess.check_output(['git','show',f'backup/local-integrations-2026-11-16:{file}'],cwd=root,text=True)
# Keep upstream multi-query retrieval and add our two read-only source tools.
p=w/'src/ai/tools.js';s=p.read_text();o=old('website/src/ai/tools.js')
s=s.replace("import { config } from '../config.js';", "import { config } from '../config.js';\nimport { catalogueInfo, searchClubCatalogue } from '../knowledge/clubs.js';\nimport { announcementBotEnabled, getAnnouncementData, announcementSources } from '../integrations/announcements.js';")
defs=o[o.index('export const TOOL_DEFS = [')+len('export const TOOL_DEFS = ['):o.index("  {\n    name: 'search_school_knowledge'")]
s=s.replace('export const TOOL_DEFS = [','export const TOOL_DEFS = ['+defs)
helper=o[o.index('  const botData = async'):o.index('  switch (name) {')]
cases=o[o.index("    case 'get_club_catalogue':"):o.index("    case 'search_school_knowledge':")]
s=s.replace('  switch (name) {',helper+'  switch (name) {\n'+cases)
s=s.replace("      if (t.saved) addSource({ type: 'timetable', label: 'Your timetable' });", "      if (t.saved) addSource({ type: 'timetable', label: 'Your timetable' });\n      if (t.source_url) addSource({ type: 'calendar', label: 'Live Announcements: school schedule', url: t.source_url });")
s=s.replace('      const menu = getMenu(date);',"      if (announcementBotEnabled()) {\n        const live = await botData('lunch', date);\n        if (live.available || !getMenu(date).entries.length) return live;\n      }\n      const menu = getMenu(date);")
s=s.replace('      let personal = null;',"      const remoteEnd = new Date(Math.min(to.getTime(), from.getTime() + 30 * 86400_000)).toLocaleDateString('en-CA', { timeZone: tz });\n      const live = announcementBotEnabled() ? await botData('events', start, remoteEnd) : undefined;\n      let personal = null;")
s=s.replace('        school_events: school.map','        live_announcements: live,\n        school_events: school.map').replace("          school.length ? null : 'No school events found for this query.',", "          school.length || live?.available ? null : 'No school events found for this query.',")
s=s.replace("    case 'get_recent_updates': {", "    case 'get_recent_announcements':\n    case 'get_recent_updates': {")
s=s.replace("      const items = recentSourceUpdates", "      const live = announcementBotEnabled() ? await botData('announcements', todayKey()) : undefined;\n      const items = recentSourceUpdates")
s=s.replace('        items: items.map','        live_announcements: live,\n        items: items.map').replace("note: items.length ? undefined : 'No dated news", "note: items.length || live?.available ? undefined : 'No dated news")
p.write_text(s)
# Dotenv remains anchored to this website, with old local Gemini setting accepted.
p=w/'src/config.js';s=p.read_text().replace("dotenv.config({ quiet: true });\n\nconst root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');", "const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');\ndotenv.config({ path: path.join(root, '.env'), quiet: true });")
s=s.replace("reasoningEffort: (env.AI_REASONING_EFFORT || '').toLowerCase(),", "reasoningEffort: (env.AI_REASONING_EFFORT || env.GEMINI_REASONING_EFFORT || '').toLowerCase(),")
s=s.replace('  calendar: {', "  announcements: { url: env.ANNOUNCEMENT_BOT_URL ?? 'https://announcement-bot.vercel.app' },\n\n  calendar: {")
p.write_text(s)
# Built-in club data remains usable immediately; the registry can take over without duplicates.
p=w/'src/knowledge/index.js';s=p.read_text().replace("import { graphDocs, mentionedIn, onGraphChange } from './graph.js';", "import { graphDocs, mentionedIn, onGraphChange } from './graph.js';\nimport { clubCatalogueDocs } from './clubs.js';")
s=s.replace('setSourceDocs(sourceId, label, docs, { trust } = {})', 'setSourceDocs(sourceId, label, docs, { trust, kind } = {})').replace('sourceDocs.set(sourceId, { label, docs, trust })','sourceDocs.set(sourceId, { label, docs, trust, kind })')
s=s.replace('[sid, { label, docs, trust }]','[sid, { label, docs, trust, kind }]').replace("source: { type: 'source', label:", "source: { type: kind || 'source', label:")
s=s.replace('return [...handbook, ...graphDocs(),', "return [...handbook, ...(sourceDocs.has('clubs-catalogue') ? [] : clubCatalogueDocs()), ...graphDocs(),")
s=s.replace("    if (d.source.type === 'graph')", "    if (d.source.type === 'catalogue') s *= 1.25;\n    if (d.source.type === 'graph')")
p.write_text(s)
# Preserve the upstream agent architecture and PDF extraction; retain our Gemini stream behavior.
p=w/'src/ai/agent.js';s=p.read_text().replace("import { coreFacts } from '../knowledge/index.js';", "import { coreFacts } from '../knowledge/index.js';\nimport { catalogueInfo } from '../knowledge/clubs.js';")
s=s.replace("function compatClient(provider) {", "function compatClient(provider) {\n  if (provider === 'gemini' && !config.ai.geminiKey) throw new Error('GEMINI_API_KEY is not set');")
s=s.replace("new OpenAI({ apiKey: config.ai.geminiKey, baseURL: config.ai.geminiBaseUrl })", "new OpenAI({ apiKey: config.ai.geminiKey, baseURL: config.ai.geminiBaseUrl, timeout: 30_000, maxRetries: 0 })")
o=old('website/src/ai/agent.js')
start=o.index('How to answer:\n')+len('How to answer:\n');end=o.index('- For anything about the school beyond',start)
localRules=o[start:end]
s=s.replace('How to work out an answer:\n', 'Local data sources:\n'+localRules+'\nHow to work out an answer:\n')
a=s.index('async function runCompat(');b=s.index('\n/**\n * One-shot JSON',a)
# Retain the proven accumulator (IDs, fragmented arguments, and Gemini thought signatures).
prior=o[o.index('async function runOpenAI('):o.index('\n/**\n * One-shot JSON',o.index('async function runOpenAI('))]
prior=prior.replace('async function runOpenAI({ system, history, ctx, onEvent, signal })', 'async function runCompat(provider, { stable, context, history, ctx, onEvent, signal })')
prior=prior.replace('const client = getOpenAI();', "const client = compatClient(provider);\n  const model = await compatModel(provider);\n  const system = `${stable}\\n\\n${context}`;")
prior=prior.replace('MAX_TOOL_ROUNDS','config.ai.maxToolRounds').replace('model: compatibleModel(),','model,').replace('...completionOptions(config.ai.maxTokens),','...compatCompletionOptions(provider, config.ai.maxTokens),')
blockstart=prior.index('    for (const call of choice.tool_calls) {');blockend=prior.index('\n  }\n  return out;',blockstart)
prior=prior[:blockstart]+'''    const parsed = choice.tool_calls.map(call => {
      try { return { name: call.function.name, input: JSON.parse(call.function.arguments || '{}') }; }
      catch { return { name: '__invalid__', input: {} }; }
    });
    const results = await runTools(parsed, ctx);
    choice.tool_calls.forEach((call, i) => msgs.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(results[i]) }));'''+prior[blockend:]
options='''function compatCompletionOptions(provider, maxTokens) {
  return {
    ...(provider === 'gemini' ? { max_tokens: Math.max(maxTokens, 4096) } : { max_completion_tokens: maxTokens }),
    ...(config.ai.reasoningEffort ? { reasoning_effort: config.ai.reasoningEffort } : {}),
  };
}

'''
s=s[:a]+options+prior+s[b:]
s=s.replace("...(provider === 'gemini' ? { max_tokens: maxTokens } : { max_completion_tokens: maxTokens }),", '...compatCompletionOptions(provider, maxTokens),')
s=s.replace('  const status = err?.status;', "  const status = err?.status;\n  if (err?.message === 'GEMINI_API_KEY is not set') return 'Add GEMINI_API_KEY to website/.env and restart the server to enable chat.';\n  if (['TimeoutError', 'APIConnectionTimeoutError'].includes(err?.name)) return 'The AI provider took too long to respond. Please try again.';")
p.write_text(s)
# Keep the new account/PDF/source management routes and preserve SSE keepalives.
p=w/'src/routes/api.js';s=p.read_text().replace("    const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\\n\\n`);", "    const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\\n\\n`);\n    let keepalive;")
s=s.replace("      send({ type: 'start', conversationId: convo.id, title: convo.title });", "      send({ type: 'start', conversationId: convo.id, title: convo.title });\n      keepalive = setInterval(() => { if (!res.destroyed && !res.writableEnded) res.write(': keepalive\\n\\n'); }, 5_000);\n      keepalive.unref();\n      res.once('close', () => clearInterval(keepalive));")
s=s.replace("      else res.status(502).json({ error: friendlyAiError(err) });\n    }", "      else res.status(502).json({ error: friendlyAiError(err) });\n    } finally {\n      clearInterval(keepalive);\n    }",1)
p.write_text(s)
# Keep Google sign-in, PDF upload, admin tools and the chat-only welcome page.
p=w/'public/app.js';s=p.read_text().replace("import { renderMarkdown } from './markdown.js';", "import { renderMarkdown } from './markdown.js';\nimport { safeSourceUrl } from './source-links.js';")
s=s.replace('  loadToday();\n','');a=s.index('const shortWhen = ');b=s.index('// ---------- Conversations ----------',a);s=s[:a]+s[b:]
s=s.replace("h('span', {}, s.label)", "h('span', {}, String(s.label).replace(/\\bAnnouncement Bot\\b/g, 'Live Announcements'))")
s=s.replace("    const safe = s.type === 'source' && s.url && /^https:\\/\\//.test(s.url);", "    const safe = safeSourceUrl(s.url);").replace("href: s.url, target: '_blank'", "href: safe, target: '_blank'")
s=s.replace("const TT_BLOCKS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];", "let TT_BLOCKS = [...'ABCDEFGH'];")
s=s.replace('  renderClasses(data.classes);', '  TT_BLOCKS = data.blocks || TT_BLOCKS;\n  renderClasses(data.classes);')
s=s.replace("'Day 1'), ...TT_BLOCKS.slice(0, 5).map(row)", "`Blocks ${TT_BLOCKS[0]}–${TT_BLOCKS[Math.ceil(TT_BLOCKS.length / 2) - 1]}`), ...TT_BLOCKS.slice(0, Math.ceil(TT_BLOCKS.length / 2)).map(row)")
s=s.replace("'Day 2'), ...TT_BLOCKS.slice(5).map(row)", "`Blocks ${TT_BLOCKS[Math.ceil(TT_BLOCKS.length / 2)]}–${TT_BLOCKS.at(-1)}`), ...TT_BLOCKS.slice(Math.ceil(TT_BLOCKS.length / 2)).map(row)")
p.write_text(s)
# The local data sources and Gemini example are tracked, not hidden in ignored runtime state.
p=w/'.env.example';s=p.read_text().replace('AI_PROVIDER=anthropic','AI_PROVIDER=gemini').replace('GEMINI_MODEL=\n','GEMINI_MODEL=gemini-3.1-flash-lite\n').replace('AI_REASONING_EFFORT=\n','AI_REASONING_EFFORT=minimal\n')
s+='\n# Public live school data; blank disables this integration.\nANNOUNCEMENT_BOT_URL=https://announcement-bot.vercel.app\n'
p.write_text(s)
p=w/'.env';s=p.read_text()
import re
s=re.sub(r'^ACCESS_MODE=.*$', 'ACCESS_MODE=domain',s,flags=re.M)
if not re.search(r'^GOOGLE_ALLOWED_DOMAIN=',s,flags=re.M):s+='\nGOOGLE_ALLOWED_DOMAIN=stgeorges.bc.ca\n'
p.write_text(s)
p=root/'README.md';s=p.read_text();o=old('README.md');extra=o[o.index('## Announcement Bot integration'):];s+='\n'+extra.replace('Announcement Bot','Live Announcements');p.write_text(s)
# Use the newer auth model in isolated legacy timetable tests.
p=w/'test/core.test.js';s=p.read_text().replace("process.env.NODE_ENV = 'test';", "process.env.NODE_ENV = 'test';\nprocess.env.ANNOUNCEMENT_BOT_URL = '';");p.write_text(s)
