import type { ProPlayerCardDef } from '../data/proPlayers.ts';
import { COUNTRY_INFO, TEAMS } from '../data/teams.ts';
import { mixHex, randomFor, rgba } from '../engine/prng.ts';
import { reducedMotion } from '../engine/fx.ts';

export const PX_W = 84;
export const PX_H = 44;

const SKIN_BY_COUNTRY: Record<string, string> = {
  CN: '#f4cca8', HK: '#f2c8a2', MN: '#ecc098', ID: '#dfa97c', MY: '#e8b68c',
  BR: '#e0ad82', GT: '#dca67a', TR: '#ecc29e', KZ: '#eec49e', ZA: '#f2cab0',
};

interface ActivePortrait {
  canvas: HTMLCanvasElement;
  card: ProPlayerCardDef;
  stars: number;
  seed: number;
}

const activePortraits = new Map<HTMLCanvasElement, ActivePortrait>();
let pxTimer = 0;

function pxRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawCrate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, trim: string): void {
  pxRect(ctx, x, y, w, h, base);
  pxRect(ctx, x, y, w, 1, trim);
  pxRect(ctx, x, y + h - 1, w, 1, mixHex(base, '#000000', 0.35));
  pxRect(ctx, x, y, 1, h, trim);
  pxRect(ctx, x + w - 1, y, 1, h, mixHex(base, '#000000', 0.35));
  // Diagonal brace
  for (let i = 1; i < Math.min(w, h) - 1; i++) {
    pxRect(ctx, x + i, y + Math.floor((i * h) / w), 1, 1, trim);
  }
}

