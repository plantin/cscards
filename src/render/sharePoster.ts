import { COUNTRY_INFO, ROLE_LABELS, TEAMS } from '../data/teams.ts';
import { RARITIES, type ResolvedProCard } from '../domain/cardModel.ts';
import { giftSeal } from '../engine/giftSeal.ts';
import { renderProDioramaFrame } from './cs2Diorama.ts';

const POSTER_W = 600;
const POSTER_H = 820;
const MARK = { x: 186, y: 492, cell: 19, n: 12 };

export function renderSharePoster(card: ResolvedProCard, code: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = POSTER_W;
  c.height = POSTER_H;
  const g = c.getContext('2d')!;
  const tier = card.tier;
  const F = 'system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

  const TINTS: ([string, string, string] | null)[] = [
    ['#1d2d5c', '#0e1630', '#4b69ff'],
    ['#361c6e', '#170b33', '#8847ff'],
    ['#5e166e', '#260830', '#d32ce6'],
    ['#6e1820', '#2b080c', '#eb4b4b'],
    null,
  ];
  const tint = TINTS[tier];
  let bg: CanvasGradient;
  if (tint) {
    bg = g.createLinearGradient(0, 0, POSTER_W * 0.4, POSTER_H);
    bg.addColorStop(0, tint[0]);
    bg.addColorStop(1, tint[1]);
  } else {
    bg = g.createLinearGradient(0, 0, POSTER_W, POSTER_H);
    ['#3d2604', '#7a4f0a', '#26153d', '#122c4f', '#5c2c06'].forEach((col, i, a) =>
      bg.addColorStop(i / (a.length - 1), col)
    );
  }
  g.fillStyle = bg;
  g.fillRect(0, 0, POSTER_W, POSTER_H);

  // Diagonal esports sheen stripes
  g.save();
  g.globalAlpha = tier === 4 ? 0.22 : 0.12;
  g.fillStyle = tier === 4 ? '#ffd86b' : '#ffffff';
  for (let i = -3; i < 8; i++) {
    g.beginPath();
    const x = i * 120;
    g.moveTo(x, 0);
    g.lineTo(x + 44, 0);
    g.lineTo(x + 44 - 260, POSTER_H);
    g.lineTo(x - 260, POSTER_H);
    g.closePath();
    g.fill();
  }
  g.restore();

  const accent = tint ? tint[2] : '#ffd700';
  g.fillStyle = accent;
  g.fillRect(0, 0, POSTER_W, 12);
  g.fillRect(0, POSTER_H - 12, POSTER_W, 12);

  // Render Pixel Diorama art
  const art = document.createElement('canvas');
  renderProDioramaFrame(art, card.def, card.stars, 1.2);
  g.fillStyle = '#0b0e18';
  g.fillRect(42, 34, 516, 276);
  g.imageSmoothingEnabled = false;
  g.drawImage(art, 48, 40, 504, 264);
  g.strokeStyle = accent;
  g.lineWidth = 3.5;
  g.strokeRect(46, 38, 508, 268);

  const team = TEAMS[card.def.team];
  const flag = COUNTRY_INFO[card.def.country]?.flag ?? '';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.font = `900 42px ${F}`;
  g.fillText(`${flag} ${card.def.ign}`, POSTER_W / 2, 350, 520);

  g.fillStyle = '#ffd875';
  g.font = `800 22px ${F}`;
  g.fillText(
    `${RARITIES[tier].key} · ${card.def.year} ${team?.short ?? card.def.team} · Rating ${card.ratingStr} · ${card.craft.badge}`,
    POSTER_W / 2,
    396,
    540
  );

  g.fillStyle = 'rgba(255,255,255,0.78)';
  g.font = `600 17px ${F}`;
  g.fillText(`${ROLE_LABELS[card.def.role]} ｜ 磨损 ${card.wear.floatStr} (${card.wear.label})`, POSTER_W / 2, 434, 520);

  // 12x12 Steganographic Bit Matrix (scanner compatible: white outer pad -> black 1-cell border -> 12x12 cells)
  const { x, y, cell, n } = MARK;
  const size = cell * n;
  g.fillStyle = '#ffffff';
  g.fillRect(x - cell * 2, y - cell * 2, size + cell * 4, size + cell * 4);
  g.fillStyle = '#000000';
  g.fillRect(x - cell, y - cell, size + cell * 2, size + cell * 2);
  g.fillStyle = '#ffffff';
  g.fillRect(x, y, size, size);
  const data = giftSeal.bits(code);
  g.fillStyle = '#000000';
  for (let i = 0; i < n * n; i++) {
    const bit = i < 125 ? data[i] : i % 2;
    if (bit) {
      g.fillRect(x + (i % n) * cell, y + Math.floor(i / n) * cell, cell, cell);
    }
  }

  g.fillStyle = '#ffffff';
  g.font = '700 20px ui-monospace,Menlo,Consolas,monospace';
  g.fillText(code, POSTER_W / 2, 770);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `600 13px ${F}`;
  g.fillText('CS2 PRO ARCHIVE · 在首页「领卡码」粘贴代码或导入此图领取', POSTER_W / 2, 796);
  return c;
}
