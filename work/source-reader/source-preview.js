// Native source readers. Reuse indexed/static data before fetching a public page.
import { createHash } from 'node:crypto';
import { config } from './config.js';
import { getSourcePassages } from './knowledge/index.js';
import { catalogueInfo, searchClubCatalogue } from './knowledge/clubs.js';
import { getAnnouncementData, getAnnouncementById } from './integrations/announcements.js';
import { fetchText, htmlToText, parseCsv } from './sources/helpers.js';
import { safeSourceUrl } from '../public/source-links.js';

const dateLabel = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date || '') && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
function unavailable(message, status = 404) { const e = new Error(message); e.status = status; throw e; }
const field = (label, value) => value == null || value === '' ? [] : [{ label, value: String(value) }];
const clip = text => String(text || '').slice(0, 35000);

function clubPreview(url) {
  const range = url.searchParams.get('range');
  const row = range?.match(/^A(\d+):I\1$/i)?.[1];
  const clubs = searchClubCatalogue();
  if (!range) return {
    kind: 'Clubs catalogue', title: catalogueInfo.title, subtitle: `Snapshot · ${catalogueInfo.snapshotDate}`,
    url: url.href, note: catalogueInfo.note,
    links: clubs.map(club => ({ title: club.name, detail: `${club.meetingTime || 'Time not listed'} · ${club.category}`, url: club.sourceUrl })),
  };
  const club = clubs.find(item => item.row === Number(row));
  if (!club) unavailable('This row is not included in the saved catalogue.');
  return { kind: 'Club', title: club.name, subtitle: `Clubs catalogue · snapshot ${catalogueInfo.snapshotDate}`, url: club.sourceUrl,
    fields: [...field('Category', club.category), ...field('Meeting time', club.meetingTime), ...field('Listed / requested room', club.location),
      ...field('Grades', club.grades), ...field('Club leaders', club.leaders), ...field('Sponsor as listed', club.sponsor), ...field('Published club contact', club.contact)],
    blocks: [{ title: 'About the club', text: club.description }, ...(club.extraInfo ? [{ title: 'Extra information', text: club.extraInfo }] : [])],
    note: `${catalogueInfo.note}${club.sameNameEntries > 1 ? ` There are ${club.sameNameEntries} separate entries with this name.` : ''}`,
  };
}

