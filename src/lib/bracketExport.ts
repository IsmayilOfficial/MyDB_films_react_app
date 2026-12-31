import type { MovieSummary } from '../types/movie';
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

export async function exportBracketPng(options: {
  tournamentName: string;
  champion: MovieSummary;
  runnerUp: MovieSummary | null;
  semifinalists: MovieSummary[];
  size: 8 | 16;
  accentHex?: string;
}): Promise<boolean> {
  const accent =
    options.accentHex && /^#[0-9A-Fa-f]{6}$/.test(options.accentHex) ? options.accentHex : '#A3E635';

  const width = 1200;
  const height = 760;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.fillStyle = '#0A0A0B';
  ctx.fillRect(0, 0, width, height);

  // Accent header strip
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 8);

  // Radial glow behind champion
  const glow = ctx.createRadialGradient(width / 2, 340, 20, width / 2, 340, 380);
  glow.addColorStop(0, `${accent}28`);
  glow.addColorStop(1, 'rgba(10,10,11,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(`FM CINEMA · ${options.size}-TITLE KNOCKOUT CUP`, width / 2, 62);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '700 44px "Outfit", system-ui, sans-serif';
  ctx.fillText((options.tournamentName || 'Ultimate Cinema Bracket').slice(0, 38), width / 2, 114);

  // Load champion & runner-up posters
  const [champImg, runnerImg] = await Promise.all([
    options.champion.poster_path ? loadImageCors(tmdbImageUrl(options.champion.poster_path, 'w342')) : Promise.resolve(null),
    options.runnerUp?.poster_path ? loadImageCors(tmdbImageUrl(options.runnerUp.poster_path, 'w342')) : Promise.resolve(null),
  ]);

  // Draw champion card centered
  const cw = 270;
  const ch = 405;
  const cx = width / 2 - cw / 2;
  const cy = 165;

  ctx.save();
  roundRect(ctx, cx, cy, cw, ch, 18);
  ctx.clip();
  if (champImg) {
    const scale = Math.max(cw / champImg.width, ch / champImg.height);
    ctx.drawImage(champImg, cx + (cw - champImg.width * scale) / 2, cy + (ch - champImg.height * scale) / 2, champImg.width * scale, champImg.height * scale);
  } else {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.fillStyle = '#F4F4F5';
    ctx.font = '700 22px "Outfit", system-ui, sans-serif';
    ctx.fillText(options.champion.title.slice(0, 20), width / 2, cy + ch / 2);
  }
  ctx.restore();

  roundRect(ctx, cx, cy, cw, ch, 18);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Champion badge pill
  ctx.fillStyle = accent;
  roundRect(ctx, width / 2 - 86, cy - 18, 172, 34, 999);
  ctx.fill();
  ctx.fillStyle = '#0A0A0B';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('🏆 CHAMPION', width / 2, cy + 4);

  // Champion caption
  ctx.fillStyle = '#F4F4F5';
  ctx.font = '700 32px "Outfit", system-ui, sans-serif';
  ctx.fillText(options.champion.title.slice(0, 34), width / 2, cy + ch + 50);

  const champMeta = [formatYear(options.champion.release_date), options.champion.vote_average ? `${options.champion.vote_average.toFixed(1)} / 10` : ''].filter(Boolean).join(' · ');
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(champMeta, width / 2, cy + ch + 78);

  // Runner-up mini card on right
  if (options.runnerUp) {
    const rx = width - 250;
    const ry = 240;
    const rw = 160;
    const rh = 240;
    ctx.save();
    roundRect(ctx, rx, ry, rw, rh, 12);
    ctx.clip();
    if (runnerImg) {
      const scale = Math.max(rw / runnerImg.width, rh / runnerImg.height);
      ctx.drawImage(runnerImg, rx + (rw - runnerImg.width * scale) / 2, ry + (rh - runnerImg.height * scale) / 2, runnerImg.width * scale, runnerImg.height * scale);
    } else {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.restore();
    roundRect(ctx, rx, ry, rw, rh, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText('RUNNER-UP', rx + rw / 2, ry - 12);
    ctx.fillStyle = '#E4E4E7';
    ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(options.runnerUp.title.slice(0, 20), rx + rw / 2, ry + rh + 24);
  }

  // Semifinalists list on left
  if (options.semifinalists.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText('FINAL FOUR', 88, 250);
    options.semifinalists.slice(0, 4).forEach((s, i) => {
      const sy = 286 + i * 52;
      ctx.fillStyle = '#18181B';
      roundRect(ctx, 84, sy - 24, 240, 40, 8);
      ctx.fill();
      ctx.fillStyle = '#F4F4F5';
      ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
      const label = s.title.length > 22 ? `${s.title.slice(0, 21)}…` : s.title;
      ctx.fillText(`${i + 1}. ${label}`, 100, sy + 1);
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#71717A';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(`Crowned ${new Date().toLocaleDateString()} · Built with FM Cinema`, width / 2, height - 30);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = 'fm-cinema-bracket-champion.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
