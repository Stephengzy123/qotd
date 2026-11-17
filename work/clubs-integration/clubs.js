// A manually refreshed catalogue snapshot. Importing or searching never contacts Google.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

const snapshot = JSON.parse(fs.readFileSync(path.join(config.root, 'src/knowledge/sources/clubs-catalogue-2026-27.json'), 'utf8'));
const fields = ['Club Name', 'Club Leader', 'Sponsor', 'Contact', 'Time', 'Location', 'Grades', 'Description', 'Extra Info'];
if (!fields.every((field, i) => snapshot.values[0][i] === field)) throw new Error('The clubs catalogue snapshot has unexpected columns.');

const entries = [];
let category = '';
for (let i = 1; i < snapshot.values.length; i++) {
  const values = snapshot.values[i].map(value => String(value ?? ''));
  if (!values.some(value => value.trim())) continue;
  if (values[0] && !values.slice(1).some(value => value.trim())) { category = values[0]; continue; }
  const row = i + 1;
  const url = new URL(snapshot.sourceUrl);
  url.searchParams.set('range', `A${row}:I${row}`);
  entries.push({
    id: `club-row-${row}`, row, name: values[0] || '', category,
    leaders: values[1] || '', sponsor: values[2] || '', contact: values[3] || '',
    meetingTime: values[4] || '', location: values[5] || '', grades: values[6] || '',
    description: values[7] || '', extraInfo: values[8] || '', sourceUrl: url.href,
  });
}
for (const entry of entries) entry.sameNameEntries = entries.filter(other => other.name.toLowerCase() === entry.name.toLowerCase()).length;

export const catalogueInfo = Object.freeze({
  title: snapshot.title, snapshotDate: snapshot.importedOn, sourceUrl: snapshot.sourceUrl,
  sheet: snapshot.sheet, range: snapshot.range, totalEntries: entries.length,
  categories: [...new Set(entries.map(entry => entry.category))],
  note: 'Static, incomplete catalogue snapshot. Listed rooms may be requests, preferences, historical rooms or TBD; sponsors and permissions may be tentative. Preserve these qualifications and check newer Live Announcements or the club sponsor for changes. Blank fields mean not provided, not no restriction. Same-name entries are separate rows, not confirmed duplicates.',
});

const words = text => String(text).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(word => word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word);
const stop = new Set(['a', 'an', 'the', 'club', 'what', 'which', 'are', 'is', 'about', 'for', 'and', 'of', 'show', 'list', 'me']);

export function searchClubCatalogue({ query = '', day = '', grade, category = '' } = {}) {
  const tokens = [...new Set(words(query).filter(word => !stop.has(word)))];
  const matches = entries.filter(entry => (!day || entry.meetingTime.toLowerCase().includes(day.toLowerCase())) &&
    (!grade || entry.grades.split(/\D+/).includes(String(grade))) &&
    (!category || entry.category.toLowerCase().includes(category.toLowerCase())));
  const scored = matches.map(entry => {
    const name = new Set(words(entry.name));
    const text = new Set(words(Object.values(entry).join(' ')));
    return { entry, score: tokens.reduce((sum, token) => sum + (name.has(token) ? 12 : text.has(token) ? 1 : 0), 0) };
  }).filter(item => !tokens.length || item.score > 0).sort((a, b) => b.score - a.score || a.entry.row - b.entry.row);
  return scored.map(item => structuredClone(item.entry));
}

export function clubCatalogueDocs() {
  return entries.map(entry => ({
    id: `catalogue:${entry.id}`, title: `${entry.name} — clubs catalogue 2026-27`,
    text: [
      `Club: ${entry.name}`, `Category: ${entry.category}`, `Public club leaders: ${entry.leaders || 'not listed'}`,
      `Sponsor as listed: ${entry.sponsor || 'not listed'}`, `Published club contact: ${entry.contact || 'not listed'}`,
      `Listed meeting time: ${entry.meetingTime || 'not listed'}`, `Listed/requested location (not a confirmation): ${entry.location || 'not listed'}`,
      `Grades as listed: ${entry.grades || 'not listed'}`, `Description: ${entry.description || 'not listed'}`, `Extra info: ${entry.extraInfo || 'not listed'}`,
      `Snapshot: ${snapshot.importedOn}. ${catalogueInfo.note}`,
      entry.sameNameEntries > 1 ? `There are ${entry.sameNameEntries} separate catalogue rows with this club name. Do not merge them.` : '',
    ].filter(Boolean).join('\n'),
    source: { type: 'catalogue', label: `Clubs catalogue: ${entry.name} (row ${entry.row})`, url: entry.sourceUrl },
  }));
}
