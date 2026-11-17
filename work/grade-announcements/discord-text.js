// Convert Discord transport syntax to readable text without fetching Discord assets.
export function cleanDiscordText(value, timeZone = 'America/Vancouver') {
  return String(value || '')
    .replace(/<a?:[\w~]+:\d+>/g, '')
    .replace(/<@!?\d+>|<@&\d+>|<#\d+>/g, '')
    .replace(/@(everyone|here)\b/g, '')
    .replace(/<t:(\d+)(?::[tTdDfFR])?>/g, (token, seconds) => {
      const date = new Date(Number(seconds)*1000);
      return Number.isFinite(date.getTime()) ? date.toLocaleString('en-CA', {timeZone,dateStyle:'medium',timeStyle:'short'}) : '';
    })
    .replace(/<(https?:\/\/[^\s>]+)>/g, '$1')
    .replace(/\|\|([\s\S]*?)\|\|/g, '$1')
    .replace(/[ \t]+\n/g,'\n').trim();
}
