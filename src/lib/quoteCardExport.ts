import type { MediaType } from '../types/movie';
import { formatYear, tmdbImageUrl } from './format';

export type QuoteCardTheme = 'dark' | 'light' | 'accent';
export type QuoteCardFormat = 'square' | 'story';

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

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.length === maxLines && words.length > 0) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\.?$/, '…');
  }
  return lines;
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

export async function exportQuoteCardPng(options: {
  title: string;
  media_type: MediaType;
  release_date: string;
  poster_path: string | null;
  rating: number | null;
  quoteOrNote: string;
  isSpoiler?: boolean;
  theme: QuoteCardTheme;
  format: QuoteCardFormat;
  accentHex?: string;
}): Promise<boolean> {
  const accent =
    options.accentHex && /^#[0-9A-Fa-f]{6}$/.test(options.accentHex) ? options.accentHex : '#A3E635';
  const isStory = options.format === 'story';
  const width = 1080;
  const height = isStory ? 1920 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Background palette
  const bg = options.theme === 'light' ? '#F6F6F3' : '#0A0A0B';
  const ink = options.theme === 'light' ? '#121215' : '#F4F4F5';
  const muted = options.theme === 'light' ? '#52525B' : '#A1A1AA';
  const cardBg = options.theme === 'light' ? '#FFFFFF' : '#141418';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (options.theme === 'accent') {
    const grad = ctx.createRadialGradient(width * 0.25, height * 0.2, 40, width * 0.5, height * 0.5, width * 0.9);
    grad.addColorStop(0, `${accent}44`);
    grad.addColorStop(1, '#0A0A0B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 12);

  const poster = options.poster_path
    ? await loadImageCors(tmdbImageUrl(options.poster_path, 'w342'))
    : null;

  const pad = 80;
  const cardY = isStory ? 240 : 110;
  const cardH = isStory ? 1420 : 840;

  ctx.save();
  roundRect(ctx, pad, cardY, width - pad * 2, cardH, 36);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = options.theme === 'light' ? '#DDDCD4' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Header brand tag
  ctx.fillStyle = options.theme === 'light' ? '#4D7C0F' : accent;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('FM CINEMA · REVIEW CARD', pad + 56, cardY + 78);

  if (options.isSpoiler) {
    ctx.fillStyle = '#F59E0B';
    ctx.textAlign = 'right';
    ctx.fillText('⚠ SPOILERS', width - pad - 56, cardY + 78);
    ctx.textAlign = 'left';
  }

  // Poster + Title metadata row
  const pw = isStory ? 260 : 185;
  const ph = Math.round(pw * 1.5);
  const px = pad + 56;
  const py = cardY + 124;

  ctx.save();
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.clip();
  if (poster) {
    const scale = Math.max(pw / poster.width, ph / poster.height);
    ctx.drawImage(poster, px + (pw - poster.width * scale) / 2, py + (ph - poster.height * scale) / 2, poster.width * scale, poster.height * scale);
  } else {
    ctx.fillStyle = '#27272A';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#F4F4F5';
    ctx.font = '700 22px "Outfit", system-ui, sans-serif';
    ctx.fillText(options.title.slice(0, 14), px + 18, py + ph / 2);
  }
  ctx.restore();

  const metaX = px + pw + 44;
  const metaMaxW = width - pad - 56 - metaX;
  ctx.fillStyle = ink;
  ctx.font = `700 ${isStory ? 48 : 42}px "Outfit", system-ui, sans-serif`;
  const titleLines = wrapText(ctx, options.title, metaMaxW, 3);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, metaX, py + 62 + i * (isStory ? 56 : 50));
  });

  const subY = py + 76 + titleLines.length * (isStory ? 56 : 50);
  ctx.fillStyle = muted;
  ctx.font = '500 22px "JetBrains Mono", monospace';
  const year = formatYear(options.release_date);
  ctx.fillText(`${options.media_type === 'tv' ? 'TV Series' : 'Film'}${year ? ` · ${year}` : ''}`, metaX, subY);

  if (options.rating !== null) {
    ctx.fillStyle = options.theme === 'light' ? '#4D7C0F' : accent;
    ctx.font = '700 38px "JetBrains Mono", monospace';
    ctx.fillText(`★ ${options.rating} / 10`, metaX, subY + 62);
  }

  // Quote / Review block
  const quoteY = py + ph + (isStory ? 110 : 76);
  ctx.fillStyle = options.theme === 'light' ? '#4D7C0F' : accent;
  ctx.font = '700 96px Georgia, serif';
  ctx.fillText('“', pad + 48, quoteY + 34);

  ctx.fillStyle = ink;
  ctx.font = `500 ${isStory ? 40 : 32}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const qLines = wrapText(
    ctx,
    options.quoteOrNote.trim() || 'An unforgettable cinema experience.',
    width - pad * 2 - 120,
    isStory ? 10 : 6
  );
  qLines.forEach((line, idx) => {
    ctx.fillText(line, pad + 64, quoteY + 90 + idx * (isStory ? 58 : 48));
  });

  // Footer
  ctx.fillStyle = muted;
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }), pad + 56, cardY + cardH - 52);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `fm-cinema-${options.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}-card.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
