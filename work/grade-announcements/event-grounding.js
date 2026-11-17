// Decide which independent read-only sources an event overview needs before generation.
export function eventGroundingPlan(text, grades, today) {
  const gradeQuestion = /\bgrade\b.*announc|announc.*\bgrade\b/i.test(text);
  const events = /\b(events?|activities|deadlines?)\b.*\b(upcoming|coming|this week|next week|soon)\b|\b(upcoming|coming up)\b.*\b(events?|activities|dates?|deadlines?)\b|what(?:'s| is).*happening/i.test(text);
  const calls = [];
  const explicit = text.match(/\bgrade\s*(8|9|10|11|12)\b/i);
  const grade = explicit ? Number(explicit[1]) : grades.length === 1 ? grades[0] : undefined;
  if ((gradeQuestion || events) && grade !== undefined) calls.push({name:'get_grade_announcements',input:{grade}});
  if (events) {
    const start = new Date(today+'T12:00:00Z');
    let from = today, to;
    const shift = n => new Date(start.getTime()+n*86400000).toISOString().slice(0,10);
    const weekday = (start.getUTCDay()+6)%7;
    if (/next week/i.test(text)) {from=shift(7-weekday);to=shift(13-weekday);}
    else if (/this week/i.test(text)) to=shift(6-weekday);
    else to=shift(14);
    for (const resource of ['events','announcements']) calls.push({name:'get_announcement_bot_data',input:{resource,start_date:from,end_date:to}});
  }
  return calls;
}
