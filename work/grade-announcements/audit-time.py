from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/ai/tools.js';t=p.read_text();a=t.index('export function localMidnight');b=t.index('\nconst isDate',a);t=t[:a]+'''export function localMidnight(dateStr) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(dateStr) || !Number.isFinite(Date.parse(dateStr)) || new Date(dateStr).toISOString().slice(0,10) !== dateStr) throw new Error('Use a real date in YYYY-MM-DD format.');
  const target = Date.parse(dateStr+'T00:00:00Z');
  const format = new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  let instant = target;
  for (let attempt=0;attempt<4;attempt++) {
    const parts = Object.fromEntries(format.formatToParts(new Date(instant)).map(part=>[part.type,part.value]));
    const shown = Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day),Number(parts.hour),Number(parts.minute),Number(parts.second));
    const adjustment = target-shown;
    if (!adjustment) return new Date(instant);
    instant += adjustment;
  }
  throw new Error('Could not determine local midnight.');
}

const addDateDays = (date, days) => new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
export const localDayEnd = date => new Date(localMidnight(addDateDays(date,1)).getTime()-1);
''' +t[b:];t=t.replace('new Date(dayStart.getTime() + 86_400_000 - 1)', 'localDayEnd(date)').replace('new Date(start.getTime() + 86_400_000 - 1)', 'localDayEnd(d)');t=t.replace("isDate(input.end_date) ? new Date(localMidnight(input.end_date).getTime() + 86_400_000 - 1) : new Date(from.getTime() + 15 * 86_400_000 - 1)","isDate(input.end_date) ? localDayEnd(input.end_date) : localDayEnd(addDateDays(start,14))");p.write_text(t)
(root/'test/calendar-boundaries.test.js').write_text('''import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'mysgs-date-boundaries-'));
process.env.SCHOOL_TIMEZONE='America/Vancouver';
const {localMidnight,localDayEnd}=await import('../src/ai/tools.js');
test('Pacific midnight and inclusive day ends follow both daylight-saving transitions',()=>{
 for(const [date,start,end,hours] of [
 ['2026-03-08','2026-03-08T08:00:00.000Z','2026-03-09T06:59:59.999Z',23],
 ['2026-11-01','2026-11-01T07:00:00.000Z','2026-11-02T07:59:59.999Z',25],
 ['2026-11-16','2026-11-16T08:00:00.000Z','2026-11-17T07:59:59.999Z',24],
 ]) {
  assert.equal(localMidnight(date).toISOString(),start);assert.equal(localDayEnd(date).toISOString(),end);
  assert.equal((localDayEnd(date)-localMidnight(date)+1)/3600000,hours);
 }
 assert.throws(()=>localMidnight('2026-02-30'),/real date/);
});
''')
