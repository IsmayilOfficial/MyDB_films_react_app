import type { MediaType } from '../types/movie';
import { formatYear, tmdbImageUrl } from './format';

function loadImageCors(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function exportTicketPng(options: {
  title: string;
  media_type: MediaType;
  release_date: string;
  poster_path: string | null;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  host: string;
  seat: string;
  note: string;
  accentHex?: string;
}): Promise<boolean> {
  const accent =
    options.accentHex && /^#[0-9A-Fa-f]{6}$/.test(options.accentHex) ? options.accentHex : '#A3E635';

  const w = 1280;
  const h = 520;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, w, h);

  // Outer perforated ticket shell
  const tx = 44;
  const ty = 44;
  const tw = w - 88;
  const th = h - 88;
  const stubX = tx + tw - 290;

  ctx.save();
  roundRect(ctx, tx, ty, tw, th, 26);
  ctx.fillStyle = '#141418';
  ctx.fill();
  ctx.strokeStyle = `${accent}99`;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Accent left stripe
  ctx.save();
  roundRect(ctx, tx, ty, 18, th, 10);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();

  // Poster
  const poster = await loadImageCors(tmdbImageUrl(options.poster_path, 'w342'));
  const px = tx + 44;
  const py = ty + 42;
  const pw = 232;
  const ph = 348;

  ctx.save();
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.clip();
  if (poster) {
    const scale = Math.max(pw / poster.width, ph / poster.height);
    ctx.drawImage(
      poster,
      px + (pw - poster.width * scale) / 2,
      py + (ph - poster.height * scale) / 2,
      poster.width * scale,
      poster.height * scale
    );
  } else {
    ctx.fillStyle = '#27272A';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#E4E4E7';
    ctx.font = '700 22px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(options.title.slice(0, 14), px + pw / 2, py + ph / 2);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // Main info zone
  const ix = px + pw + 42;
  ctx.textAlign = 'left';
  ctx.fillStyle = accent;
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(`ADMIT ONE · MOVIE NIGHT INVITE`, ix, py + 24);

  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 42px "Outfit", system-ui, sans-serif';
  const shortTitle = options.title.length > 26 ? `${options.title.slice(0, 25)}…` : options.title;
  ctx.fillText(shortTitle, ix, py + 82);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  const meta = `${options.media_type === 'tv' ? 'TV Series' : 'Feature Film'}${formatYear(options.release_date) ? ` · ${formatYear(options.release_date)}` : ''}`;
  ctx.fillText(meta, ix, py + 118);

  // Meta grid
  const drawField = (label: string, value: string, x: number, y: number) => {
    ctx.fillStyle = '#71717A';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(label.toUpperCase(), x, y);
    ctx.fillStyle = '#F4F4F5';
    ctx.font = '600 22px "Outfit", system-ui, sans-serif';
    ctx.fillText(value.slice(0, 22), x, y + 28);
  };

  drawField('Date', options.dateLabel || 'Tonight', ix, py + 186);
  drawField('Showtime', options.timeLabel || '8:00 PM', ix + 250, py + 186);
  drawField('Venue', options.venue || 'Living Room Theater', ix, py + 266);
  drawField('Hosted By', options.host || 'FM Cinema Crew', ix + 250, py + 266);

  if (options.note.trim()) {
    ctx.fillStyle = accent;
    ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`Note: ${options.note.trim().slice(0, 62)}`, ix, py + 340);
  }

  // Perforated tear line + semicircular notches
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(stubX, ty + 24);
  ctx.lineTo(stubX, ty + th - 24);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#09090B';
  ctx.beginPath();
  ctx.arc(stubX, ty, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(stubX, ty + th, 20, 0, Math.PI * 2);
  ctx.fill();

  // Stub zone
  ctx.textAlign = 'center';
  const sx = stubX + 145;
  ctx.fillStyle = accent;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('FM CINEMA PASS', sx, ty + 62);

  ctx.fillStyle = '#71717A';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText('SEAT / ROW', sx, ty + 114);
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText((options.seat || 'VIP-01').slice(0, 8), sx, ty + 156);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(options.timeLabel || '8:00 PM', sx, ty + 196);

  // Decorative barcode
  const bx = stubX + 48;
  const by = ty + 248;
  const bw = 194;
  ctx.fillStyle = '#F4F4F5';
  roundRect(ctx, bx - 10, by - 10, bw + 20, 120, 10);
  ctx.fill();
  ctx.fillStyle = '#09090B';
  const seed = options.title.length * 17 + (options.seat?.length ?? 4) * 31;
  let cx = bx;
  let barIdx = 0;
  while (cx < bx + bw - 4) {
    const barW = ((seed + barIdx * 13) % 4) + 2;
    const gap = ((seed + barIdx * 7) % 3) + 2;
    ctx.fillRect(cx, by, barW, 78);
    cx += barW + gap;
    barIdx += 1;
  }
  ctx.fillStyle = '#18181B';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText(`#${String(seed * 913).padStart(7, '0')}`, sx, by + 98);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `fm-cinema-ticket-${options.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
