import type { WatchlistEntry } from '../types/movie';
import { tmdbImageUrl } from './format';

const TILE_FALLBACKS = ['#1E293B', '#27272A', '#1F2937', '#312E81', '#14532D', '#3F1D2E'];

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

function drawRoundedRect(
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

export async function exportWatchlistCollagePng(
  items: WatchlistEntry[],
  options: { title?: string; accentHex?: string; maxCount?: number } = {}
): Promise<{ ok: boolean; count: number }> {
  const selection = items.slice(0, options.maxCount ?? 12);
  if (selection.length === 0) return { ok: false, count: 0 };

  const cols = selection.length <= 4 ? 2 : selection.length <= 6 ? 3 : 4;
  const rows = Math.ceil(selection.length / cols);

  const posterW = 240;
  const posterH = 360;
  const gap = 20;
  const padX = 48;
  const headerH = 128;
  const footerH = 64;

  const width = padX * 2 + cols * posterW + (cols - 1) * gap;
  const height = headerH + rows * posterH + (rows - 1) * gap + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, count: 0 };

  const accent = options.accentHex && /^#[0-9A-Fa-f]{6}$/.test(options.accentHex)
    ? options.accentHex
    : '#A3E635';

  // Background
  ctx.fillStyle = '#0A0A0B';
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent strip
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 6);

  // Title header
  const watchedCount = items.filter((i) => i.watched).length;
  ctx.fillStyle = accent;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('FM CINEMA · WATCHLIST COLLAGE', padX, 48);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '700 38px "Outfit", system-ui, sans-serif';
  ctx.fillText((options.title || 'My Watchlist').slice(0, 36), padX, 92);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${items.length} saved · ${watchedCount} watched`, width - padX, 90);
  ctx.textAlign = 'left';

  // Load posters in parallel
  const loadedImages = await Promise.all(
    selection.map((item) => {
      const url = tmdbImageUrl(item.poster_path, 'w342');
      return url ? loadImageWithCors(url) : Promise.resolve(null);
    })
  );

  // Draw poster tiles
  for (let i = 0; i < selection.length; i++) {
    const item = selection[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (posterW + gap);
    const y = headerH + row * (posterH + gap);

    ctx.save();
    drawRoundedRect(ctx, x, y, posterW, posterH, 14);
    ctx.clip();

    const img = loadedImages[i];
    if (img) {
      // Cover-fit image
      const scale = Math.max(posterW / img.width, posterH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, x + (posterW - dw) / 2, y + (posterH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = TILE_FALLBACKS[i % TILE_FALLBACKS.length];
      ctx.fillRect(x, y, posterW, posterH);
      ctx.fillStyle = '#F4F4F5';
      ctx.font = '700 20px "Outfit", system-ui, sans-serif';
      const words = item.title.split(' ').slice(0, 4);
      words.forEach((word, wi) => {
        ctx.fillText(word, x + 20, y + 140 + wi * 28);
      });
    }

    // Bottom title scrim
    const scrim = ctx.createLinearGradient(0, y + posterH - 90, 0, y + posterH);
    scrim.addColorStop(0, 'rgba(10,10,11,0)');
    scrim.addColorStop(1, 'rgba(10,10,11,0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(x, y + posterH - 90, posterW, 90);

    ctx.fillStyle = '#F4F4F5';
    ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    const label = item.title.length > 22 ? `${item.title.slice(0, 21)}…` : item.title;
    ctx.fillText(label, x + 14, y + posterH - 22);

    if (item.watched) {
      ctx.fillStyle = '#10B981';
      drawRoundedRect(ctx, x + 12, y + 12, 72, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#052E16';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText('WATCHED', x + 21, y + 28);
    }

    if (item.personalRating !== null && item.personalRating !== undefined) {
      ctx.fillStyle = 'rgba(10,10,11,0.85)';
      drawRoundedRect(ctx, x + posterW - 58, y + 12, 46, 24, 6);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`★${item.personalRating}`, x + posterW - 50, y + 28);
    }

    ctx.restore();

    // Subtle border
    drawRoundedRect(ctx, x, y, posterW, posterH, 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Footer
  ctx.fillStyle = '#71717A';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(
    `Generated ${new Date().toLocaleDateString()} · Showing ${selection.length} of ${items.length}`,
    padX,
    height - 26
  );

  // Trigger download via Blob URL
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = 'fm-cinema-watchlist-collage.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return { ok: true, count: selection.length };
}
