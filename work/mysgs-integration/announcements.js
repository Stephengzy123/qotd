// Read-only access to Announcement Bot. No database, Discord, or admin credentials.
import { config } from '../config.js';
import { parseCalendar } from '../calendar/ics.js';

const cache = new Map();
const pending = new Map();
let legacyUntil = 0;
const MAX_BYTES = 2 * 1024 * 1024;
const dayKey = (date) => new Date(date).toLocaleDateString('en-CA', { timeZone: config.timezone });

export function announcementBotEnabled() { return Boolean(config.announcements?.url); }

async function read(url, json = true) {
  const res = await fetch(url, { headers: { Accept: json ? 'application/json' : 'text/calendar' }, redirect: 'error', signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    const err = new Error(`Announcement Bot returned HTTP ${res.status}.`);
    err.status = res.status;
    throw err;
  }
  if (Number(res.headers.get('content-length')) > MAX_BYTES) throw new Error('Announcement Bot response is too large.');
  if (!res.body) throw new Error('Announcement Bot returned an empty response.');
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error('Announcement Bot response is too large.'); }
    chunks.push(Buffer.from(value));
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return json ? JSON.parse(text) : text;
}

function rotationFor(events, date) {
  const daily = events.filter(event => event.date === date);
  if (daily.some(event => /\b(?:no school|school closed)\b/i.test(event.title))) return null;
  const rotations = daily.flatMap(event => {
    const m = event.title.toUpperCase().match(/^\s*(?:DAY\s*\d+\s*[-:]?\s*)?\(?\s*(XB|[A-H]{4})\s*\)?\s*$/);
    if (!m) return [];
    const letters = m[1] === 'XB' ? ['X'] : [...m[1]];
    return new Set(letters).size === letters.length ? [{ title: event.title, letters }] : [];
  });
  return new Set(rotations.map(item => item.letters.join(''))).size === 1 ? rotations[0] : null;
}

async function legacy(base, { resource, from, to, search }) {
  const calendar = resource !== 'announcements';
  const live = resource === 'all' || resource === 'announcements';
  const feed = new URL('/api/calendar/custom.ics', base);
  feed.searchParams.set('include', resource === 'lunch' ? 'lunch' : resource === 'schedule' ? 'rotations' : 'announcement,manual,imported,rotations,lunch');
  const liveUrl = new URL('/api/live', base);
  if (search) liveUrl.searchParams.set('search', search);
  const [text, messages] = await Promise.all([calendar ? read(feed, false) : null, live ? read(liveUrl) : null]);
  if (text && !/BEGIN:VCALENDAR/.test(text)) throw new Error('Announcement Bot returned an invalid calendar.');
  if (messages && !Array.isArray(messages.messages)) throw new Error('Announcement Bot returned invalid announcements.');
  const fromInstant = new Date(`${from}T00:00:00Z`);
  const toInstant = new Date(`${to}T23:59:59Z`);
  const entries = text ? parseCalendar(text, 'Announcement Bot', fromInstant, toInstant).map(event => ({
    id: event.id, date: event.allDay ? event.start.slice(0, 10) : dayKey(event.start), endDate: event.allDay ? new Date(new Date(event.end).getTime() - 1).toISOString().slice(0, 10) : dayKey(new Date(new Date(event.end).getTime() - 1)), title: event.title, details: event.description,
  })).filter(event => event.date <= to && event.endDate >= from) : [];
  const menus = entries.filter(event => event.title === 'Senior School Lunch').map(event => ({ date: event.date, text: event.details || '' }));
  const events = entries.filter(event => event.title !== 'Senior School Lunch');
  const days = [];
  if (resource === 'schedule' || resource === 'all') {
    for (let date = from; date <= to; date = new Date(Date.parse(date) + 86400_000).toISOString().slice(0, 10)) {
      days.push({ date, rotation: rotationFor(events, date), periods: null });
    }
  }
  return {
    version: 1, timezone: config.timezone, range: { from, to },
    ...(calendar && resource !== 'lunch' ? { events } : {}),
    ...(resource === 'lunch' || resource === 'all' ? { menus } : {}),
    ...(days.length ? { days, note: 'Block rotation is live. Bell times require the /api/school-context endpoint to be deployed; do not infer times.' } : {}),
    ...(messages ? { messages: messages.messages.map(item => ({ id: item.id, message: item.message, sentAt: item.sentAt, type: item.type })), hasMoreMessages: messages.hasMore } : {}),
  };
}

export async function getAnnouncementData({ resource = 'all', from, to = from, search = '' } = {}) {
  if (!announcementBotEnabled()) throw new Error('ANNOUNCEMENT_BOT_URL is not configured.');
  const base = new URL(config.announcements.url);
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error('Invalid ANNOUNCEMENT_BOT_URL.');
  const key = JSON.stringify([base.href, resource, from, to, search]);
  const saved = cache.get(key);
  if (saved && saved.expires > Date.now()) return structuredClone(saved.value);
  if (pending.has(key)) return structuredClone(await pending.get(key));
  const load = async () => {
    let data;
    if (legacyUntil <= Date.now()) {
      const endpoint = new URL('/api/school-context', base);
      for (const [key, value] of Object.entries({ resource, from, to, search })) endpoint.searchParams.set(key, value);
      try {
        data = await read(endpoint);
        if (data.version !== 1 || !data.range) throw new Error('Unsupported Announcement Bot response.');
      } catch (err) {
        if (err.status !== 404) throw err;
        legacyUntil = Date.now() + 60_000;
      }
    }
    data ||= await legacy(base, { resource, from, to, search });
    const value = { ...data, fetchedAt: new Date().toISOString(), sourceUrl: new URL(resource === 'announcements' ? '/live' : '/live/calendar', base).href };
    if (cache.size >= 64) cache.delete(cache.keys().next().value);
    cache.set(key, { value, expires: Date.now() + 30_000 });
    return value;
  };
  const task = load();
  pending.set(key, task);
  try { return structuredClone(await task); } finally { pending.delete(key); }
}

/** Shape public bot data for the website's Today/Lunch/Next up cards. */
export function announcementBoard(data, date) {
  const label = value => new Date(`${value}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const events = (data.events || []).map(event => ({
    ...event,
    title: String(event.title).slice(0, 200),
    when: `${label(event.date)}${event.endDate && event.endDate !== event.date ? ` → ${label(event.endDate)}` : ''} (all day)`,
    details: event.details ? String(event.details).slice(0, 600) : undefined,
    calendar: 'Announcement Bot',
  }));
  const menu = (data.menus || []).filter(item => item.date >= date).sort((a, b) => a.date.localeCompare(b.date))[0];
  return {
    today: events.filter(event => event.date <= date && (event.endDate || event.date) >= date),
    upcoming: events.filter(event => event.date > date).sort((a, b) => a.date.localeCompare(b.date)),
    menu: menu ? [menu.text || (menu.items || []).map(item => `${item.category}: ${item.dish}`).join('\n')] : [],
    menuDate: menu?.date || date,
    news: [...(data.messages || [])].sort((a, b) => b.sentAt.localeCompare(a.sentAt)).slice(0, 3).map(item => ({
      channel: 'Announcement Bot', author: 'Announcement Bot', text: String(item.message).slice(0, 280),
      url: new URL('/live', data.sourceUrl).href, ts: item.sentAt,
    })),
  };
}
