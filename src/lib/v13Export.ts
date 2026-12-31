import type { WatchlistEntry } from '../types/movie';
import { formatYear, tmdbImageUrl } from './format';

function loadImageWithCors(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(null), 4500);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = src;
  });
}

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

export async function exportTopTenPosterPng(
  items: WatchlistEntry[],
  options: { title?: string; subtitle?: string; accentHex?: string } = {}
): Promise<{ ok: boolean; count: number }> {
  const top = items.slice(0, 10);
  if (top.length === 0) return { ok: false, count: 0 };

  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, count: 0 };

  const accent =
    options.accentHex && /^#[0-9A-Fa-f]{6}$/.test(options.accentHex)
      ? options.accentHex
      : '#A3E635';

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#09090B');
  grad.addColorStop(0.5, '#111216');
  grad.addColorStop(1, '#09090B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top glow
  const glow = ctx.createRadialGradient(W / 2, 160, 40, W / 2, 160, 560);
  glow.addColorStop(0, `${accent}26`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Border frame
  ctx.strokeStyle = `${accent}55`;
  ctx.lineWidth = 3;
  roundedRect(ctx, 36, 36, W - 72, H - 72, 26);
  ctx.stroke();

  // Header
  ctx.fillStyle = accent;
  ctx.font = '700 18px ui-monospace, monospace';
  ctx.fillText('FM CINEMA · CURATED TOP 10', 76, 102);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 50px system-ui, sans-serif';
  const heading = (options.title || 'My Top 10 List').slice(0, 32);
  ctx.fillText(heading, 76, 158);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 20px system-ui, sans-serif';
  const subtitle =
    options.subtitle ||
    `${top.length} ranked ${top.length === 1 ? 'selection' : 'selections'} · Exported ${new Date().toLocaleDateString()}`;
  ctx.fillText(subtitle, 76, 194);

  // Divider
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 222);
  ctx.lineTo(W - 76, 222);
  ctx.stroke();

  const images = await Promise.all(
    top.map((item) => {
      const url = tmdbImageUrl(item.poster_path, 'w185');
      return url ? loadImageWithCors(url) : Promise.resolve(null);
    })
  );

  // Draw 2 columns x 5 rows for Top 10 (ranks #1-#5 left, #6-#10 right) or clean single/two-column rows
  const colWidth = (W - 76 * 2 - 28) / 2;
  const startY = 254;
  const rowH = 210;

  for (let i = 0; i < top.length; i += 1) {
    const item = top[i];
    const col = i < 5 ? 0 : 1;
    const row = i % 5;
    const x = 76 + col * (colWidth + 28);
    const y = startY + row * rowH;

    // Row card
    ctx.fillStyle = i === 0 ? `${accent}18` : 'rgba(24, 24, 27, 0.85)';
    roundedRect(ctx, x, y, colWidth, rowH - 18, 18);
    ctx.fill();
    ctx.strokeStyle = i === 0 ? `${accent}90` : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = i === 0 ? 2 : 1;
    ctx.stroke();

    // Rank badge
    ctx.fillStyle = i < 3 ? accent : '#27272A';
    roundedRect(ctx, x + 16, y + 16, 46, 36, 10);
    ctx.fill();
    ctx.fillStyle = i < 3 ? '#09090B' : '#E4E4E7';
    ctx.font = '800 18px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`#${i + 1}`, x + 39, y + 40);
    ctx.textAlign = 'left';

    // Poster thumb
    const px = x + 76;
    const py = y + 16;
    const pw = 104;
    const ph = 156;
    ctx.save();
    roundedRect(ctx, px, py, pw, ph, 10);
    ctx.clip();
    const img = images[i];
    if (img) {
      const scale = Math.max(pw / img.width, ph / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#27272A';
      ctx.fillRect(px, py, pw, ph);
    }
    ctx.restore();

    // Text details
    const tx = px + pw + 18;
    const maxW = colWidth - (tx - x) - 16;
    ctx.fillStyle = '#F4F4F5';
    ctx.font = '700 22px system-ui, sans-serif';
    const words = item.title.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxW) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= 1) break;
      }
    }
    if (current) lines.push(current);
    lines.slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln.length > 24 ? `${ln.slice(0, 23)}…` : ln, tx, py + 32 + li * 28);
    });

    const yr = formatYear(item.release_date) || '—';
    const media = item.media_type === 'tv' ? 'TV' : 'FILM';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 15px ui-monospace, monospace';
    ctx.fillText(`${media} · ${yr}${item.runtime ? ` · ${item.runtime}m` : ''}`, tx, py + 98);

    const scoreLabel =
      item.personalRating !== null && item.personalRating !== undefined
        ? `MY SCORE ${item.personalRating}/10`
        : item.vote_average > 0
        ? `TMDB ${item.vote_average.toFixed(1)}`
        : 'SAVED';
    ctx.fillStyle = accent;
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText(`★ ${scoreLabel}`, tx, py + 128);

    if ((item.genreNames?.length ?? 0) > 0) {
      ctx.fillStyle = '#71717A';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText(item.genreNames!.slice(0, 2).join(' · '), tx, py + 154);
    }
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#71717A';
  ctx.font = '600 16px ui-monospace, monospace';
  ctx.fillText('FM CINEMA · TOP 10 OFFICIAL SELECTION POSTER', W / 2, H - 72);

  const safeSlug = (options.title || 'top-10').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'top-10';
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `fm-cinema-${safeSlug}-top10.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  return { ok: true, count: top.length };
}
