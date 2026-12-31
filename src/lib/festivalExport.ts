import type { FilmFestival } from '../hooks/useFestival';

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      if (line) lines.push(line);
      line = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function exportFestivalLineupPng(params: {
  festival: FilmFestival;
  accentHex: string;
}) {
  const { festival, accentHex } = params;
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#09090B');
  grad.addColorStop(0.55, '#111216');
  grad.addColorStop(1, '#09090B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative spotlight glow
  const radial = ctx.createRadialGradient(W / 2, 220, 40, W / 2, 220, 560);
  radial.addColorStop(0, `${accentHex}28`);
  radial.addColorStop(1, 'transparent');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  // Outer festival frame
  ctx.strokeStyle = `${accentHex}55`;
  ctx.lineWidth = 3;
  roundedRect(ctx, 42, 42, W - 84, H - 84, 28);
  ctx.stroke();

  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 1.5;
  roundedRect(ctx, 56, 56, W - 112, H - 112, 20);
  ctx.stroke();

  // Header eyebrow
  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '700 20px ui-monospace, monospace';
  ctx.fillText(`★  OFFICIAL SELECTION · ${festival.edition.toUpperCase()}  ★`, W / 2, 134);

  // Festival Name
  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 58px system-ui, sans-serif';
  const titleLines = wrapLines(ctx, festival.name.toUpperCase(), W - 180, 2);
  let cursorY = 208;
  for (const line of titleLines) {
    ctx.fillText(line, W / 2, cursorY);
    cursorY += 66;
  }

  // Venue & Dates
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText(
    `${festival.venue}  ·  ${festival.startDate}  ·  ${festival.days} ${festival.days === 1 ? 'DAY' : 'DAYS'}`,
    W / 2,
    cursorY + 12
  );
  cursorY += 52;

  if (festival.theme) {
    ctx.fillStyle = '#71717A';
    ctx.font = 'italic 20px system-ui, sans-serif';
    ctx.fillText(`“${festival.theme.slice(0, 86)}”`, W / 2, cursorY);
    cursorY += 46;
  }

  // Divider
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, cursorY);
  ctx.lineTo(W - 120, cursorY);
  ctx.stroke();
  cursorY += 48;

  // Group slots by day
  const byDay = new Map<number, typeof festival.slots>();
  for (const s of festival.slots) {
    const arr = byDay.get(s.day) ?? [];
    arr.push(s);
    byDay.set(s.day, arr);
  }
  const dayNumbers = [...byDay.keys()].sort((a, b) => a - b);

  if (dayNumbers.length === 0) {
    ctx.fillStyle = '#71717A';
    ctx.font = '500 26px system-ui, sans-serif';
    ctx.fillText('Official Lineup Coming Soon', W / 2, cursorY + 140);
  } else {
    for (const day of dayNumbers) {
      if (cursorY > H - 180) break;
      const slots = (byDay.get(day) ?? []).sort((a, b) => a.time.localeCompare(b.time));

      // Day heading pill
      ctx.textAlign = 'center';
      ctx.fillStyle = `${accentHex}1F`;
      roundedRect(ctx, W / 2 - 90, cursorY - 26, 180, 38, 19);
      ctx.fill();
      ctx.fillStyle = accentHex;
      ctx.font = '700 18px ui-monospace, monospace';
      ctx.fillText(`DAY ${day}`, W / 2, cursorY - 1);
      cursorY += 40;

      for (const s of slots) {
        if (cursorY > H - 150) break;
        const year = s.release_date ? s.release_date.slice(0, 4) : '';
        ctx.textAlign = 'left';
        ctx.fillStyle = accentHex;
        ctx.font = '700 20px ui-monospace, monospace';
        ctx.fillText(s.time, 108, cursorY);

        ctx.fillStyle = '#F4F4F5';
        ctx.font = '700 26px system-ui, sans-serif';
        const displayTitle = s.title.length > 34 ? `${s.title.slice(0, 33)}…` : s.title;
        ctx.fillText(displayTitle, 206, cursorY);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#71717A';
        ctx.font = '500 18px ui-monospace, monospace';
        ctx.fillText(`${s.section.toUpperCase()} · ${year || `${s.runtime}m`}`, W - 108, cursorY);

        cursorY += 42;
      }
      cursorY += 26;
    }
  }

  // Footer
  const totalMins = festival.slots.reduce((sum, s) => sum + s.runtime, 0);
  const totalHours = (totalMins / 60).toFixed(1);
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, H - 122);
  ctx.lineTo(W - 120, H - 122);
  ctx.stroke();

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 18px ui-monospace, monospace';
  ctx.fillText(
    `${festival.slots.length} SCREENINGS  ·  ${totalHours} HRS TOTAL  ·  CURATED IN FM CINEMA`,
    W / 2,
    H - 84
  );

  const safeName = festival.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'festival';
  downloadCanvas(canvas, `fm-cinema-${safeName}-lineup.png`);
}

