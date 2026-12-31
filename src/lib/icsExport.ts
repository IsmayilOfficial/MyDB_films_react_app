import type { PlannedWatchItem } from '../hooks/useWatchPlanner';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function formatIcsLocalDateTime(date: Date): string {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  );
}

export function buildIcsContent(events: PlannedWatchItem[], calendarName = 'FM Cinema Watch Plan'): string {
  const stamp = formatIcsLocalDateTime(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FM Cinema//Watch Planner//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const ev of events) {
    const [y, m, d] = ev.date.split('-').map(Number);
    const start = new Date(y, (m || 1) - 1, d || 1, ev.startHour, 0, 0);
    const end = new Date(start.getTime() + (ev.runtime || 115) * 60_000);
    const kind = ev.media_type === 'tv' ? 'TV Series' : 'Movie';

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@fm-cinema.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${formatIcsLocalDateTime(start)}`);
    lines.push(`DTEND:${formatIcsLocalDateTime(end)}`);
    lines.push(`SUMMARY:${escapeIcsText(`Watch: ${ev.title}`)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(`Scheduled ${kind} (${ev.runtime} min) from FM Cinema Watch Planner.`)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcs(events: PlannedWatchItem[], filename = 'fm-cinema-watch-plan.ics', calName?: string): boolean {
  if (events.length === 0) return false;
  const content = buildIcsContent(events, calName);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
