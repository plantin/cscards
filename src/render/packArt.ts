import { packAllowedTiers, parsePackKey } from '../data/packs.ts';
import { RARITIES } from '../domain/cardModel.ts';
import { randomFor, rgba, TAU } from '../engine/prng.ts';

const TIER_CHIP_STYLES: Record<string, [string, string, string]> = {
  N: ['#2b4594', '#5c7dff', '#eef3ff'],
  R: ['#4e2599', '#945eff', '#f5eeff'],
  SR: ['#851894', '#df48f2', '#fff0fd'],
  SSR: ['#991f24', '#f24e4e', '#fff0ee'],
  UR: ['#9e6808', '#ffd84d', '#2b1800'],
};

const FOIL_SHEENS: Record<string, [string, string, string]> = {
  blue: ['#7fc2ff', '#1c4da6', '#dbf0ff'],
  purple: ['#df9eff', '#5f1fa6', '#f7e6ff'],
  red: ['#ff9494', '#9e1929', '#ffe6e6'],
  gold: ['#fff099', '#b8740a', '#fffbe0'],
};

function drawEmblem(ctx: CanvasRenderingContext2D, emblem: string, accent: string): void {
  ctx.save();
  ctx.translate(52, 62);

  // Outer tactical hexagon / shield ring
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 - Math.PI / 2;
    const x = Math.cos(a) * 24;
    const y = Math.sin(a) * 24;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 10, 22, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 17.5, 0, TAU);
  ctx.strokeStyle = rgba(accent, 0.45);
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.strokeStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (emblem === 'major') {
    // Major Championship Trophy Cup
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.moveTo(-9, -10);
    ctx.lineTo(9, -10);
    ctx.lineTo(6, 2);
    ctx.lineTo(-6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-2.5, 2, 5, 6);
    ctx.fillRect(-7, 8, 14, 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 6.5px system-ui, sans-serif';
    ctx.fillText('MVP', 0, -4);
  } else if (emblem === 'awp') {
    // Sniper Scope Crosshair
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, TAU);
    ctx.moveTo(-15, 0);
    ctx.lineTo(15, 0);
    ctx.moveTo(0, -15);
    ctx.lineTo(0, 15);
    ctx.stroke();
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, TAU);
    ctx.fill();
  } else if (emblem === 'cn') {
    // Five-pointed star + CNCS
    ctx.fillStyle = '#ffd038';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 11 : 4.5;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r - 2);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r - 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 6px system-ui, sans-serif';
    ctx.fillText('CNCS', 0, 11);
  } else if (emblem === 'soul') {
    // Soul sync diamond pulse
    ctx.strokeStyle = '#ff85c8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(11, 0);
    ctx.lineTo(0, 12);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 8px system-ui, sans-serif';
    ctx.fillText('ID', 0, 0.5);
  } else if (emblem === 'unowned') {
    ctx.fillStyle = accent;
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText('NEW', 0, 0.5);
  } else {
    // Tactical Bold Code Badge
    const labelMap: Record<string, string> = {
      cs2: 'CS2',
      cis: 'CIS',
      eu: 'EU',
      amer: 'AMER',
      apac: 'APAC',
      era16: '1.6',
      erago: 'GO',
      eracs2: '2024',
      entry: 'AK47',
      igl: 'IGL',
      top20: 'TOP',
    };
    const txt = labelMap[emblem] || 'CS2';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${txt.length >= 4 ? 9.5 : 12}px system-ui, sans-serif`;
    ctx.fillText(txt, 0, -1);
    ctx.fillStyle = accent;
    ctx.fillRect(-10, 7, 20, 2);
  }

  ctx.restore();
}

function drawTierRow(ctx: CanvasRenderingContext2D, cx: number, y: number, tierIndices: number[]): void {
  const keys = tierIndices.map(t => RARITIES[t].key);
  const gap = 2.5;
  ctx.font = '800 5.4px system-ui, sans-serif';
  const widths = keys.map(k => Math.max(11, ctx.measureText(k).width + 5.5));
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, keys.length - 1);
  let x = cx - totalW / 2;
  keys.forEach((k, idx) => {
    const w = widths[idx];
    const [c1, c2, ink] = TIER_CHIP_STYLES[k] ?? TIER_CHIP_STYLES.N;
    const g = ctx.createLinearGradient(x, y - 4, x + w, y + 4);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y - 4.2, w, 8.4, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(k, x + w / 2, y + 0.2);
    x += w + gap;
  });
}

export function paintCs2PackLabel(
  canvas: HTMLCanvasElement,
  back: boolean,
  _flatMode: boolean,
  packKey: string
): void {
  const { kind, count } = parsePackKey(packKey);
  const ctx = canvas.getContext('2d')!;
  const s = canvas.width / 104;
  ctx.save();
  ctx.setTransform(s, 0, 0, s, 0, 0);

  const [bgTop, bgBot, accent] = kind.palette;
  const rng = randomFor(packKey.length * 97 + kind.id.charCodeAt(0), 0x51a);

  // Base metallic gradient
  const g = ctx.createLinearGradient(0, 0, 104, 150);
  g.addColorStop(0, bgTop);
  g.addColorStop(0.55, bgBot);
  g.addColorStop(1, bgTop);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 104, 150);

  // Foil holographic bands for Rare/Gold capsules
  if (kind.foilTone && FOIL_SHEENS[kind.foilTone]) {
    const [f1, f2, f3] = FOIL_SHEENS[kind.foilTone];
    const fg = ctx.createLinearGradient(0, 0, 104, 130);
    fg.addColorStop(0, rgba(f1, 0.35));
    fg.addColorStop(0.35, rgba(f2, 0.2));
    fg.addColorStop(0.65, rgba(f3, 0.42));
    fg.addColorStop(1, rgba(f1, 0.25));
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, 104, 150);
  }

  // Carbon-fiber / tactical diagonal grid lines
  ctx.strokeStyle = rgba(accent, 0.1);
  ctx.lineWidth = 0.6;
  for (let i = -140; i < 240; i += 9) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 75, 150);
    ctx.stroke();
  }

  // Ambient stardust specks
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rgba(i % 3 === 0 ? accent : '#ffffff', 0.15 + rng() * 0.35);
    ctx.fillRect(rng() * 100 + 2, rng() * 120 + 15, 1.1, 1.1);
  }

  // Top & Bottom metallic foil crimp bars
  const crimpGrad = ctx.createLinearGradient(0, 0, 104, 0);
  crimpGrad.addColorStop(0, rgba(accent, 0.35));
  crimpGrad.addColorStop(0.5, rgba('#ffffff', 0.45));
  crimpGrad.addColorStop(1, rgba(accent, 0.35));
  ctx.fillStyle = crimpGrad;
  ctx.fillRect(0, 0, 104, 11);
  ctx.fillRect(0, 139, 104, 11);

  // Tear notch line at V0 = 0.118 (~y = 17.7)
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 0.6;
  ctx.setLineDash([2.2, 1.8]);
  ctx.beginPath();
  ctx.moveTo(4, 17.7);
  ctx.lineTo(100, 17.7);
  ctx.stroke();
  ctx.setLineDash([]);

  if (back) {
    // Pack Backside info
    ctx.strokeStyle = rgba(accent, 0.5);
    ctx.lineWidth = 0.8;
    ctx.strokeRect(9, 24, 86, 106);
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.font = '800 7.5px system-ui, sans-serif';
    ctx.fillText('CS2 PRO ARCHIVE', 52, 46);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 5.6px system-ui, sans-serif';
    ctx.fillText('100% 真实职业选手赛事卡', 52, 62);
    ctx.fillText('支持四阶贴纸全息/金标突破', 52, 74);
    ctx.fillText('独立磨损编号 Float 系统', 52, 86);
    drawTierRow(ctx, 52, 112, packAllowedTiers(packKey));
    ctx.restore();
    return;
  }

  // Top Header Strip text
  ctx.fillStyle = rgba('#ffffff', 0.82);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 4.6px system-ui, sans-serif';
  ctx.fillText('CS2 ESPORTS CAPSULE', 7, 14.2);

  // Card Count Pill top-right
  const countTxt = `${count}张`;
  ctx.font = '800 6.8px system-ui, sans-serif';
  const cw = ctx.measureText(countTxt).width + 7;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(97 - cw, 21, cw, 10.5, 2.5);
  ctx.fill();
  ctx.fillStyle = '#14121d';
  ctx.textAlign = 'center';
  ctx.fillText(countTxt, 97 - cw / 2, 26.5);

  // Radial glow behind emblem
  const rad = ctx.createRadialGradient(52, 62, 4, 52, 62, 34);
  rad.addColorStop(0, rgba(accent, 0.45));
  rad.addColorStop(1, rgba(accent, 0));
  ctx.fillStyle = rad;
  ctx.fillRect(10, 24, 84, 76);

  // Center Emblem
  drawEmblem(ctx, kind.emblem, accent);

  // Pack Title Nameplate
  const title = kind.name;
  let fontSize = title.length <= 6 ? 9.4 : title.length <= 8 ? 8.2 : 7.2;
  ctx.font = `800 ${fontSize}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;
  const tw = Math.min(90, ctx.measureText(title).width + 12);
  ctx.fillStyle = 'rgba(8, 10, 22, 0.82)';
  ctx.beginPath();
  ctx.roundRect(52 - tw / 2, 95, tw, 15.5, 3.2);
  ctx.fill();
  ctx.strokeStyle = rgba(accent, 0.75);
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 52, 102.8);

  // Subtitle tiny text
  ctx.fillStyle = rgba('#ffffff', 0.68);
  ctx.font = '600 4.5px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  ctx.fillText(kind.subtitle.slice(0, 16), 52, 116);

  // Allowed Rarity Tier Chips
  drawTierRow(ctx, 52, 127, packAllowedTiers(packKey));

  ctx.restore();
}