function drawDust2Scene(ctx: CanvasRenderingContext2D, rng: () => number, t: number): void {
  // Warm desert sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 26);
  sky.addColorStop(0, '#5ba4e5');
  sky.addColorStop(0.65, '#abd6f5');
  sky.addColorStop(1, '#f5deb5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PX_W, 26);

  // Sun
  pxRect(ctx, 13, 5, 5, 5, '#fff6cc');
  pxRect(ctx, 14, 4, 3, 7, '#fffbe0');
  pxRect(ctx, 12, 6, 7, 3, '#fffbe0');

  // Distant sandstone walls & A-Doors arch
  pxRect(ctx, 0, 14, 84, 15, '#d8b788');
  pxRect(ctx, 0, 14, 84, 2, '#ebd0a7');
  // Iconic Dust2 Double Archway on left
  pxRect(ctx, 6, 10, 26, 19, '#cdb082');
  pxRect(ctx, 6, 10, 26, 2, '#e6cc9f');
  // Arch cutout
  pxRect(ctx, 12, 16, 14, 13, '#4c3824');
  pxRect(ctx, 14, 14, 10, 2, '#4c3824');
  // Double wooden doors inside arch
  pxRect(ctx, 12, 16, 5, 13, '#8c5a32');
  pxRect(ctx, 21, 16, 5, 13, '#7a4d2a');
  pxRect(ctx, 18, 16, 2, 13, '#abd6f5'); // gap of light between double doors!

  // Red "[A]" spray mark on right wall
  pxRect(ctx, 65, 17, 7, 7, '#c83228');
  pxRect(ctx, 66, 18, 5, 5, '#d8b788');
  pxRect(ctx, 67, 19, 3, 3, '#c83228');

  // Sandy ground floor
  pxRect(ctx, 0, 29, 84, 15, '#e2c496');
  pxRect(ctx, 0, 29, 84, 1, '#c4a272');
  for (let i = 0; i < 18; i++) {
    const sx = Math.floor(rng() * 82);
    const sy = 31 + Math.floor(rng() * 12);
    pxRect(ctx, sx, sy, 2, 1, i % 2 ? '#cfa978' : '#efe0be');
  }

  // Green military ammo crates on A-site
  drawCrate(ctx, 56, 22, 10, 9, '#4c6642', '#6a8a5c');
  drawCrate(ctx, 64, 25, 8, 7, '#8c683e', '#ad8555');

  // Drifting sand motes
  for (let i = 0; i < 4; i++) {
    const dx = Math.floor((i * 23 + t * 12) % 84);
    const dy = 20 + ((i * 7) % 16);
    pxRect(ctx, dx, dy, 1, 1, '#fff3d1');
  }
}

function drawMirageScene(ctx: CanvasRenderingContext2D, rng: () => number, t: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 26);
  sky.addColorStop(0, '#3a7bd5');
  sky.addColorStop(1, '#9ad0f5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PX_W, 26);

  // Moroccan warm rose-terracotta palace walls
  pxRect(ctx, 0, 12, 52, 17, '#df9f7c');
  pxRect(ctx, 0, 12, 52, 2, '#f2be9e');
  // Crenellations / battlements
  for (let x = 2; x < 50; x += 6) {
    pxRect(ctx, x, 9, 3, 3, '#df9f7c');
  }
  // Palace arched windows
  for (const wx of [10, 24, 38]) {
    pxRect(ctx, wx, 16, 5, 7, '#342428');
    pxRect(ctx, wx + 1, 15, 3, 1, '#342428');
  }
  // Palm tree silhouette on right
  pxRect(ctx, 73, 13, 2, 16, '#7d5336');
  pxRect(ctx, 67, 11, 14, 2, '#3d7a47');
  pxRect(ctx, 69, 9, 10, 2, '#4e9658');
  pxRect(ctx, 66, 13, 4, 2, '#2e6136');
  pxRect(ctx, 78, 13, 4, 2, '#2e6136');

  // Cobblestone sandstone floor
  pxRect(ctx, 0, 29, 84, 15, '#d8ba98');
  for (let i = 0; i < 16; i++) {
    pxRect(ctx, Math.floor(rng() * 80), 30 + Math.floor(rng() * 13), 3, 1, '#c2a07c');
  }

  // Mirage Triple / Firebox missile crate
  drawCrate(ctx, 54, 20, 12, 11, '#3d5845', '#5e8068');
  pxRect(ctx, 56, 23, 8, 2, '#e2b842'); // hazard stencil
  void t;
}

function drawInfernoScene(ctx: CanvasRenderingContext2D, rng: () => number, t: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 24);
  sky.addColorStop(0, '#4f86c6');
  sky.addColorStop(1, '#c8dff2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PX_W, 24);

  // Italian red-tile roofs & stucco walls
  pxRect(ctx, 0, 13, 62, 16, '#e8dcc8');
  pxRect(ctx, 0, 10, 64, 4, '#b84632');
  for (let x = 0; x < 64; x += 4) pxRect(ctx, x, 13, 2, 1, '#8c3020');

  // Wooden shutters window
  pxRect(ctx, 8, 17, 6, 7, '#2d3238');
  pxRect(ctx, 6, 17, 2, 7, '#3f6a4e');
  pxRect(ctx, 14, 17, 2, 7, '#3f6a4e');

  // Cobblestone floor
  pxRect(ctx, 0, 29, 84, 15, '#9e9589');
  for (let i = 0; i < 22; i++) {
    pxRect(ctx, Math.floor(rng() * 82), 30 + Math.floor(rng() * 13), 3, 1, i % 2 ? '#847b70' : '#b8b0a4');
  }

  // Animated B-Site Stone Fountain on left!
  pxRect(ctx, 16, 26, 16, 5, '#7a7570');
  pxRect(ctx, 18, 27, 12, 2, '#3a9ad9');
  pxRect(ctx, 22, 20, 4, 7, '#8c8680');
  const splash = Math.floor(t * 6) % 2;
  pxRect(ctx, 23, 17 + splash, 2, 3, '#9ce0ff');
  pxRect(ctx, 20, 20 + (1 - splash), 2, 2, '#bceeff');
  pxRect(ctx, 26, 20 + splash, 2, 2, '#bceeff');

  // Banana wood barrels
  drawCrate(ctx, 62, 23, 8, 8, '#966238', '#b87d4b');
}

function drawNukeScene(ctx: CanvasRenderingContext2D, _rng: () => number, t: number): void {
  // Crisp industrial sky + cooling tower
  const sky = ctx.createLinearGradient(0, 0, 0, 24);
  sky.addColorStop(0, '#365880');
  sky.addColorStop(1, '#8cb0d4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PX_W, 24);

  // Nuclear cooling tower silhouette on right
  pxRect(ctx, 62, 7, 14, 18, '#cfd6de');
  pxRect(ctx, 60, 20, 18, 6, '#bfc8d2');
  pxRect(ctx, 62, 7, 14, 2, '#d83838');

  // Blue/grey facility hangar wall
  pxRect(ctx, 0, 12, 56, 17, '#2d4666');
  pxRect(ctx, 0, 12, 56, 2, '#486c99');
  // Glowing reactor silo tube on left
  pxRect(ctx, 12, 14, 12, 15, '#1a2838');
  const pulse = 0.7 + 0.3 * Math.sin(t * 3.5);
  pxRect(ctx, 14, 15, 8, 13, pulse > 0.85 ? '#38f2ff' : '#1ec8e6');
  pxRect(ctx, 16, 15, 2, 13, '#b8ffff');

  // Hazard yellow-black stripe rail
  pxRect(ctx, 0, 27, 84, 2, '#f2c228');
  for (let x = 0; x < 84; x += 6) pxRect(ctx, x, 27, 3, 2, '#1c1e24');

  // Metallic grating floor
  pxRect(ctx, 0, 29, 84, 15, '#3b424c');
  for (let x = 0; x < 84; x += 8) pxRect(ctx, x, 29, 1, 15, '#2c323a');
}

function drawBootcampScene(ctx: CanvasRenderingContext2D, _rng: () => number, t: number): void {
  // Dark gaming room wall with neon strip
  pxRect(ctx, 0, 0, PX_W, 29, '#171a2b');
  pxRect(ctx, 0, 8, PX_W, 1, '#38b6ff');
  pxRect(ctx, 0, 9, PX_W, 1, '#1d4d80');

  // Tactical map whiteboard on wall
  pxRect(ctx, 8, 12, 22, 11, '#dce4f0');
  pxRect(ctx, 7, 11, 24, 1, '#586580');
  pxRect(ctx, 11, 14, 6, 4, '#4b69ff');
  pxRect(ctx, 20, 16, 6, 4, '#eb4b4b');
  pxRect(ctx, 15, 16, 5, 1, '#ff9f0a');

  // Gaming desk & RGB PC Monitor on left-mid
  pxRect(ctx, 0, 29, 84, 15, '#25283d');
  pxRect(ctx, 6, 26, 32, 3, '#3b4059');
  // Monitor screen flashing crosshair
  pxRect(ctx, 14, 18, 14, 8, '#0f1320');
  pxRect(ctx, 15, 19, 12, 6, Math.floor(t * 4) % 2 ? '#1f4e78' : '#245d8c');
  pxRect(ctx, 20, 21, 2, 2, '#48ff88');
  pxRect(ctx, 20, 26, 2, 2, '#58607a');
}

function drawMajorStageScene(ctx: CanvasRenderingContext2D, rng: () => number, t: number): void {
  // Deep arena darkness
  const bg = ctx.createLinearGradient(0, 0, 0, 30);
  bg.addColorStop(0, '#090714');
  bg.addColorStop(0.6, '#1a1236');
  bg.addColorStop(1, '#2b1c48');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PX_W, 30);

  // Sweeping arena spotlights
  ctx.save();
  const sway = Math.sin(t * 1.8) * 8;
  ctx.fillStyle = rgba('#ffd86b', 0.16);
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(28 + sway, 30);
  ctx.lineTo(44 + sway, 30);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rgba('#62b6ff', 0.15);
  ctx.beginPath();
  ctx.moveTo(68, 0);
  ctx.lineTo(36 - sway, 30);
  ctx.lineTo(54 - sway, 30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Cheering crowd lightsticks in background stands!
  for (let i = 0; i < 34; i++) {
    const cx = 2 + ((i * 19) % 80);
    const cy = 15 + ((i * 7) % 12);
    const blink = Math.sin(t * 4 + i * 1.3) > 0;
    const col = i % 3 === 0 ? '#ffd700' : i % 3 === 1 ? '#4da6ff' : '#ff5ca8';
    if (blink) pxRect(ctx, cx, cy, 1, 1, col);
  }

  // Glossy Major Championship stage floor
  pxRect(ctx, 0, 29, 84, 15, '#19142b');
  pxRect(ctx, 0, 29, 84, 2, '#f5c542');
  pxRect(ctx, 0, 31, 84, 1, '#7a5818');

  // Pedestal + Golden Major Trophy on left!
  pxRect(ctx, 13, 25, 10, 8, '#2d2644');
  pxRect(ctx, 12, 24, 12, 2, '#f5c542');
  // Golden Cup
  pxRect(ctx, 16, 21, 4, 3, '#ffd700');
  pxRect(ctx, 15, 16, 6, 5, '#ffe566');
  pxRect(ctx, 14, 17, 8, 2, '#ffb81c');
  pxRect(ctx, 16, 17, 2, 3, '#ffffff');

  // Falling golden confetti!
  for (let i = 0; i < 10; i++) {
    const fx = Math.floor((i * 17 + rng() * 10 + t * 5 * (i % 2 ? 1 : -1) + 84) % 84);
    const fy = Math.floor((i * 9 + t * 11) % 38);
    pxRect(ctx, fx, fy, 1, 2, i % 2 ? '#ffd700' : '#ff6ec7');
  }
}

function drawProFigure(ctx: CanvasRenderingContext2D, card: ProPlayerCardDef, stars: number, t: number): void {
  const team = TEAMS[card.team] ?? TEAMS.NaVi;
  const skin = SKIN_BY_COUNTRY[card.country] ?? '#f2cbb0';
  const skinShadow = mixHex(skin, '#8a5236', 0.22);
  const bob = reducedMotion.matches ? 0 : Math.floor(t * 2.2) % 2 === 0 ? 0 : 1;
  const blink = !reducedMotion.matches && Math.floor(t * 3.5) % 11 === 0;

  // Anchor position (center-right)
  const ox = 38;
  const oy = 13 + bob;

  // Ground shadow under feet
  pxRect(ctx, ox - 2, 37, 14, 2, 'rgba(0,0,0,0.42)');

  // Star aura glow behind figure if ★3 Holo or ★4 Gold Foil
  if (stars >= 3) {
    ctx.fillStyle = stars === 4 ? rgba('#ffd700', 0.22) : rgba('#c87aff', 0.18);
    ctx.fillRect(ox - 4, oy - 1, 18, 24);
  }

  // Legs / Pro Joggers & Sneakers
  pxRect(ctx, ox + 2, 30, 3, 6, '#1c1e28');
  pxRect(ctx, ox + 6, 30, 3, 6, '#1c1e28');
  pxRect(ctx, ox + 1, 36, 4, 2, '#f0f2f6');
  pxRect(ctx, ox + 6, 36, 4, 2, '#f0f2f6');

  // Esports Jersey Torso
  pxRect(ctx, ox + 1, oy + 9, 9, 9, team.jerseyMain);
  // Jersey side panels & chest trim
  pxRect(ctx, ox + 1, oy + 9, 2, 9, team.jerseySub);
  pxRect(ctx, ox + 8, oy + 9, 2, 9, team.jerseySub);
  pxRect(ctx, ox + 3, oy + 11, 5, 2, team.jerseyTrim);
  // MVP Gold Medal if Major Champ or UR!
  if (card.majorChamp || card.tier === 4) {
    pxRect(ctx, ox + 4, oy + 9, 3, 3, '#bd2838');
    pxRect(ctx, ox + 5, oy + 12, 2, 2, '#ffd700');
  }

  // Arms
  pxRect(ctx, ox - 1, oy + 10, 2, 5, team.jerseyMain);
  pxRect(ctx, ox - 1, oy + 14, 2, 3, skin);
  pxRect(ctx, ox + 10, oy + 10, 2, 5, team.jerseyMain);
  pxRect(ctx, ox + 10, oy + 14, 2, 3, skin);

  // Head & Neck
  pxRect(ctx, ox + 4, oy + 8, 3, 1, skinShadow);
  pxRect(ctx, ox + 2, oy + 1, 7, 7, skin);
  pxRect(ctx, ox + 2, oy + 7, 7, 1, skinShadow);

  // Eyes (or blink)
  if (blink) {
    pxRect(ctx, ox + 3, oy + 4, 2, 1, skinShadow);
    pxRect(ctx, ox + 6, oy + 4, 2, 1, skinShadow);
  } else {
    pxRect(ctx, ox + 3, oy + 4, 1, 2, '#181820');
    pxRect(ctx, ox + 7, oy + 4, 1, 2, '#181820');
  }

  // Glasses trait (ropz / FalleN / Jee / sh1ro / GeT_RiGhT)
  if (card.hat === 'glasses') {
    pxRect(ctx, ox + 2, oy + 3, 3, 3, 'rgba(30,40,60,0.45)');
    pxRect(ctx, ox + 6, oy + 3, 3, 3, 'rgba(30,40,60,0.45)');
    pxRect(ctx, ox + 2, oy + 3, 7, 1, '#1e222d');
  }

  // Hair / Hat styles
  if (card.hat === 'cap_back') {
    pxRect(ctx, ox + 2, oy - 1, 7, 3, team.jerseyMain);
    pxRect(ctx, ox - 1, oy + 1, 3, 1, team.jerseyTrim); // backwards brim
  } else if (card.hat === 'beanie') {
    pxRect(ctx, ox + 1, oy - 2, 9, 4, '#262936');
    pxRect(ctx, ox + 1, oy + 1, 9, 1, team.jerseyTrim);
  } else if (card.hat === 'blonde') {
    pxRect(ctx, ox + 1, oy - 1, 9, 3, '#f0cc68');
    pxRect(ctx, ox + 2, oy + 2, 2, 1, '#f0cc68');
  } else if (card.hat === 'curly') {
    pxRect(ctx, ox + 1, oy - 2, 9, 4, '#4a3222');
    pxRect(ctx, ox + 0, oy, 2, 3, '#4a3222');
    pxRect(ctx, ox + 9, oy, 2, 3, '#4a3222');
  } else {
    pxRect(ctx, ox + 2, oy - 1, 7, 3, '#241c18');
  }

  // Pro Esports Headset (Headband + Earcups + Mic Boom)
  pxRect(ctx, ox + 1, oy - 2, 9, 1, '#20242e');
  pxRect(ctx, ox, oy + 2, 2, 4, '#181a22');
  pxRect(ctx, ox + 9, oy + 2, 2, 4, '#181a22');
  pxRect(ctx, ox, oy + 3, 1, 2, team.jerseyTrim);
  pxRect(ctx, ox + 10, oy + 3, 1, 2, team.jerseyTrim);
  pxRect(ctx, ox + 1, oy + 6, 3, 1, '#303642'); // mic boom

  // Signature Weapon in Hands!
  const isGoldGun = card.tier === 4 || stars === 4;
  if (card.role === 'AWPer') {
    // Iconic AWP Sniper Rifle (Dragon Lore Gold or Classic Olive Green)
    const bodyCol = isGoldGun ? '#e6b422' : '#3d5c3a';
    const barrelCol = '#22262e';
    pxRect(ctx, ox - 3, oy + 13, 14, 2, bodyCol); // rifle stock + receiver
    pxRect(ctx, ox + 11, oy + 13, 9, 1, barrelCol); // long sniper barrel
    pxRect(ctx, ox + 19, oy + 12, 2, 3, barrelCol); // muzzle brake
    pxRect(ctx, ox + 3, oy + 11, 6, 2, '#181b22'); // telescopic scope
    pxRect(ctx, ox + 8, oy + 11, 1, 2, '#5ce6ff'); // scope lens glint
    pxRect(ctx, ox + 4, oy + 15, 2, 2, '#181b22'); // mag
  } else if (card.role === 'Entry' || card.role === 'Rifler') {
    // Iconic AK-47 Rifle
    const wood = isGoldGun ? '#f2c230' : '#9c5828';
    pxRect(ctx, ox - 2, oy + 13, 4, 2, wood); // wood stock
    pxRect(ctx, ox + 2, oy + 13, 7, 2, isGoldGun ? '#ffd858' : '#2a2e38'); // receiver
    pxRect(ctx, ox + 9, oy + 13, 6, 1, '#1e222a'); // barrel + gas tube
    pxRect(ctx, ox + 9, oy + 14, 3, 1, wood); // handguard
    pxRect(ctx, ox + 5, oy + 15, 2, 3, '#c87228'); // curved Bakelite banana mag!
    pxRect(ctx, ox + 6, oy + 17, 2, 1, '#c87228');
  } else {
    // Silenced M4A1-S / Tactical Carbine
    const bodyCol = isGoldGun ? '#ebd068' : '#2d3340';
    pxRect(ctx, ox - 2, oy + 13, 11, 2, bodyCol);
    pxRect(ctx, ox + 3, oy + 12, 4, 1, '#181b22'); // carry handle
    pxRect(ctx, ox + 9, oy + 13, 8, 2, '#181a20'); // long suppressor!
    pxRect(ctx, ox + 5, oy + 15, 2, 3, '#3c4454');
  }
}

export function renderProDioramaFrame(
  canvas: HTMLCanvasElement,
  card: ProPlayerCardDef,
  stars = 1,
  timeSec = 0
): void {
  if (canvas.width !== PX_W || canvas.height !== PX_H) {
    canvas.width = PX_W;
    canvas.height = PX_H;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const rng = randomFor(card.numericId, 0x7712);

  const scene = card.tier === 4 || stars === 4 ? 'major_stage' : card.mapScene;
  if (scene === 'major_stage') drawMajorStageScene(ctx, rng, timeSec);
  else if (scene === 'dust2') drawDust2Scene(ctx, rng, timeSec);
  else if (scene === 'mirage') drawMirageScene(ctx, rng, timeSec);
  else if (scene === 'inferno') drawInfernoScene(ctx, rng, timeSec);
  else if (scene === 'nuke') drawNukeScene(ctx, rng, timeSec);
  else drawBootcampScene(ctx, rng, timeSec);

  drawProFigure(ctx, card, stars, timeSec);

  // Subtle top-left team tag pixel bar
  const team = TEAMS[card.team];
  if (team) {
    pxRect(ctx, 2, 2, 6, 2, team.jerseyMain);
    pxRect(ctx, 8, 2, 2, 2, team.jerseyTrim);
  }
}

function tickPortraits(): void {
  if (document.hidden) return;
  const t = performance.now() / 1000;
  for (const [canvas, item] of [...activePortraits.entries()]) {
    if (!canvas.isConnected) {
      activePortraits.delete(canvas);
      continue;
    }
    if (canvas.closest('[hidden]')) continue;
    renderProDioramaFrame(canvas, item.card, item.stars, t);
  }
  if (!activePortraits.size) {
    clearInterval(pxTimer);
    pxTimer = 0;
  }
}

export function mountProPortrait(canvas: HTMLCanvasElement, card: ProPlayerCardDef, stars = 1): void {
  renderProDioramaFrame(canvas, card, stars, performance.now() / 1000);
  if (reducedMotion.matches) return;
  activePortraits.set(canvas, { canvas, card, stars, seed: card.numericId });
  if (!pxTimer) {
    pxTimer = window.setInterval(tickPortraits, 180);
  }
}

export function drawCs2CardBack(canvas: HTMLCanvasElement): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#161b2e');
  bg.addColorStop(0.5, '#0d101d');
  bg.addColorStop(1, '#1e162b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal tactical stripes
  ctx.strokeStyle = 'rgba(255, 180, 32, 0.08)';
  ctx.lineWidth = w * 0.02;
  for (let i = -h; i < w + h; i += w * 0.09) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - h * 0.5, h);
    ctx.stroke();
  }

  // Gold outer border
  const pad = w * 0.06;
  ctx.strokeStyle = '#e6b44c';
  ctx.lineWidth = w * 0.012;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  // Center CS2 Crosshair Shield emblem
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.22;
  ctx.strokeStyle = '#ffb020';
  ctx.lineWidth = w * 0.015;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - r * 1.35, cy);
  ctx.lineTo(cx + r * 1.35, cy);
  ctx.moveTo(cx, cy - r * 1.35);
  ctx.lineTo(cx, cy + r * 1.35);
  ctx.stroke();

  ctx.fillStyle = '#ffd875';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(w * 0.09)}px system-ui, sans-serif`;
  ctx.fillText('CS2 PRO', cx, cy + r * 1.85);
}