async function schoolPreview(url) {
  const date = validDate(url.searchParams.get('date')) ? url.searchParams.get('date') : new Date().toLocaleDateString('en-CA', { timeZone: config.timezone });
  const id = url.searchParams.get('announcement');
  if (url.pathname === '/live' && id) {
    const message = await getAnnouncementById(id);
    return { kind: 'Live Announcements', title: message.senderName || 'Announcement', subtitle: new Date(message.sentAt).toLocaleString('en-CA', { timeZone: config.timezone, dateStyle: 'long', timeStyle: 'short' }),
      url: url.href, blocks: [{ text: clip(message.message) }] };
  }
  if (url.pathname === '/live') {
    const data = await getAnnouncementData({ resource: 'announcements', from: date });
    return { kind: 'Live Announcements', title: 'Latest announcements', url: url.href,
      links: (data.messages || []).map(message => ({ title: String(message.message).replace(/[#*_~]/g, '').split('\n').find(Boolean)?.slice(0, 150) || 'Announcement', detail: new Date(message.sentAt).toLocaleDateString('en-CA', { timeZone: config.timezone }), url: message.url })) };
  }
  if (url.searchParams.get('kind') === 'lunch') {
    const data = await getAnnouncementData({ resource: 'lunch', from: date });
    const menu = data.menus?.find(item => item.date === date);
    if (!menu) unavailable('No menu is available for this date.');
    return { kind: 'Lunch menu', title: 'Senior School Lunch', subtitle: dateLabel(date), url: url.href,
      fields: (menu.items || []).map(item => ({ label: item.category, value: item.dish })),
      blocks: menu.text ? [{ text: menu.text }] : [] };
  }
  if (url.searchParams.get('view') === 'day') {
    const data = await getAnnouncementData({ resource: 'schedule', from: date });
    const day = data.days?.find(item => item.date === date);
    return { kind: 'School day', title: day?.rotation?.title || 'School schedule', subtitle: dateLabel(date), url: url.href,
      fields: field('Block order', day?.rotation?.letters?.join(' · ')),
      table: day?.periods?.length ? { columns: ['Period', 'Time'], rows: day.periods.map(period => [period.letter ? `${period.letter} · ${period.label}` : period.label, `${period.start}–${period.end}`]) } : undefined,
      note: day?.periods?.length ? undefined : 'No confirmed period times are available for this date.' };
  }
  const data = await getAnnouncementData({ resource: 'events', from: date });
  const uid = url.searchParams.get('uid'), eventId = url.searchParams.get('event'), title = url.searchParams.get('title');
  const event = (data.events || []).find(item => {
    if (eventId) return item.id === eventId;
    const originalTitle = new URL(item.url).searchParams.get('title') || item.title;
    if (uid) {
      if (item.id.startsWith(`${uid}@`)) return true;
      const identity = item.kind === 'imported' ? `${item.date}:${originalTitle}` : item.id;
      return createHash('sha256').update(identity).digest('hex') === uid;
    }
    return title && (title === item.title || title === originalTitle);
  });
  if (event) return { kind: 'School event', title: event.title, subtitle: dateLabel(event.date), url: url.href,
    fields: event.endDate && event.endDate !== event.date ? field('Through', dateLabel(event.endDate)) : [],
    blocks: event.details ? [{ text: clip(event.details) }] : [], note: event.details ? undefined : 'No additional details have been published for this event.' };
  if (uid || eventId || title) unavailable('This event is unavailable or no longer public.');
  return { kind: 'School calendar', title: dateLabel(date), url: url.href,
    links: (data.events || []).map(item => ({ title: item.title, detail: dateLabel(item.date), url: item.url })),
    note: data.events?.length ? undefined : 'No events have been published for this date.' };
}

export async function sourcePreview({ url: raw, file = '', label = '' } = {}) {
  if (raw && (typeof raw !== 'string' || raw.length > 4096 || !safeSourceUrl(raw))) unavailable('This source link is not supported.', 400);
  if (file.length > 200 || label.length > 300) unavailable('This source reference is not supported.', 400);
  const url = raw ? new URL(safeSourceUrl(raw)) : null;
  if (url?.hostname === 'docs.google.com' && url.pathname.startsWith(`/spreadsheets/d/1lz-ZpFgNaocKsw3gKtPDQiqH2_ygjsarXYIGQHFeSxc/`)) return clubPreview(url);
  if (url && config.announcements.url && url.origin === new URL(config.announcements.url).origin && ['/live', '/live/calendar'].includes(url.pathname)) return schoolPreview(url);
  const passages = getSourcePassages({ url: url?.href, file, label });
  if (passages.length) return { kind: 'Source', title: file || passages[0].source.label, url: url?.href,
    blocks: passages.slice(0, 30).map(passage => ({ title: passage.title, text: clip(passage.text) })),
    note: 'Saved school knowledge source.' };
  if (!url) unavailable('This source is no longer available.');
  try {
    const result = await fetchText(url.href);
    if (/text\/html/i.test(result.contentType)) {
      const article = htmlToText(result.text);
      return { kind: 'Web page', title: article.title || url.hostname, url: url.href, blocks: [{ text: clip(article.text) }], note: 'Readable page content; the original site may contain additional media or interactive content.' };
    }
    if (/csv/i.test(result.contentType)) {
      const rows = parseCsv(result.text).slice(0, 100), columns = Object.keys(rows[0] || {}).slice(0, 12);
      return { kind: 'Table', title: url.hostname, url: url.href, table: { columns, rows: rows.map(row => columns.map(column => String(row[column]).slice(0, 2000))) } };
    }
    if (/json/i.test(result.contentType)) return { kind: 'Data source', title: url.hostname, url: url.href, blocks: [{ text: `\`\`\`json\n${clip(JSON.stringify(JSON.parse(result.text), null, 2))}\n\`\`\`` }] };
    if (/^text\//i.test(result.contentType)) return { kind: 'Document', title: url.hostname, url: url.href, blocks: [{ text: clip(result.text) }] };
  } catch { /* The reader retains a normal external link when a site cannot be read. */ }
  return { kind: 'Source', title: url.hostname, url: url.href, note: 'A readable preview is unavailable. Open the full site to view this source.' };
}