export function exportWatchGoalBadgePng(params: {
  year: number;
  metrics: Array<{ label: string; current: number; target: number; suffix?: string }>;
  overallPct: number;
  accentHex: string;
}) {
  const { year, metrics, overallPct, accentHex } = params;
  const W = 1080;
  const H = 680;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#09090B');
  grad.addColorStop(1, '#14151A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const radial = ctx.createRadialGradient(240, 340, 30, 240, 340, 360);
  radial.addColorStop(0, `${accentHex}30`);
  radial.addColorStop(1, 'transparent');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = `${accentHex}60`;
  ctx.lineWidth = 3;
  roundedRect(ctx, 28, 28, W - 56, H - 56, 28);
  ctx.stroke();

  // Left: Grand Milestone Ring
  const cx = 248;
  const cy = 340;
  const r = 132;
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const clamped = Math.min(100, Math.max(0, overallPct));
  ctx.strokeStyle = accentHex;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * clamped) / 100);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 66px ui-monospace, monospace';
  ctx.fillText(`${Math.round(clamped)}%`, cx, cy + 16);
  ctx.fillStyle = accentHex;
  ctx.font = '700 18px ui-monospace, monospace';
  ctx.fillText(`${year} GOAL`, cx, cy + 56);

  // Right: Title & Breakdown bars
  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.font = '700 18px ui-monospace, monospace';
  ctx.fillText('FM CINEMA · MILESTONE BADGE', 460, 128);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 46px system-ui, sans-serif';
  ctx.fillText(`${year} Watch Goals`, 460, 184);

  const tier =
    clamped >= 100
      ? 'Grand Laureate · All Targets Complete!'
      : clamped >= 75
        ? 'Final Reel · Almost There'
        : clamped >= 40
          ? 'Feature Presentation · Strong Pace'
          : 'Opening Act · Keep Rolling';
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 21px system-ui, sans-serif';
  ctx.fillText(tier, 460, 224);

  let my = 290;
  for (const m of metrics.slice(0, 4)) {
    const ratio = Math.min(1, m.target > 0 ? m.current / m.target : 0);
    ctx.fillStyle = '#E4E4E7';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(m.label, 460, my);

    ctx.textAlign = 'right';
    ctx.fillStyle = ratio >= 1 ? accentHex : '#A1A1AA';
    ctx.font = '700 20px ui-monospace, monospace';
    ctx.fillText(`${m.current}${m.suffix ?? ''} / ${m.target}${m.suffix ?? ''}`, W - 76, my);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#27272A';
    roundedRect(ctx, 460, my + 14, W - 536, 16, 8);
    ctx.fill();

    if (ratio > 0) {
      ctx.fillStyle = accentHex;
      roundedRect(ctx, 460, my + 14, Math.max(16, (W - 536) * ratio), 16, 8);
      ctx.fill();
    }
    my += 78;
  }

  downloadCanvas(canvas, `fm-cinema-${year}-watch-goal-badge.png`);
}
