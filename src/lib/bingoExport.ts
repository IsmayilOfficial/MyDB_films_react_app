import type { AwardsNomineeRef } from '../hooks/useBingoAwards';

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

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) {
    if (lines.length >= maxLines) {
      lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
    } else {
      lines.push(current);
    }
  }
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

export function exportBingoCardPng(params: {
  cardTitle: string;
  cardSubtitle: string;
  cells: string[];
  stampedIndexes: Set<number>;
  bingoIndexes: Set<number>;
  notesByIndex: Record<number, string>;
  accentHex: string;
}) {
  const { cardTitle, cardSubtitle, cells, stampedIndexes, bingoIndexes, notesByIndex, accentHex } = params;
  const W = 1080;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#09090B');
  grad.addColorStop(1, '#121216');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Accent corner glow
  const glow = ctx.createRadialGradient(W * 0.85, 120, 20, W * 0.85, 120, 420);
  glow.addColorStop(0, `${accentHex}33`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('FM CINEMA · BINGO CARD', 64, 78);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 54px "Outfit", sans-serif';
  ctx.fillText(cardTitle.slice(0, 32), 64, 144);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(cardSubtitle.slice(0, 62), 64, 184);

  const stampedCount = stampedIndexes.size;
  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${stampedCount}/25 STAMPED`, W - 64, 78);
  ctx.textAlign = 'left';

  // Grid
  const letters = ['B', 'I', 'N', 'G', 'O'];
  const gridX = 64;
  const gridY = 230;
  const gap = 14;
  const cellW = (W - 128 - gap * 4) / 5;
  const cellH = 166;

  // BINGO Column Headers
  letters.forEach((ch, col) => {
    const cx = gridX + col * (cellW + gap);
    roundedRect(ctx, cx, gridY, cellW, 56, 12);
    ctx.fillStyle = '#18181D';
    ctx.fill();
    ctx.strokeStyle = `${accentHex}66`;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ch, cx + cellW / 2, gridY + 39);
  });

  // 25 cells
  for (let i = 0; i < 25; i += 1) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    const x = gridX + col * (cellW + gap);
    const y = gridY + 72 + row * (cellH + gap);
    const isStamped = stampedIndexes.has(i);
    const isBingo = bingoIndexes.has(i);
    const isFree = i === 12;

    roundedRect(ctx, x, y, cellW, cellH, 16);
    if (isBingo) {
      ctx.fillStyle = `${accentHex}2A`;
    } else if (isStamped) {
      ctx.fillStyle = '#1E241C';
    } else {
      ctx.fillStyle = '#141418';
    }
    ctx.fill();

    ctx.lineWidth = isBingo ? 3 : 1.5;
    ctx.strokeStyle = isBingo ? accentHex : isStamped ? `${accentHex}88` : '#2A2A32';
    ctx.stroke();

    if (isStamped) {
      ctx.fillStyle = accentHex;
      ctx.font = '800 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(isFree ? '★' : '✓', x + cellW - 14, y + 26);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isStamped ? '#FFFFFF' : '#D4D4D8';
    ctx.font = isFree ? '800 22px "Outfit", sans-serif' : '600 18px "Plus Jakarta Sans", sans-serif';
    const lines = wrapText(ctx, cells[i] || '', cellW - 24, 4);
    const startY = y + cellH / 2 - ((lines.length - 1) * 22) / 2;
    lines.forEach((line, li) => {
      ctx.fillText(line, x + cellW / 2, startY + li * 22);
    });

    const note = notesByIndex[i];
    if (note && !isFree) {
      ctx.fillStyle = accentHex;
      ctx.font = '600 13px "JetBrains Mono", monospace';
      const trimmed = note.length > 18 ? `${note.slice(0, 17)}…` : note;
      ctx.fillText(trimmed, x + cellW / 2, y + cellH - 16);
    }
  }

  // Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = '#71717A';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText('Generated with FM Cinema', 64, H - 52);
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), W - 64, H - 52);

  downloadCanvas(canvas, `fm-cinema-bingo-${cardTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
}

export function exportAwardsBallotPng(params: {
  yearLabel: string;
  categories: Array<{ id: string; label: string }>;
  winners: Record<string, AwardsNomineeRef>;
  accentHex: string;
}) {
  const { yearLabel, categories, winners, accentHex } = params;
  const W = 1080;
  const H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#09090B');
  grad.addColorStop(1, '#15131B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle gold/accent header band
  roundedRect(ctx, 48, 48, W - 96, H - 96, 28);
  ctx.strokeStyle = `${accentHex}55`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('FM CINEMA · OFFICIAL BALLOT', W / 2, 118);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 56px "Outfit", sans-serif';
  ctx.fillText(`${yearLabel} Cinema Awards`, W / 2, 184);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  const pickedCount = categories.filter((c) => Boolean(winners[c.id])).length;
  ctx.fillText(`${pickedCount} of ${categories.length} winners locked in`, W / 2, 224);

  // Category cards
  const startY = 268;
  const rowH = 112;
  const gap = 14;
  categories.forEach((cat, idx) => {
    const y = startY + idx * (rowH + gap);
    const winner = winners[cat.id];
    roundedRect(ctx, 90, y, W - 180, rowH, 16);
    ctx.fillStyle = winner ? '#1A1A20' : '#121216';
    ctx.fill();
    ctx.strokeStyle = winner ? `${accentHex}80` : '#26262E';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = winner ? accentHex : '#71717A';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(cat.label.toUpperCase(), 126, y + 40);

    ctx.fillStyle = winner ? '#FFFFFF' : '#52525B';
    ctx.font = '700 30px "Outfit", sans-serif';
    const title = winner ? winner.title : 'Not selected yet';
    ctx.fillText(title.length > 38 ? `${title.slice(0, 37)}…` : title, 126, y + 82);

    if (winner?.release_date) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(winner.release_date.slice(0, 4), W - 126, y + 80);
    }
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#71717A';
  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.fillText('Created with FM Cinema · Personal Awards Ballot', W / 2, H - 78);

  downloadCanvas(canvas, `fm-cinema-awards-${yearLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
}

export interface RadarAxis {
  label: string;
  value: number; // 0..100
}

export function exportRadarChartPng(params: {
  personaTitle: string;
  axes: RadarAxis[];
  totalSaved: number;
  totalWatched: number;
  accentHex: string;
}) {
  const { personaTitle, axes, totalSaved, totalWatched, accentHex } = params;
  const W = 1080;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#09090B');
  grad.addColorStop(1, '#121216');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('FM CINEMA · TASTE DNA RADAR', W / 2, 92);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 50px "Outfit", sans-serif';
  ctx.fillText(personaTitle, W / 2, 154);

  const cx = W / 2;
  const cy = H / 2 + 24;
  const R = 300;
  const n = axes.length;

  // Concentric rings
  for (let ring = 1; ring <= 4; ring += 1) {
    const r = (R * ring) / 4;
    ctx.beginPath();
    for (let i = 0; i < n; i += 1) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#27272E';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Axis lines + labels
  axes.forEach((ax, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    ctx.strokeStyle = '#27272E';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const lx = cx + Math.cos(ang) * (R + 58);
    const ly = cy + Math.sin(ang) * (R + 48);
    ctx.fillStyle = '#E4E4E7';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(ax.label, lx, ly);
    ctx.fillStyle = accentHex;
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.round(ax.value)}%`, lx, ly + 26);
  });

  // Filled data polygon
  ctx.beginPath();
  axes.forEach((ax, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const r = (R * Math.max(10, ax.value)) / 100;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = `${accentHex}44`;
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Dots
  axes.forEach((ax, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const r = (R * Math.max(10, ax.value)) / 100;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
  });

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`${totalSaved} SAVED · ${totalWatched} WATCHED`, W / 2, H - 64);

  downloadCanvas(canvas, 'fm-cinema-dna-radar.png');
}
