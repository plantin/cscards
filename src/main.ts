import { PACK_KINDS, parsePackKey } from './data/packs.ts';
import { PERKS } from './data/perks.ts';
import { PRO_CARD_BY_KEY, PRO_CARD_BY_NUMERIC_ID, PRO_CARDS } from './data/proPlayers.ts';
import { COUNTRY_INFO, ERA_LABELS, REGION_LABELS, ROLE_LABELS, TEAMS } from './data/teams.ts';
import { TROPHY_GRADES, TROPHY_TRACKS, type TrophyStatsSnapshot } from './data/trophies.ts';
import {
  ATTRIBUTE_META,
  computeStarsForCopies,
  CRAFT_STARS,
  RARITIES,
  type ResolvedProCard,
  resolveProCard,
  STAR_COPY_THRESHOLDS,
} from './domain/cardModel.ts';
import {
  BASE_GIFT_COUNT,
  BASE_PACK_CD_MS,
  commitPulledCard,
  DIRECT_SIGN_COSTS,
  drawSingleCard,
  drawSoulMatch,
  effectivePackWeights,
  ensureMarketState,
  gainCardExp,
  LEVEL_CELLS,
  levelWeights,
  oddsPercentText,
  type PullCommitOutcome,
  rollChestPack,
  rollFloatBp,
  SCRAP_SHOP_PACKS,
  SHELF_INTERVAL_MS,
  updatePityAfterPack,
} from './domain/gacha.ts';
import {
  bindAudioLifecycle,
  initAudio,
  isSoundEnabled,
  setSoundEnabled,
  sfx,
  type SoundCue,
  tearDrive,
  tearStart,
  tearStop,
} from './engine/audio.ts';
import {
  bandFx,
  bubbleFx,
  burstFx,
  clearTransientFx,
  emitParticles,
  floatDots,
  generateSurfaceNoise,
  initFxElements,
  mobileRender,
  reducedMotion,
  ripplesFx,
  sizeFx,
  TIER_COLORS,
} from './engine/fx.ts';
import { giftSeal, scanGiftPictureCode } from './engine/giftSeal.ts';
import {
  clearMouthFx,
  configurePack3dHooks,
  findMiniItem,
  initPack3d,
  kickMini,
  mountMiniPack,
  pack3d,
  packThumb,
  paintPackTextures,
  setPackGlowForTier,
  showPackFallback,
  unmountMiniPack,
  wakePack,
} from './engine/pack3d.ts';
import { clamp, formatNum, hashText, TAU } from './engine/prng.ts';
import {
  exportSaveJson,
  importSaveJson,
  type PendingCardDraw,
  resetAllSave,
  save,
  storeSave,
} from './engine/storage.ts';
import { drawCs2CardBack, mountProPortrait } from './render/cs2Diorama.ts';
import { paintCs2PackLabel } from './render/packArt.ts';
import { renderSharePoster } from './render/sharePoster.ts';

const byId = <T extends HTMLElement = HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const escapeHtml = (s: string): string =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const ICONS: Record<string, string> = {
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7-4.4-9.2-8.6C1.2 8.7 3.2 5 6.9 5c2.1 0 3.7 1.1 5.1 2.8C13.4 6.1 15 5 17.1 5c3.7 0 5.7 3.7 4.1 6.9-2.2 4.2-9.2 8.6-9.2 8.6z"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M5 8.5h14M9.5 13.5l2.5-2.5 2.5 2.5"/></svg>`,
  binder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="6" width="11" height="14.5" rx="1.8" transform="rotate(-7 9 13)"/><rect x="9.5" y="3.8" width="11" height="14.5" rx="1.8" transform="rotate(7 15 11)" fill="#161d34"/><path d="m15 8 .8 1.8 2 .3-1.4 1.4.3 2-1.7-.9-1.7.9.3-2-1.4-1.4 2-.3z"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 5.5H4.5c0 3 1.2 4.6 3.4 5M16.5 5.5h3c0 3-1.2 4.6-3.4 5"/><path d="M12 13.5V17M8.5 20h7M9.5 17h5v3h-5z"/></svg>`,
  market: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 9.5 1.6-5h12.8l1.6 5"/><path d="M4 9.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/></svg>`,
  gift: `<svg viewBox="0 0 24 24" fill="none"><rect x="4" y="10" width="16" height="11" rx="2" fill="#e05a68"/><rect x="2.5" y="7.5" width="19" height="4.2" rx="1.2" fill="#f08278"/><path d="M10.2 7.5h3.6V21h-3.6z" fill="#ffd86b"/></svg>`,
};

type ScreenName = 'home' | 'result' | 'binder' | 'trophy' | 'market';

let activeScreen: ScreenName = 'home';
let resultSource: 'home' | 'binder' | 'batch' | 'gift' | 'market' = 'home';
let tearProgress = 0;
let tearFrame = 0;
let opening = false;
let batchOpening = false;
let batchTimer = 0;
let batchCue: SoundCue | null = null;
let clickBlocked = false;
let pendingSoulName = '';

interface GripState {
  id: number;
  x: number;
  y: number;
  start: number;
  control: HTMLElement;
  active: boolean;
  travel: number;
}
let grip: GripState | null = null;

let revealQueue: PullCommitOutcome[] = [];
let revealTotal = 1;
let viewedCard: ResolvedProCard | null = null;
let viewedOutcome: PullCommitOutcome | null = null;
let revealTimers: number[] = [];
let levelBeforePack = save.level.lv;

let binderFavoritesOnly = false;
let binderTierFilter: number | null = null;
let binderPage = 0;
const BINDER_PAGE_SIZE = 16;

let marketInterval = 0;
let bannerQueue: { name: string; goalText: string; grade: number }[] = [];
let bannerBusy = false;

// DOM refs
const frameEl = byId('frame');
const mainViewport = byId('mainViewport');
const stageDom = byId('stage');
const packWrap = byId('packWrap');
const pouch = byId('pouch');
const ribbons = byId<HTMLCanvasElement>('ribbons');
const pack3dCanvas = byId<HTMLCanvasElement>('pack3d');
const baseBatchButton = byId<HTMLButtonElement>('baseBatchButton');
const tray = byId('tray');
const trayWrap = byId('trayWrap');
const cardStage = byId('cardStage');
const cardEl = byId('personCard');
const cardStack = byId('cardStack');
const ctaRow = byId('ctaRow');
const dimEl = byId('dim');
const urSplash = byId('urSplash');
const raysEl = byId('rays');
const beatEl = byId('beat');
const dialog = byId<HTMLDialogElement>('dialog');
const levelDialog = byId('levelDialog');
const levelRow = byId('levelRow');
const levelBar = byId('levelBar');
const levelNum = byId('levelNum');
const levelChest = byId<HTMLButtonElement>('levelChest');
const chestBadge = byId('chestBadge');

const views: Record<ScreenName, HTMLElement> = {
  home: byId('homeView'),
  result: byId('resultView'),
  binder: byId('binderView'),
  trophy: byId('trophyView'),
  market: byId('marketView'),
};

/* ---------- Setup Static Icons & Textures ---------- */
function initStaticDecor(): void {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => {
    const k = el.dataset.icon!;
    if (ICONS[k]) el.innerHTML = ICONS[k];
  });
  document.querySelectorAll<HTMLElement>('[data-entry]').forEach(el => {
    const k = el.dataset.entry!;
    if (ICONS[k]) el.innerHTML = ICONS[k];
  });
  byId('favoriteButton').innerHTML = ICONS.heart;
  levelBar.innerHTML = '<i></i>'.repeat(LEVEL_CELLS);
  document.documentElement.style.setProperty('--desk-tex', `url(${generateSurfaceNoise(0.5)})`);

  // Build tier filter buttons in Binder
  byId('tierFilter').innerHTML = RARITIES.map(
    (r, idx) => `<button type="button" class="rarity ${r.key}" data-tier="${idx}" aria-pressed="false">${r.key}</button>`
  ).join('');

  // Prepare CS2 Card Back texture
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 480;
  backCanvas.height = 930;
  drawCs2CardBack(backCanvas);
  cardStage.style.setProperty('--card-back-art', `url(${backCanvas.toDataURL()})`);
}

function updateSoundButton(): void {
  const on = isSoundEnabled();
  const btn = byId('soundButton');
  btn.innerHTML = on ? ICONS.soundOn : ICONS.soundOff;
  btn.title = on ? '点击静音' : '点击开启音效';
}

function updateTopCounters(): void {
  byId('scrapCount').textContent = formatNum(save.scraps);
  const marketScrap = document.getElementById('marketScrapNum');
  if (marketScrap) marketScrap.textContent = formatNum(save.scraps);
  byId('homeCount').innerHTML = `已收录 <strong>${save.keys.length}</strong> / ${PRO_CARDS.length} · 累计开包 <strong>${formatNum(save.draws)}</strong>`;
}

function updateLevelUI(): void {
  levelNum.textContent = `${save.level.lv} 级`;
  const cells = [...levelBar.children] as HTMLElement[];
  cells.forEach((c, idx) => {
    c.classList.toggle('on', idx < save.level.charge);
  });
  const chests = save.chests ?? 0;
  levelChest.classList.toggle('has', chests > 0);
  chestBadge.hidden = chests <= 0;
  chestBadge.textContent = String(chests);
}

function showScreen(target: ScreenName): void {
  activeScreen = target;
  document.body.dataset.screen = target;
  (Object.keys(views) as ScreenName[]).forEach(k => {
    views[k].hidden = k !== target;
  });
  const navMap: Partial<Record<ScreenName, string>> = {
    home: 'homeButton',
    binder: 'binderButton',
    trophy: 'trophyButton',
    market: 'marketButton',
  };
  document.querySelectorAll('.home-entries .entry').forEach(btn => {
    const sel = btn.id === navMap[target];
    btn.classList.toggle('selected', sel);
    if (sel) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  mainViewport.scrollTop = 0;
  if (target === 'home') {
    wakePack();
    kickMini();
  }
}

/* ---------- Dialog Helper ---------- */
function openModal(title: string, html: string): void {
  byId('dialogTitle').textContent = title;
  byId('dialogBody').innerHTML = html;
  if (!dialog.open) {
    dialog.showModal();
    sfx('sheet');
  }
  dialog.scrollTop = 0;
}

byId('dialogCloseBtn').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
    dialog.close();
  }
});

/* ---------- Pack Ownership, Tray & Pending Pre-Draw ---------- */
function ownedPackKeys(): string[] {
  const keys = Object.keys(save.packs).filter(k => (save.packs[k] ?? 0) > 0);
  return keys.includes('base:1') ? ['base:1', ...keys.filter(k => k !== 'base:1')] : keys;
}

function hasCurrentPack(): boolean {
  return (save.packs[save.currentPack] ?? 0) > 0;
}

function canBatchOpenBase(): boolean {
  return save.currentPack === 'base:1' && (save.packs['base:1'] ?? 0) >= 2;
}

function updatePackCaptionAndPile(): void {
  const count = save.packs[save.currentPack] ?? 0;
  const { kind, count: cardsPerPack } = parsePackKey(save.currentPack);
  byId('pileCount').textContent = `×${count}`;
  stageDom.classList.toggle('no-packs', count < 1);
  byId('currentPackCaption').textContent =
    count > 0
      ? `${kind.name}（每包 ${cardsPerPack} 张）· ${kind.subtitle}`
      : '当前胶囊已开完 · 请前往下方「市场」免费领取补给！';
  baseBatchButton.hidden = !canBatchOpenBase();
}

function renderTray(): void {
  const others = ownedPackKeys().filter(k => k !== save.currentPack);
  const wanted = new Set(others);
  const existing = new Map<string, HTMLElement>();
  [...tray.children].forEach(el => {
    const slot = el as HTMLElement;
    if (slot.dataset.pack) existing.set(slot.dataset.pack, slot);
  });

  trayWrap.classList.toggle('tray-none', others.length === 0);

  for (const [k, slot] of existing) {
    if (!wanted.has(k)) {
      unmountMiniPack(slot.querySelector('canvas'));
      slot.remove();
      existing.delete(k);
    }
  }

  others.forEach((key, idx) => {
    let slot = existing.get(key);
    const { kind, count } = parsePackKey(key);
    if (!slot) {
      slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'tray-pack';
      slot.dataset.pack = key;
      slot.title = `${kind.name} (${count}张)`;
      slot.innerHTML = `<span class="tray-art"><canvas data-mini="${key}" aria-hidden="true"></canvas></span><b class="tray-count"></b>`;
      tray.insertBefore(slot, tray.children[idx] || null);
      mountMiniPack(slot.querySelector('canvas')!, key, idx * 1.6, idx % 2 ? 0.06 : -0.06);
    } else if (tray.children[idx] !== slot) {
      tray.insertBefore(slot, tray.children[idx] || null);
    }
    slot.querySelector('.tray-count')!.textContent = `×${save.packs[key] ?? 0}`;
  });

  updatePackCaptionAndPile();
  kickMini();
}

function syncCurrentPack(): void {
  if (!hasCurrentPack()) {
    const next = ownedPackKeys()[0] ?? 'base:1';
    if (next !== save.currentPack) {
      save.currentPack = next;
      storeSave();
    }
  }
  if (pack3d.packKey !== save.currentPack) {
    pack3d.packKey = save.currentPack;
    paintPackTextures();
    wakePack();
  }
  renderTray();
}

function parkCurrentPending(): void {
  if (!save.pending) return;
  save.parked[save.pending.pack] = save.pending;
  save.pending = null;
}

function currentGlowTier(): number {
  if (!save.pending) return 0;
  return Math.max(save.pending.first.tier, ...save.pending.rest.map(r => r.tier));
}

function ensurePendingPack(): void {
  if (save.pending && save.pending.pack !== save.currentPack) {
    parkCurrentPending();
  }
  if (save.pending) {
    const tier = currentGlowTier();
    packWrap.dataset.tier = String(tier);
    setPackGlowForTier(tier);
    return;
  }
  const parked = save.parked[save.currentPack];
  if (parked) {
    delete save.parked[save.currentPack];
    save.pending = parked;
    const tier = currentGlowTier();
    packWrap.dataset.tier = String(tier);
    setPackGlowForTier(tier);
    storeSave();
    return;
  }

  const { kind, count } = parsePackKey(save.currentPack);
  if (kind.interactiveSoul && !pendingSoulName) {
    packWrap.dataset.tier = '3';
    setPackGlowForTier(3);
    return;
  }
  let first: PendingCardDraw;
  const rest: PendingCardDraw[] = [];
  if (kind.interactiveSoul) {
    first = drawSoulMatch(pendingSoulName);
  } else {
    const usedInPack = new Set<string>();
    first = drawSingleCard(save.currentPack, save.level.lv, usedInPack);
    usedInPack.add(first.key);
    for (let i = 1; i < count; i++) {
      const next = drawSingleCard(save.currentPack, save.level.lv, usedInPack);
      usedInPack.add(next.key);
      rest.push(next);
    }
  }
  save.pending = { pack: save.currentPack, first, rest };
  const tier = currentGlowTier();
  packWrap.dataset.tier = String(tier);
  setPackGlowForTier(tier);
  storeSave();
}

function promptSoulNameIfNeeded(): boolean {
  const { kind } = parsePackKey(save.currentPack);
  if (!kind.interactiveSoul) return false;
  if (save.pending?.first.soulName || pendingSoulName) return false;
  openModal(
    '本命职业哥测试包',
    `<p>输入你的常用游戏 ID（或昵称），通过确定性哈希为你匹配灵魂契合度最高的真实 CS 职业选手！</p>
     <input class="gift-input" id="soulNameInput" maxlength="20" autocomplete="off" placeholder="输入你的游戏 ID，如 s1mple / 夜神" style="margin-top:10px" />
     <div class="share-actions"><button type="button" class="claim" id="confirmSoulBtn">锁定 ID 并撕开胶囊</button></div>`
  );
  const input = byId<HTMLInputElement>('soulNameInput');
  setTimeout(() => input.focus(), 50);
  const submitSoul = () => {
    const val = input.value.trim();
    if (!val) {
      input.focus();
      return;
    }
    pendingSoulName = val;
    save.pending = null;
    dialog.close();
    sfx('claim');
    ensurePendingPack();
    setTimeout(() => triggerAutoTear(), 80);
  };
  byId('confirmSoulBtn').onclick = submitSoul;
  input.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      submitSoul();
    }
  });
  return true;
}

/* ---------- Tearing Physics & Interaction ---------- */
function setTearVisual(val: number): void {
  tearProgress = clamp(val, 0, 1);
  packWrap.style.setProperty('--tear', `${(tearProgress * 100).toFixed(2)}%`);
  packWrap.style.setProperty('--shine', Math.min(1, tearProgress * 3).toFixed(3));
  packWrap.classList.toggle('torn', tearProgress > 0.02);
  wakePack();
}

function tearSparkPoint(): [number, number] {
  const r = pouch.getBoundingClientRect();
  return [r.left + r.width * (0.06 + tearProgress * 0.9), r.top + r.height * 0.13];
}

function cancelTearAnim(): void {
  if (tearFrame) cancelAnimationFrame(tearFrame);
  tearFrame = 0;
}

function springTearBack(): void {
  cancelTearAnim();
  if (tearProgress === 0 || reducedMotion.matches) {
    setTearVisual(0);
    return;
  }
  const start = performance.now();
  const dist = tearProgress;
  const freq = 16;
  const step = (now: number) => {
    const dt = Math.max(0, (now - start) / 1000);
    const left = dist * (1 + freq * dt) * Math.exp(-freq * dt);
    if (left < 0.002 || dt > 0.55) {
      tearFrame = 0;
      setTearVisual(0);
      return;
    }
    setTearVisual(left);
    tearFrame = requestAnimationFrame(step);
  };
  tearFrame = requestAnimationFrame(step);
}

function dismissTearGuide(): void {
  if (!save.guideSeen) {
    save.guideSeen = true;
    packWrap.classList.add('has-interacted');
    storeSave();
  }
}

function clearGripState(): void {
  if (!grip) return;
  const { control, id } = grip;
  grip = null;
  tearStop();
  control.classList.remove('dragging');
  packWrap.classList.remove('gripped');
  if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
}

pouch.addEventListener('pointerdown', e => {
  if (opening || dialog.open || !levelDialog.hidden || activeScreen !== 'home' || grip || e.button !== 0 || !e.isPrimary) return;
  if (!hasCurrentPack()) {
    showMarketScreen();
    return;
  }
  if (promptSoulNameIfNeeded()) {
    clickBlocked = true;
    return;
  }
  cancelTearAnim();
  clickBlocked = false;
  dismissTearGuide();
  const width = pouch.getBoundingClientRect().width;
  grip = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    start: tearProgress,
    control: pouch,
    active: false,
    travel: clamp(width * 0.56, 76, 145),
  };
  pouch.setPointerCapture(e.pointerId);
  pouch.classList.add('dragging');
  packWrap.classList.add('gripped');
  wakePack();
  initAudio();
});

pouch.addEventListener('pointermove', e => {
  if (grip?.id !== e.pointerId || opening) return;
  const dx = e.clientX - grip.x;
  const dy = e.clientY - grip.y;
  if (Math.hypot(dx, dy) >= 7) clickBlocked = true;
  if (!grip.active) {
    if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 0.58) return;
    if (dx < 0 && grip.start === 0) return;
    grip.active = true;
    ensurePendingPack();
    tearStart();
  }
  const dist = grip.start * grip.travel + e.clientX - grip.x;
  const val = dist >= grip.travel - 3 ? 1 : clamp(dist / grip.travel, 0, 1);
  const delta = val - tearProgress;
  tearDrive(Math.abs(delta), val);
  if (delta > 0.004) {
    const [sx, sy] = tearSparkPoint();
    emitParticles(sx, sy, delta > 0.03 ? 3 : 1, {
      colors: TIER_COLORS[currentGlowTier()],
      angle: -Math.PI / 2.4,
      spread: 1.9,
      speed: [45, 220],
      life: [0.3, 0.7],
      size: [0.8, 2.1],
      gravity: 360,
    });
  }
  if (val >= 1) {
    cancelTearAnim();
    setTearVisual(1);
    clearGripState();
    completePackOpen();
    return;
  }
  setTearVisual(val);
});

function handleGripEnd(e: PointerEvent): void {
  if (grip?.id !== e.pointerId) return;
  const released = e.type === 'pointerup';
  const isTap = released && !grip.active && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 10;
  if (!isTap) clickBlocked = true;
  clearGripState();
  if (tearProgress >= 1) {
    cancelTearAnim();
    completePackOpen();
  } else if (isTap || (released && tearProgress >= 0.45)) {
    clickBlocked = false;
    triggerAutoTear();
  } else {
    springTearBack();
  }
}

pouch.addEventListener('pointerup', handleGripEnd);
pouch.addEventListener('pointercancel', handleGripEnd);
pouch.addEventListener('lostpointercapture', handleGripEnd);
pouch.addEventListener('click', e => {
  if (e.detail > 0 && clickBlocked) return;
  if (!hasCurrentPack()) {
    showMarketScreen();
    return;
  }
  triggerAutoTear();
});

function triggerAutoTear(): void {
  if (opening || grip || dialog.open || !levelDialog.hidden || activeScreen !== 'home' || !hasCurrentPack()) return;
  if (promptSoulNameIfNeeded()) return;
  dismissTearGuide();
  cancelTearAnim();
  ensurePendingPack();
  sfx('tear');
  opening = true;
  const from = tearProgress;
  const started = performance.now();
  const duration = (reducedMotion.matches ? 220 : 680) * (1 - from);
  let sparkAt = 0;

  const anim = (now: number) => {
    const lin = duration > 0 ? clamp((now - started) / duration, 0, 1) : 1;
    const eased = lin < 0.5 ? 2 * lin * lin : 1 - Math.pow(-2 * lin + 2, 2) / 2;
    setTearVisual(from + (1 - from) * eased);
    if (now - sparkAt > 28) {
      sparkAt = now;
      const [sx, sy] = tearSparkPoint();
      emitParticles(sx, sy, 2, {
        colors: TIER_COLORS[currentGlowTier()],
        angle: -Math.PI / 2.4,
        spread: 1.9,
        speed: [50, 240],
        life: [0.3, 0.7],
        size: [0.8, 2.1],
        gravity: 360,
      });
    }
    if (lin < 1) {
      tearFrame = requestAnimationFrame(anim);
      return;
    }
    tearFrame = 0;
    opening = false;
    completePackOpen();
  };
  tearFrame = requestAnimationFrame(anim);
}

function consumePendingPack(): PullCommitOutcome {
  ensurePendingPack();
  const state = save.pending!;
  const packKey = state.pack;
  const { kindId } = parsePackKey(packKey);
  levelBeforePack = save.level.lv;

  save.draws += 1;
  pendingSoulName = '';
  const allDraws = [state.first, ...state.rest];
  const outcomes = allDraws.map(d => commitPulledCard(d, false));

  // Track pack kind & hot/dry streaks
  if (!save.trophy.kinds.includes(kindId)) save.trophy.kinds.push(kindId);
  if (allDraws.every(d => d.tier === 0)) {
    save.trophy.dry += 1;
    save.trophy.dryMax = Math.max(save.trophy.dryMax, save.trophy.dry);
    save.trophy.hot = 0;
  } else {
    save.trophy.hot += 1;
    save.trophy.hotMax = Math.max(save.trophy.hotMax, save.trophy.hot);
    save.trophy.dry = 0;
  }

  const tiers = allDraws.map(d => d.tier);
  updatePityAfterPack(tiers);
  tiers.forEach(gainCardExp);

  // Decrement pack inventory
  if (save.packs[packKey]) {
    save.packs[packKey] -= 1;
    if (save.packs[packKey] <= 0) {
      delete save.packs[packKey];
      save.currentPack = ownedPackKeys()[0] ?? 'base:1';
    }
  }
  save.pending = null;

  revealQueue = outcomes.slice(1);
  revealTotal = outcomes.length;
  storeSave();
  updateTopCounters();
  updateLevelUI();
  updateMarketBadge();
  return outcomes[0];
}

function completePackOpen(): void {
  if (opening || tearProgress < 1 || !hasCurrentPack()) return;
  opening = true;
  const firstOutcome = consumePendingPack();
  const rect = pouch.getBoundingClientRect();
  stageDom.classList.add('opening');
  pack3d.flyStart = performance.now();
  wakePack();

  const bestTier = Math.max(firstOutcome.draw.tier, ...revealQueue.map(o => o.draw.tier));
  burstFx(rect, bestTier);
  sfx('burst', bestTier);

  window.setTimeout(() => {
    stageDom.classList.remove('opening');
    pack3d.flyStart = 0;
    opening = false;
    setTearVisual(0);
    if (batchOpening) {
      presentBatchOutcome(firstOutcome);
    } else {
      presentCardResult(firstOutcome, 'home', true);
    }
  }, reducedMotion.matches ? 50 : 450);
}

/* ---------- Batch Base Pack Opening ---------- */
baseBatchButton.addEventListener('click', () => {
  if (batchOpening || opening || grip || dialog.open || !levelDialog.hidden || activeScreen !== 'home' || !canBatchOpenBase()) return;
  batchOpening = true;
  baseBatchButton.disabled = true;
  triggerAutoTear();
});

function stopBatchMode(): void {
  clearTimeout(batchTimer);
  batchTimer = 0;
  if (batchCue) {
    for (const s of batchCue.sources) {
      try { s.stop(); } catch {}
    }
    batchCue = null;
  }
  batchOpening = false;
  baseBatchButton.disabled = false;
  if (activeScreen === 'result') {
    ctaRow.classList.remove('waiting');
  }
}

function presentBatchOutcome(outcome: PullCommitOutcome): void {
  checkTrophies();
  batchOpening = (save.packs['base:1'] ?? 0) > 0 && save.currentPack === 'base:1';
  presentCardResult(outcome, 'batch', true);
  if (!batchOpening) {
    baseBatchButton.disabled = false;
    return;
  }
  const delay = outcome.draw.tier >= 3 ? 2800 : outcome.draw.tier === 2 ? 1500 : 680;
  clearTimeout(batchTimer);
  batchTimer = window.setTimeout(() => {
    if (!batchOpening || activeScreen !== 'result' || document.hidden) return;
    if (!hasCurrentPack() || save.currentPack !== 'base:1') {
      stopBatchMode();
      return;
    }
    const nextOutcome = consumePendingPack();
    presentBatchOutcome(nextOutcome);
  }, delay);
}

/* ---------- Tray Pack Selection ---------- */
tray.addEventListener('click', e => {
  const slot = (e.target as HTMLElement).closest<HTMLElement>('[data-pack]');
  if (!slot || opening || grip || tearProgress > 0) return;
  const nextKey = slot.dataset.pack!;
  if (!nextKey || nextKey === save.currentPack) return;
  sfx('flip');
  parkCurrentPending();
  save.currentPack = nextKey;
  storeSave();
  syncCurrentPack();
  ensurePendingPack();
});

/* ---------- Level Chest Opening ---------- */
levelChest.addEventListener('click', () => {
  const count = save.chests ?? 0;
  if (count < 1 || opening || grip || activeScreen !== 'home') return;
  const gained: string[] = [];
  for (let i = 0; i < count; i++) {
    const pk = rollChestPack();
    save.packs[pk] = (save.packs[pk] ?? 0) + 1;
    gained.push(pk);
  }
  save.chests = 0;
  storeSave();
  sfx('claim');
  const cr = levelChest.getBoundingClientRect();
  emitParticles(cr.left + cr.width / 2, cr.top + cr.height / 2, 36, {
    colors: TIER_COLORS[4],
    spread: TAU,
    speed: [80, 320],
    life: [0.6, 1.3],
    size: [1.5, 3.8],
    gravity: 220,
  });
  updateLevelUI();
  syncCurrentPack();

  // Summarize opened packs in modal
  const counts = new Map<string, number>();
  gained.forEach(k => counts.set(k, (counts.get(k) ?? 0) + 1));
  const itemsHtml = [...counts.entries()]
    .map(([k, n]) => {
      const { kind, count: c } = parsePackKey(k);
      return `<div class="scrap-item"><img src="${packThumb(k)}" alt="" /><div class="scrap-info"><strong>${kind.name} (${c}张)</strong><small>${kind.subtitle}</small></div><b style="color:#ffe28a">×${n}</b></div>`;
    })
    .join('');
  openModal('升级补给箱开启！', `<div class="scrap-pack-grid" style="grid-template-columns:1fr;margin-top:4px">${itemsHtml}</div>`);
});

/* ---------- Level Up Modal ---------- */
function checkShowLevelUpModal(): void {
  if (save.level.lv <= levelBeforePack || activeScreen !== 'home') return;
  const from = levelBeforePack;
  const to = save.level.lv;
  levelBeforePack = to;
  const before = levelWeights(from);
  const after = levelWeights(to);

  const splash = byId('levelSplash');
  splash.textContent = `LV.${to}`;
  splash.classList.remove('go');
  void splash.offsetWidth;
  splash.classList.add('go');
  sfx('levelParty');

  byId('levelDialogBody').innerHTML = `
    <p class="lu-title">俱乐部升级</p>
    <div class="lu-levels"><span class="lu-old">${from}</span><span style="color:#ffe28a">➔</span><span class="lu-new">${to}</span></div>
    <p style="margin:-8px 0 12px;font-size:12px;color:#ffd86b">🎁 获得 ${to - from} 个升级胶囊补给箱！高稀有度掉率提升：</p>
    <div class="lu-rows">
      ${RARITIES.map((r, i) => {
        const a = oddsPercentText(before, i);
        const b = oddsPercentText(after, i);
        const up = i >= 2 && a !== b;
        return `<div class="lu-row ${up ? 'up' : ''}"><span class="rarity ${r.key}">${r.key}</span><span>${a}</span><span>→</span><span class="lu-b">${b}</span></div>`;
      }).join('')}
    </div>
    <button type="button" class="lu-ok" id="levelOkBtn">收下奖励</button>
  `;
  levelDialog.hidden = false;
  byId('levelOkBtn').onclick = () => {
    sfx('tick');
    levelDialog.hidden = true;
  };
}

byId('levelInfo').addEventListener('click', () => {
  const weights = effectivePackWeights(save.currentPack, save.level.lv);
  const { kind } = parsePackKey(save.currentPack);
  openModal(
    `当前掉率 · ${kind.name}`,
    `<p style="margin-top:0;font-size:12px;color:#9aa7c7">俱乐部等级 Lv.${save.level.lv}（随开包升级持续提升高阶卡出率）</p>
     <div class="odds">
       ${RARITIES.map((r, i) => `<div class="odds-row"><span class="rarity ${r.key}">${r.key} · ${r.label}</span><b>${oddsPercentText(weights, i)}</b></div>`).join('')}
     </div>
     <p style="font-size:11.5px;color:#8f9bb8;margin-top:12px">💡 重复抽到同版本选手会自动累积分阶突破（<b>纸质 → 闪亮 → 全息 → 金标</b>）、刷新极品低磨损编号，并返还<b>贴纸残片</b>用于市场直签！</p>`
  );
});

/* ---------- Card Rendering, Radar & Reveal Ceremonies ---------- */
const RADAR_SLOPE = Math.sqrt(3) / 2;
const RADAR_DIRS: [number, number][] = [
  [0, -1],
  [RADAR_SLOPE, -0.5],
  [RADAR_SLOPE, 0.5],
  [0, 1],
  [-RADAR_SLOPE, 0.5],
  [-RADAR_SLOPE, -0.5],
];
const RADAR_LABEL_POS: [number, number][] = [
  [50, 6],
  [88, 30],
  [88, 70],
  [50, 94],
  [12, 70],
  [12, 30],
];

function buildRadarMarkup(card: ResolvedProCard): string {
  const cx = 120, cy = 71, R = 48;
  const ringPoly = (scale: number) =>
    RADAR_DIRS.map(([dx, dy]) => `${(cx + dx * R * scale).toFixed(1)},${(cy + dy * R * scale).toFixed(1)}`).join(' ');
  const axes = RADAR_DIRS.map(
    ([dx, dy]) => `<line class="radar-axis" x1="${cx}" y1="${cy}" x2="${(cx + dx * R).toFixed(1)}" y2="${(cy + dy * R).toFixed(1)}"/>`
  ).join('');

  const pts = card.attributes.map((attr, idx) => {
    const ratio = clamp((attr.score - 55) / 50, 0.14, 1.04);
    const [dx, dy] = RADAR_DIRS[idx];
    return [cx + dx * R * ratio, cy + dy * R * ratio, attr] as const;
  });

  const polyPoints = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const dots = pts
    .map(([x, y, a]) => `<circle class="radar-dot ${RARITIES[a.tier].key}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.8"/>`)
    .join('');

  const labels = card.attributes
    .map((a, idx) => {
      const [lx, ly] = RADAR_LABEL_POS[idx];
      const rk = RARITIES[a.tier].key;
      const chip = a.tier >= 2 ? `<span class="rarity ${rk}">${rk}</span>` : '';
      return `<button type="button" class="radar-label ${rk}" data-attribute="${idx}" style="--label-x:${lx}%;--label-y:${ly}%">
        <span>${a.name}</span>
        <span class="radar-readout"><b>${a.score}</b>${chip}</span>
      </button>`;
    })
    .join('');

  return `<div class="radar">
    <svg viewBox="0 0 240 142" aria-hidden="true">
      <polygon class="radar-grid" points="${ringPoly(0.35)}"/>
      <polygon class="radar-grid" points="${ringPoly(0.68)}"/>
      <polygon class="radar-grid" points="${ringPoly(1)}"/>
      ${axes}
      <polygon class="radar-shape" points="${polyPoints}"/>
      ${dots}
    </svg>
    ${labels}
  </div>`;
}

function renderCardStackVisual(total: number): void {
  const behind = total > 1 ? revealQueue.length : 0;
  cardStage.classList.toggle('with-stack', behind > 0);
  if (behind <= 0) {
    cardStage.style.removeProperty('--stack-overhang');
    cardStack.replaceChildren();
    return;
  }
  const stepX = Math.min(7, 24 / (total - 1));
  const stepY = Math.min(10, 34 / (total - 1));
  cardStage.style.setProperty('--stack-step-x', `${stepX}px`);
  cardStage.style.setProperty('--stack-step-y', `${stepY}px`);
  cardStage.style.setProperty('--stack-overhang', `${behind * stepY}px`);
  const sheets = Array.from({ length: behind }, (_, i) => {
    const d = document.createElement('div');
    d.className = 'stack-sheet';
    d.style.setProperty('--stack-depth', String(behind - i));
    return d;
  });
  cardStack.replaceChildren(...sheets);
}

function clearCeremonyEffects(): void {
  revealTimers.forEach(clearTimeout);
  revealTimers = [];
  clearTransientFx();
  dimEl.style.opacity = '0';
  urSplash.classList.remove('go');
  raysEl.classList.remove('go');
  beatEl.classList.remove('go');
  cardEl.classList.remove('foil', 'dissolve');
}

function runCardCeremony(card: ResolvedProCard, starUpgraded: boolean): void {
  const tier = card.tier;
  const colors = TIER_COLORS[tier];
  const at = (ms: number, fn: () => void) => revealTimers.push(window.setTimeout(fn, ms));

  const readyDelay = [350, 750, 1400, 2600, 4200][tier] ?? 500;
  ctaRow.classList.add('waiting');
  at(readyDelay, () => {
    ctaRow.classList.remove('waiting');
    if (resultSource !== 'batch' && !revealQueue.length) checkTrophies();
  });

  const revealCardFace = () => {
    cardStage.classList.add('lit');
    cardEl.classList.remove('hold');
    cardEl.classList.add(`reveal-${tier}`);
    if (starUpgraded) at(320, () => sfx('starUp'));
  };

  const big = Math.max(innerWidth, innerHeight);
  if (tier === 0) {
    revealCardFace();
    sfx('reveal', 0);
    return;
  }
  if (tier === 1) {
    revealCardFace();
    sfx('flip');
    at(520, () => {
      sfx('reveal', 1);
      const r = cardEl.getBoundingClientRect();
      ripplesFx(r.left + r.width / 2, r.top + r.height / 2, colors, 2, big * 0.5, 1.5, 0.28);
      floatDots(r.left + r.width / 2, r.top + r.height / 2, 1, 22, r.width * 0.8);
    });
    return;
  }
  if (tier === 2) {
    dimEl.style.opacity = '0.5';
    sfx('swell', 2);
    bandFx(['#ffd6fc', '#d32ce6', '#7c148c', '#ffd6fc'], { duration: 1.5, thick: 0.42, amp: 16, alpha: 0.55 });
    at(550, () => {
      revealCardFace();
      sfx('flip');
    });
    at(1400, () => {
      sfx('reveal', 2);
      const r = cardEl.getBoundingClientRect();
      ripplesFx(r.left + r.width / 2, r.top + r.height / 2, colors, 4, big * 0.8, 1.9, 0.28);
      floatDots(r.left + r.width / 2, r.top + r.height / 2, 2, 55, r.width * 1.1);
    });
    at(3800, () => (dimEl.style.opacity = '0'));
    return;
  }
  if (tier === 3) {
    dimEl.style.opacity = '0.72';
    sfx('urIntro');
    bandFx(['#ffd4cc', '#ff625c', '#eb4b4b', '#ffd4cc'], { duration: 2.2, thick: 1.1, amp: 22, alpha: 0.8 });
    bubbleFx(innerWidth / 2, innerHeight + 10, 45, { colors, spreadX: innerWidth * 0.5, size: [4, 13], rise: [140, 300] });
    urSplash.querySelector('b')!.textContent = 'SSR';
    urSplash.className = 'ur-splash ssr';
    at(280, () => urSplash.classList.add('go'));
    at(1700, () => {
      revealCardFace();
      sfx('flip');
    });
    at(2700, () => {
      sfx('reveal', 3);
      const r = cardEl.getBoundingClientRect();
      ripplesFx(r.left + r.width / 2, r.top + r.height / 2, colors, 5, big * 0.95, 2.2, 0.25);
      floatDots(r.left + r.width / 2, r.top + r.height / 2, 3, 70, r.width * 1.3);
    });
    at(5600, () => (dimEl.style.opacity = '0'));
    return;
  }

  // UR Tier 4: Accelerating C4 Beep + Beat Pulses + Gold/Holo Foil Dissolve!
  dimEl.style.opacity = '0.88';
  sfx('urBuild');
  raysEl.classList.add('go');
  const cx = innerWidth / 2;
  const cy = innerHeight * 0.45;
  [0, 550, 1000, 1450].forEach((d, idx) =>
    at(d + 300, () => {
      ripplesFx(cx, cy, [colors[idx % colors.length]], 1, big * (0.35 + idx * 0.1), 0.85, 0);
      beatEl.classList.remove('go');
      void beatEl.offsetWidth;
      beatEl.classList.add('go');
    })
  );
  at(1850, () => {
    sfx('urDrop');
    urSplash.querySelector('b')!.textContent = 'UR';
    urSplash.className = 'ur-splash ur go';
    bandFx(colors, { duration: 2.6, thick: 1.35, amp: 24, alpha: 0.88 });
    bubbleFx(cx, innerHeight + 10, 50, { colors, spreadX: innerWidth * 0.52, size: [4, 15], rise: [150, 320] });
  });
  at(3100, () => {
    cardEl.classList.add('foil');
    revealCardFace();
  });
  at(3900, () => {
    sfx('urShimmer');
    cardEl.classList.add('dissolve');
    const r = cardEl.getBoundingClientRect();
    emitParticles(r.left + r.width / 2, r.top + r.height / 2, 65, {
      colors,
      spread: TAU,
      speed: [50, 220],
      life: [0.8, 1.6],
      size: [1.5, 3.6],
      gravity: -50,
    });
  });
  at(5000, () => {
    sfx('urLand');
    cardEl.classList.remove('foil', 'dissolve');
    const r = cardEl.getBoundingClientRect();
    ripplesFx(r.left + r.width / 2, r.top + r.height / 2, colors, 6, big * 1.05, 2.2, 0.22);
  });
  at(8200, () => {
    dimEl.style.opacity = '0';
    raysEl.classList.remove('go');
  });
}

function renderPullBanner(outcome: PullCommitOutcome | null): void {
  const banner = byId('pullOutcomeBanner');
  if (!outcome) {
    banner.hidden = true;
    return;
  }
  const parts: string[] = [];
  if (outcome.draw.soulName) {
    const [h1] = hashText(outcome.draw.soulName + outcome.draw.key);
    const syncPct = (91 + (h1 % 89) / 10).toFixed(1);
    parts.push(`<span class="po-star">🧬 ID「${escapeHtml(outcome.draw.soulName)}」灵魂契合度 ${syncPct}%</span>`);
  }
  if (outcome.isNew) {
    parts.push(`<span class="po-new">✨ 首次解锁新选手图鉴！</span>`);
  } else if (outcome.starUpgraded) {
    const craft = CRAFT_STARS[outcome.newStars - 1];
    parts.push(`<span class="po-star">🔥 贴纸工艺突破 → ${craft.badge}（全六维+${craft.attrBonus}）</span>`);
  } else {
    const nextReq = STAR_COPY_THRESHOLDS[outcome.draw.tier]?.find(r => r > outcome.copiesAfter);
    parts.push(
      `<span class="po-scrap">📦 第 ${outcome.copiesAfter} 张${nextReq ? `（距升星还差 ${nextReq - outcome.copiesAfter} 张）` : '（已满破★4）'}</span>`
    );
  }
  if (outcome.scrapsGained > 0) {
    parts.push(`<span class="po-scrap">◆ +${outcome.scrapsGained} 残片</span>`);
  }
  if (outcome.floatImproved) {
    parts.push(`<span class="po-float">🎯 刷新最佳磨损 ${outcome.wearNow.floatStr}！</span>`);
  } else if (outcome.isNew && (outcome.wearNow.isUltraLow || outcome.wearNow.isBlackSteel)) {
    parts.push(`<span class="po-float">💎 ${outcome.wearNow.label}编号 ${outcome.wearNow.floatStr}！</span>`);
  }
  banner.innerHTML = parts.join(' · ');
  banner.hidden = parts.length === 0;
}

function updateFavoriteUI(): void {
  if (!viewedCard) return;
  const active = save.favorites.includes(viewedCard.key);
  const btn = byId('favoriteButton');
  btn.setAttribute('aria-pressed', String(active));
}

function presentCardResult(
  outcomeOrCard: PullCommitOutcome | ResolvedProCard,
  source: typeof resultSource,
  animate: boolean
): void {
  clearCeremonyEffects();
  resultSource = source;

  let card: ResolvedProCard;
  let outcome: PullCommitOutcome | null = null;
  if ('draw' in outcomeOrCard) {
    outcome = outcomeOrCard;
    card = resolveProCard(outcome.draw.key, outcome.draw.floatBp);
  } else {
    card = outcomeOrCard;
  }
  viewedCard = card;
  viewedOutcome = outcome;

  renderPullBanner(outcome);
  showScreen('result');

  const rarity = RARITIES[card.tier];
  const team = TEAMS[card.def.team] ?? TEAMS.NaVi;
  const country = COUNTRY_INFO[card.def.country] ?? { name: card.def.country, flag: '🏳️' };
  const isGemFloat = card.wear.isUltraLow || card.wear.isBlackSteel || card.wear.shortCode === 'FN';

  cardStage.className = `card-stage ${rarity.key}`;
  renderCardStackVisual(source === 'home' ? revealTotal : 1);

  const perksHtml = card.def.perks
    .slice(0, 4)
    .map(p => {
      const pInfo = PERKS[p.id];
      const rk = RARITIES[p.tier].key;
      return `<button type="button" class="ability-tag ${rk}" data-perk="${p.id}" data-ptier="${p.tier}">
        <b>${rk}</b><span>${escapeHtml(pInfo?.name ?? p.id)}</span>
      </button>`;
    })
    .join('');

  cardEl.className = `card rarity-frame ${rarity.key} craft-${card.stars}${animate ? ' hold' : ''}`;
  cardEl.innerHTML = `
    <div class="card-body">
      <div class="foil-skin" aria-hidden="true"></div>
      <div class="card-inner">
        <div class="portrait">
          <canvas width="84" height="44" aria-hidden="true"></canvas>
          <div class="portrait-meta">
            <span class="craft-pill s${card.stars}" data-craft-info>${card.craft.badge}${card.nextCopies ? ` (${card.copies}/${card.nextCopies})` : ' MAX'}</span>
            <span class="rarity ${rarity.key}">${rarity.cs2Grade}</span>
          </div>
          <div class="portrait-bot-meta">
            <span class="team-chip" style="border-left:3px solid ${team.jerseyMain}">${card.def.year} · ${escapeHtml(team.name)}</span>
            <span class="float-chip ${isGemFloat ? 'gem' : ''}" data-wear-info>${card.wear.shortCode} ${card.wear.floatStr}</span>
          </div>
        </div>
        <div class="record">
          <div class="record-content">
            <div class="name-row">
              <span class="rarity ${rarity.key} name-grade">${rarity.key}</span>
              <h2>${country.flag} ${escapeHtml(card.def.ign)}</h2>
              <button type="button" class="card-score" data-score-info title="综合战力评分">${card.score}</button>
            </div>
            <p class="origin">${escapeHtml(card.def.realName)} · ${escapeHtml(card.def.eventTag)}</p>
            <dl class="life">
              <div><dt>Rating 2.1</dt><dd class="hi">${card.ratingStr}</dd></div>
              <div><dt>场上位置</dt><dd>${ROLE_LABELS[card.def.role].split(' ')[0]}</dd></div>
              <div><dt>时期年龄</dt><dd>${card.def.age} 岁</dd></div>
            </dl>
            <blockquote class="wish">「${escapeHtml(card.def.quote)}」</blockquote>
            <div class="attributes">${buildRadarMarkup(card)}</div>
            <div class="tags-heading">
              <span>招牌武器与战术词条</span>
              <span>${REGION_LABELS[card.def.region]} · ${ERA_LABELS[card.def.era]}</span>
            </div>
            <div class="tag-row">${perksHtml}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const portraitCanvas = cardEl.querySelector<HTMLCanvasElement>('.portrait canvas')!;
  mountProPortrait(portraitCanvas, card.def, card.stars);
  updateFavoriteUI();

  // Update Next / Back buttons
  byId('resultBack').style.visibility = source === 'home' && revealQueue.length > 0 ? 'hidden' : '';
  const multi = source === 'home' && revealTotal > 1;
  const progEl = byId('resultProgress');
  progEl.hidden = !multi;
  if (multi) {
    const shown = revealTotal - revealQueue.length;
    progEl.textContent = `${shown} / ${revealTotal}`;
    byId('againLabel').textContent = revealQueue.length ? '下一张选手' : '返回继续开包';
    byId('againDots').innerHTML = Array.from({ length: revealTotal }, (_, i) => `<i class="${i < shown ? 'on' : ''}"></i>`).join('');
  } else {
    byId('againLabel').textContent =
      source === 'binder' ? '返回图鉴' : source === 'market' ? '返回市场' : source === 'batch' ? '停止连抽并返回' : '继续开包';
    byId('againDots').innerHTML = '';
  }

  if (animate && !reducedMotion.matches) {
    if (source === 'batch' && card.tier <= 1) {
      cardStage.classList.add('lit');
      cardEl.classList.remove('hold');
      sfx('reveal', card.tier);
    } else {
      runCardCeremony(card, !!outcome?.starUpgraded);
    }
  } else {
    cardStage.classList.add('lit');
    cardEl.classList.remove('hold');
    ctaRow.classList.remove('waiting');
  }
}

/* ---------- 3D Card Tilt & Detail Clicks ---------- */
cardEl.addEventListener('pointermove', e => {
  if (mobileRender || reducedMotion.matches || e.pointerType === 'touch') return;
  const r = cardEl.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width - 0.5;
  const ny = (e.clientY - r.top) / r.height - 0.5;
  cardEl.classList.add('tilting');
  cardEl.style.setProperty('--ry', `${(nx * 16).toFixed(2)}deg`);
  cardEl.style.setProperty('--rx', `${(-ny * 13).toFixed(2)}deg`);
  cardEl.style.setProperty('--mx', `${(115 - nx * 120).toFixed(1)}%`);
});

cardEl.addEventListener('pointerleave', () => {
  cardEl.classList.remove('tilting');
  cardEl.style.removeProperty('--rx');
  cardEl.style.removeProperty('--ry');
});

cardEl.addEventListener('click', e => {
  if (!viewedCard) return;
  const target = e.target as HTMLElement;
  const perkBtn = target.closest<HTMLElement>('[data-perk]');
  if (perkBtn) {
    const perk = PERKS[perkBtn.dataset.perk!];
    const ptier = Number(perkBtn.dataset.ptier) || 0;
    const rk = RARITIES[ptier].key;
    if (perk) {
      openModal(
        perk.name,
        `<div class="rank-panel ${rk}">
          <span class="rarity ${rk}" style="margin-bottom:6px">${RARITIES[ptier].cs2Grade}词条</span>
          <strong>${escapeHtml(perk.name)}</strong>
          <small>代表场景：${escapeHtml(perk.scene)}</small>
        </div>
        <p>${escapeHtml(perk.desc)}</p>`
      );
    }
    return;
  }

  const attrBtn = target.closest<HTMLElement>('[data-attribute]');
  if (attrBtn) {
    const idx = Number(attrBtn.dataset.attribute);
    const a = viewedCard.attributes[idx];
    if (a) {
      const rk = RARITIES[a.tier].key;
      openModal(
        `${a.name} (${a.en})`,
        `<div class="rank-panel ${rk}">
          <span class="rarity ${rk}" style="margin-bottom:6px">${a.en} 评级</span>
          <strong>${a.score} 分</strong>
          <small>基础 ${viewedCard.def.attrs[idx]} + 贴纸工艺加成 +${viewedCard.craft.attrBonus}</small>
        </div>
        <p>${escapeHtml(a.desc)}</p>`
      );
    }
    return;
  }

  if (target.closest('[data-score-info]')) {
    const rk = RARITIES[viewedCard.tier].key;
    const bestWear = formatNum(viewedCard.copies);
    openModal(
      '选手综合战力 & 贴纸突破',
      `<div class="rank-panel ${rk}">
        <span class="rarity ${rk}" style="margin-bottom:6px">${RARITIES[viewedCard.tier].cs2Grade}</span>
        <strong>${viewedCard.score} 战力 · Rating ${viewedCard.ratingStr}</strong>
        <small>当前工艺：${viewedCard.craft.badge}（累计抽到 ${bestWear} 张）</small>
      </div>
      <p><b>最佳磨损编号：</b>${viewedCard.wear.floatStr}（${viewedCard.wear.label}）</p>
      <p><b>四阶工艺加成表：</b><br>
      ★1 纸质（初始） → ★★ 闪亮（六维+2） → ★★★ 全息（彩虹镭射膜 / 六维+5） → ★★★★ 冠军金标（纯金边框+Major舞台 / 六维+9）</p>`
    );
  }
});

function returnFromResult(): void {
  if (batchOpening) stopBatchMode();
  clearCeremonyEffects();
  if (resultSource === 'binder') {
    showBinderScreen();
    return;
  }
  if (resultSource === 'market') {
    showMarketScreen();
    return;
  }
  revealQueue = [];
  showScreen('home');
  syncCurrentPack();
  checkTrophies();
  checkShowLevelUpModal();
}

byId('againButton').addEventListener('click', () => {
  if (batchOpening) {
    stopBatchMode();
    returnFromResult();
    return;
  }
  if (revealQueue.length > 0) {
    sfx('flip');
    const next = revealQueue.shift()!;
    presentCardResult(next, 'home', true);
    return;
  }
  sfx('tick');
  returnFromResult();
});

byId('resultBack').addEventListener('click', () => {
  sfx('nav');
  returnFromResult();
});

byId('favoriteButton').addEventListener('click', () => {
  if (!viewedCard) return;
  const idx = save.favorites.indexOf(viewedCard.key);
  if (idx >= 0) {
    save.favorites.splice(idx, 1);
    sfx('unfav');
  } else {
    save.favorites.push(viewedCard.key);
    sfx('fav');
  }
  storeSave();
  updateFavoriteUI();
  checkTrophies();
});

/* ---------- Binder (Collection) View ---------- */
function renderBinderView(): void {
  const listEl = byId('binderList');
  const favoredSet = new Set(save.favorites);
  let keys = binderFavoritesOnly ? save.keys.filter(k => favoredSet.has(k)) : save.keys.slice();
  if (binderTierFilter !== null) {
    keys = keys.filter(k => (PRO_CARD_BY_KEY.get(k)?.tier ?? 0) === binderTierFilter);
  }

  const sortMode = Number(byId<HTMLSelectElement>('binderSort').value);
  const cards = keys.reverse().map(k => resolveProCard(k));
  if (sortMode === 1) cards.sort((a, b) => b.score - a.score || b.rating - a.rating);
  else if (sortMode === 2) cards.sort((a, b) => b.rating - a.rating || b.score - a.score);
  else if (sortMode === 3) cards.sort((a, b) => b.stars - a.stars || b.copies - a.copies || b.score - a.score);
  else if (sortMode === 4) cards.sort((a, b) => a.wear.floatBp - b.wear.floatBp);
  else if (sortMode === 5) cards.sort((a, b) => b.attributes[0].score - a.attributes[0].score);

  const pct = Math.round((save.keys.length / PRO_CARDS.length) * 100);
  byId('binderRatePill').textContent = `收集率 ${pct}%`;
  byId('binderCount').textContent = `已解锁 ${save.keys.length} / ${PRO_CARDS.length} 张真实职业选手卡 · 首发收藏 ${save.favorites.length} 张`;

  byId('allTab').setAttribute('aria-pressed', String(!binderFavoritesOnly));
  byId('favoritesTab').setAttribute('aria-pressed', String(binderFavoritesOnly));
  const tf = byId('tierFilter');
  tf.classList.toggle('active', binderTierFilter !== null);
  tf.querySelectorAll<HTMLElement>('button').forEach(b => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.tier) === binderTierFilter));
  });

  const totalPages = Math.max(1, Math.ceil(cards.length / BINDER_PAGE_SIZE));
  binderPage = Math.min(binderPage, totalPages - 1);
  const pager = byId('binderPager');
  pager.hidden = totalPages <= 1;
  pager.innerHTML = `
    <button type="button" data-bpage="-1" ${binderPage === 0 ? 'disabled' : ''}>◀</button>
    <span><b>${binderPage + 1}</b> / ${totalPages}</span>
    <button type="button" data-bpage="1" ${binderPage >= totalPages - 1 ? 'disabled' : ''}>▶</button>
  `;

  if (!cards.length) {
    listEl.innerHTML = `<p class="empty">${binderFavoritesOnly ? '暂无星标首发选手，在卡牌右上角点亮红心即可加入！' : '该稀有度下暂无已解锁选手，快去撕包吧！'}</p>`;
    return;
  }

  const slice = cards.slice(binderPage * BINDER_PAGE_SIZE, (binderPage + 1) * BINDER_PAGE_SIZE);
  listEl.innerHTML = slice
    .map(c => {
      const rk = RARITIES[c.tier].key;
      const team = TEAMS[c.def.team];
      const flag = COUNTRY_INFO[c.def.country]?.flag ?? '';
      const fav = favoredSet.has(c.key);
      return `<article class="binder-card rarity-frame ${rk} ${c.stars === 4 ? 'craft-4' : ''}">
        <button type="button" class="binder-open" data-open-card="${c.key}">
          <span class="thumb"><canvas width="84" height="44" aria-hidden="true"></canvas></span>
          <span class="binder-meta">
            <strong>${flag} ${escapeHtml(c.def.ign)} · <span style="color:var(--rd)">${c.ratingStr}</span></strong>
            <small>${c.def.year} ${team?.short ?? c.def.team} · ${c.wear.shortCode} ${c.wear.floatStr}</small>
          </span>
        </button>
        <div class="binder-top-badges">
          <span class="craft-pill s${c.stars}">${'★'.repeat(c.stars)}</span>
          <span class="rarity ${rk}">${rk} · ${c.score}</span>
        </div>
        <button type="button" class="binder-favorite" data-fav-card="${c.key}" aria-pressed="${fav}" aria-label="收藏">${ICONS.heart}</button>
      </article>`;
    })
    .join('');

  listEl.querySelectorAll<HTMLCanvasElement>('canvas').forEach((cv, i) => {
    mountProPortrait(cv, slice[i].def, slice[i].stars);
  });
}

function showBinderScreen(): void {
  renderBinderView();
  showScreen('binder');
}

byId('allTab').addEventListener('click', () => {
  sfx('tick');
  binderFavoritesOnly = false;
  binderPage = 0;
  renderBinderView();
});
byId('favoritesTab').addEventListener('click', () => {
  sfx('tick');
  binderFavoritesOnly = true;
  binderPage = 0;
  renderBinderView();
});
byId('binderSort').addEventListener('change', () => {
  sfx('tick');
  binderPage = 0;
  renderBinderView();
});
byId('tierFilter').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tier]');
  if (!b) return;
  const t = Number(b.dataset.tier);
  sfx('tick');
  binderTierFilter = binderTierFilter === t ? null : t;
  binderPage = 0;
  renderBinderView();
});
byId('binderPager').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-bpage]');
  if (!b || b.disabled) return;
  sfx('tick');
  binderPage += Number(b.dataset.bpage);
  renderBinderView();
  mainViewport.scrollTop = 0;
});
byId('binderList').addEventListener('click', e => {
  const favBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-fav-card]');
  if (favBtn) {
    const key = favBtn.dataset.favCard!;
    const idx = save.favorites.indexOf(key);
    if (idx >= 0) {
      save.favorites.splice(idx, 1);
      sfx('unfav');
    } else {
      save.favorites.push(key);
      sfx('fav');
    }
    storeSave();
    renderBinderView();
    return;
  }
  const openBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-open-card]');
  if (openBtn) {
    sfx('flip');
    presentCardResult(resolveProCard(openBtn.dataset.openCard!), 'binder', false);
  }
});

/* ---------- Trophies & Banner ---------- */
let cupUid = 0;
function buildCupSvg(grade: number): string {
  const g = clamp(grade, 0, TROPHY_GRADES.length - 1);
  const rainbow = g === 4;
  const id = 'tcup' + ++cupUid;
  const [fillA, strokeB] = TROPHY_GRADES[g];
  const defs = rainbow
    ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd700"/><stop offset=".35" stop-color="#ff4f9a"/><stop offset=".7" stop-color="#38b6ff"/><stop offset="1" stop-color="#ffd700"/></linearGradient></defs>`
    : '';
  const fill = rainbow ? `url(#${id})` : fillA;
  return `<svg class="cup" viewBox="0 0 32 32" aria-hidden="true">${defs}<path d="M9 7H5.5c0 4 1.6 6.4 4.6 6.9M23 7h3.5c0 4-1.6 6.4-4.6 6.9" fill="none" stroke="${strokeB}" stroke-width="2" stroke-linecap="round"/><path d="M9 5h14v7a7 7 0 0 1-14 0z" fill="${fill}" stroke="${strokeB}" stroke-width="1"/><path d="M14.2 18.5h3.6l.7 4.5h-5z" fill="${strokeB}"/><rect x="10" y="23" width="12" height="3.2" rx="1.2" fill="${fill}" stroke="${strokeB}" stroke-width="1"/></svg>`;
}

function computeTrophySnapshot(): TrophyStatsSnapshot {
  const tiers: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  let holoOrBetter = 0;
  let goldFoil = 0;
  let lowFloatFn = 0;
  let quadZeroFloat = 0;
  let majorChamps = 0;
  let cncsCards = 0;
  let awpers = 0;
  let igls = 0;
  const teams = new Set<string>();
  const eras = { '1.6': 0, GO_GOLDEN: 0, GO_MODERN: 0, CS2: 0 };

  for (const key of save.keys) {
    const def = PRO_CARD_BY_KEY.get(key);
    const rec = save.owned[key];
    if (!def || !rec) continue;
    tiers[def.tier]++;
    const stars = computeStarsForCopies(def.tier, rec.copies);
    if (stars >= 3) holoOrBetter++;
    if (stars === 4) goldFoil++;
    if (rec.bestFloatBp <= 700) lowFloatFn++;
    if (rec.bestFloatBp <= 50) quadZeroFloat++;
    if (def.majorChamp) majorChamps++;
    if (def.region === 'CN' || def.country === 'CN' || def.country === 'HK') cncsCards++;
    if (def.role === 'AWPer') awpers++;
    if (def.role === 'IGL') igls++;
    teams.add(def.team);
    eras[def.era]++;
  }

  return {
    draws: save.draws,
    uniqueCards: save.keys.length,
    level: save.level.lv,
    tiers,
    holoOrBetter,
    goldFoil,
    lowFloatFn,
    quadZeroFloat,
    majorChamps,
    cncsCards,
    awpers,
    igls,
    teamsCount: teams.size,
    erasMin: Math.min(eras['1.6'], eras.GO_GOLDEN, eras.GO_MODERN, eras.CS2),
    packKindsOpened: save.trophy.kinds.length,
    marketClaims: save.trophy.marketClaims,
    scrapBuys: save.trophy.scrapBuys,
    shares: save.trophy.shares,
    gifts: save.trophy.gifts,
    favorites: save.favorites.length,
    hotMax: save.trophy.hotMax,
    dryMax: save.trophy.dryMax,
    soulTests: Object.keys(save.soulRecords).length,
    totalReached: 0,
  };
}

function evaluateTrophyStates() {
  const snap = computeTrophySnapshot();
  const calc = (track: (typeof TROPHY_TRACKS)[number]) => {
    const val = track.value(snap);
    const reached = track.steps.filter(([goal]) => val >= goal).length;
    const done = reached >= track.steps.length;
    const stepIdx = Math.min(reached, track.steps.length - 1);
    const target = track.steps[stepIdx][0];
    const grade = reached > 0 ? track.steps[reached - 1][1] : 0;
    return { track, val, reached, done, target, grade, ratio: done ? 1 : Math.min(1, val / target) };
  };
  const baseTracks = TROPHY_TRACKS.filter(t => t.id !== 'total').map(calc);
  snap.totalReached = baseTracks.reduce((s, r) => s + r.reached, 0);
  const totalTrack = calc(TROPHY_TRACKS.find(t => t.id === 'total')!);
  return [...baseTracks, totalTrack];
}

function showNextTrophyBanner(): void {
  if (bannerBusy || !bannerQueue.length || batchOpening) return;
  const item = bannerQueue.shift()!;
  bannerBusy = true;
  const banner = byId('trophyBanner');
  banner.innerHTML = `${buildCupSvg(item.grade)}<span class="tb-text"><b>🏆 解锁奖杯 · ${item.name}</b><i>${item.goalText}</i></span>`;
  banner.hidden = false;
  void banner.offsetWidth;
  banner.classList.add('in');
  sfx('fav');
  setTimeout(() => {
    banner.classList.remove('in');
    setTimeout(() => {
      banner.hidden = true;
      bannerBusy = false;
      showNextTrophyBanner();
    }, 400);
  }, 2400);
}

function checkTrophies(quiet = false): void {
  const states = evaluateTrophyStates();
  let changed = false;
  for (const s of states) {
    const prev = save.trophy.seen[s.track.id] ?? 0;
    if (s.reached > prev) {
      save.trophy.seen[s.track.id] = s.reached;
      changed = true;
      if (!quiet) {
        for (let step = prev; step < s.reached; step++) {
          const grade = s.track.steps[step][1];
          gainCardExp(grade);
        }
        bannerQueue.push({
          name: s.track.name,
          goalText: s.track.goal(s.track.steps[s.reached - 1][0]),
          grade: s.grade,
        });
      }
    }
  }
  if (changed) {
    storeSave();
    updateLevelUI();
    showNextTrophyBanner();
  }
  if (activeScreen === 'trophy') renderTrophyView(states);
}

function renderTrophyView(states = evaluateTrophyStates()): void {
  const sorted = states.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.ratio - a.ratio);
  const got = states.reduce((s, r) => s + r.reached, 0);
  const all = states.reduce((s, r) => s + r.track.steps.length, 0);
  byId('trophyCount').innerHTML = `<b>${got}</b> / ${all}`;
  byId('trophyList').innerHTML = sorted
    .map(s => {
      const pips = s.track.steps.map((_, k) => `<i class="${k < s.reached ? 'on' : ''}"></i>`).join('');
      return `<div class="trophy-row ${s.reached ? '' : 'none'}">
        ${buildCupSvg(s.grade)}
        <div class="t-main">
          <div class="t-head"><b>${s.track.name}</b><span class="t-pips">${pips}</span></div>
          <div class="t-goal">${s.track.goal(s.target)}</div>
          ${s.done ? '' : `<div class="t-bar"><i style="width:${Math.round(s.ratio * 100)}%"></i></div>`}
        </div>
        <span class="t-num">${s.done ? '已满阶' : `${formatNum(Math.min(s.val, s.target))}/${formatNum(s.target)}`}</span>
      </div>`;
    })
    .join('');
}

byId('trophyBanner').addEventListener('click', () => {
  if (!opening) {
    checkTrophies();
    renderTrophyView();
    showScreen('trophy');
  }
});

/* ---------- Market & Scrap Direct Signing Shop ---------- */
function goldMilestoneNeed(): number {
  const claimedLv = save.market?.goldClaimLevel ?? 0;
  return (Math.floor(claimedLv / 10) + 1) * 10;
}

function basePackCooldownLeft(): number {
  return Math.max(0, (save.market?.baseAt ?? 0) + BASE_PACK_CD_MS - Date.now());
}

function updateMarketBadge(): void {
  const m = ensureMarketState();
  const goldReady = save.level.lv >= goldMilestoneNeed() ? 1 : 0;
  const baseReady = basePackCooldownLeft() === 0 ? 1 : 0;
  const shelfLeft = m.offers.length - m.claimed.length;
  const totalFree = goldReady + baseReady + shelfLeft;
  const btn = byId('marketButton');
  let badge = btn.querySelector<HTMLElement>('.entry-badge');
  if (!badge) {
    badge = document.createElement('i');
    badge.className = 'entry-badge';
    btn.querySelector('.entry-icon')!.appendChild(badge);
  }
  badge.textContent = String(totalFree);
  badge.hidden = totalFree <= 0;
}

function formatCountdown(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function tickMarketTimers(): void {
  const now = Date.now();
  const m = ensureMarketState(now);
  const grid = byId('marketGrid');
  if (grid.dataset.slot && grid.dataset.slot !== m.slot) {
    renderMarketView();
    return;
  }
  const slotEnd = (Math.floor(now / SHELF_INTERVAL_MS) + 1) * SHELF_INTERVAL_MS;
  byId('marketTimer').innerHTML = `货架刷新 <b>${formatCountdown(slotEnd - now)}</b>`;
  const cd = basePackCooldownLeft();
  const baseTimer = document.getElementById('baseTimer');
  if (baseTimer) {
    baseTimer.innerHTML = cd > 0 ? `补给冷却 <b>${formatCountdown(cd)}</b>` : '现可免费领取 5 包！';
  }
}

function renderMarketView(): void {
  const m = ensureMarketState();
  const freeBox = byId('marketFree');
  const baseBox = byId('baseOffer');
  const grid = byId('marketGrid');

  freeBox.querySelectorAll('canvas').forEach(unmountMiniPack);
  baseBox.querySelectorAll('canvas').forEach(unmountMiniPack);
  grid.querySelectorAll('canvas').forEach(unmountMiniPack);

  const needLv = goldMilestoneNeed();
  const goldLocked = save.level.lv < needLv;
  freeBox.innerHTML = `
    <div class="offer free ${goldLocked ? 'locked' : ''}">
      <div class="offer-pack"><canvas data-mini="majorGold:1" aria-hidden="true"></canvas></div>
      <div class="free-side">
        <div class="offer-name">Major 传奇金标胶囊</div>
        <p class="market-timer">${goldLocked ? `升至 <b>${needLv} 级</b> 免费解锁领取` : `已达 ${needLv} 级里程碑 · 必出 SSR/UR！`}</p>
        <button type="button" class="claim" id="claimGoldBtn" ${goldLocked ? 'disabled' : ''}>${goldLocked ? `${needLv}级解锁` : '免费领取 ×1'}</button>
      </div>
    </div>
  `;
  mountMiniPack(freeBox.querySelector('canvas')!, 'majorGold:1', 0.4, -0.05);

  const cdLeft = basePackCooldownLeft();
  baseBox.innerHTML = `
    <div class="offer free base ${cdLeft > 0 ? 'taken' : ''}">
      <div class="offer-pack"><canvas data-mini="base:1" aria-hidden="true"></canvas></div>
      <div class="free-side">
        <div class="offer-name">CS2 标准选手包 <span style="font-size:12px;color:#ffe28a">×${BASE_GIFT_COUNT}</span></div>
        <p class="market-timer" id="baseTimer"></p>
        <button type="button" class="claim" id="claimBaseBtn" ${cdLeft > 0 ? 'disabled' : ''}>${cdLeft > 0 ? '冷却中' : '免费领取 ×5'}</button>
      </div>
    </div>
  `;
  mountMiniPack(baseBox.querySelector('canvas')!, 'base:1', 1.1, 0.05);

  grid.dataset.slot = m.slot;
  grid.innerHTML = m.offers
    .map((pk, idx) => {
      const taken = m.claimed.includes(idx);
      const { kind, count } = parsePackKey(pk);
      return `<div class="offer shelf-${kind.shelf} ${taken ? 'taken' : ''}">
        <div class="offer-pack"><canvas data-mini="${pk}" aria-hidden="true"></canvas></div>
        <div class="offer-name">${kind.name} ×${count}</div>
        <button type="button" class="claim" data-shelf-idx="${idx}" ${taken ? 'disabled' : ''}>${taken ? '已领取' : '免费领'}</button>
      </div>`;
    })
    .join('');
  grid.querySelectorAll<HTMLCanvasElement>('[data-mini]').forEach((cv, i) => {
    mountMiniPack(cv, cv.dataset.mini!, i * 1.3, i % 2 ? 0.06 : -0.06);
  });

  // Scrap Pack Shop
  byId('marketScrapNum').textContent = formatNum(save.scraps);
  byId('scrapPackGrid').innerHTML = SCRAP_SHOP_PACKS.map(item => {
    const { kind, count } = parsePackKey(item.packKey);
    const canAfford = save.scraps >= item.cost;
    return `<div class="scrap-item">
      <img src="${packThumb(item.packKey)}" alt="" />
      <div class="scrap-info">
        <strong>${kind.name}${count > 1 ? ` ×${count}` : ''}</strong>
        <small>${item.tag}</small>
        <button type="button" class="scrap-buy-btn" data-buy-pack="${item.id}" ${canAfford ? '' : 'disabled'}>◆ ${item.cost} 兑换</button>
      </div>
    </div>`;
  }).join('');

  // Direct Pro Signing Showcase
  const signList = byId('directSignList');
  signList.innerHTML = m.featuredCards
    .map((cardKey, idx) => {
      const def = PRO_CARD_BY_KEY.get(cardKey) ?? PRO_CARDS[0];
      const rk = RARITIES[def.tier].key;
      const cost = DIRECT_SIGN_COSTS[def.tier] ?? 240;
      const bought = m.featuredBought.includes(idx);
      const ownedRec = save.owned[cardKey];
      const canAfford = !bought && save.scraps >= cost;
      const statusTxt = ownedRec
        ? `已持有 ${ownedRec.copies} 张 (${CRAFT_STARS[computeStarsForCopies(def.tier, ownedRec.copies) - 1].badge}) · 签约可升星`
        : '✨ 尚未收录 · 直接签约解锁图鉴';
      return `<div class="sign-row">
        <canvas width="84" height="44" data-sign-canvas="${cardKey}"></canvas>
        <div class="sign-meta">
          <strong><span class="rarity ${rk}">${rk}</span> ${escapeHtml(def.ign)} <span style="font-size:11px;color:#9aa7c7">${def.year} ${def.team}</span></strong>
          <small>${statusTxt}</small>
        </div>
        <button type="button" class="scrap-buy-btn" data-sign-idx="${idx}" ${canAfford ? '' : 'disabled'}>${bought ? '已签约' : `◆ ${cost}`}</button>
      </div>`;
    })
    .join('');

  signList.querySelectorAll<HTMLCanvasElement>('[data-sign-canvas]').forEach(cv => {
    const def = PRO_CARD_BY_KEY.get(cv.dataset.signCanvas!) ?? PRO_CARDS[0];
    mountProPortrait(cv, def, 3);
  });

  tickMarketTimers();
  updateMarketBadge();
}

function showMarketScreen(): void {
  renderMarketView();
  showScreen('market');
  clearInterval(marketInterval);
  marketInterval = window.setInterval(() => {
    if (activeScreen === 'market') tickMarketTimers();
    else clearInterval(marketInterval);
  }, 1000);
}

byId('marketView').addEventListener('click', e => {
  const target = e.target as HTMLElement;
  const m = ensureMarketState();

  if (target.closest('#claimGoldBtn')) {
    if (save.level.lv < goldMilestoneNeed()) return;
    m.goldClaimLevel = goldMilestoneNeed();
    save.packs['majorGold:1'] = (save.packs['majorGold:1'] ?? 0) + 1;
    save.trophy.marketClaims++;
    storeSave();
    sfx('claim');
    renderMarketView();
    return;
  }

  if (target.closest('#claimBaseBtn')) {
    if (basePackCooldownLeft() > 0) return;
    m.baseAt = Date.now();
    save.packs['base:1'] = (save.packs['base:1'] ?? 0) + BASE_GIFT_COUNT;
    save.trophy.marketClaims++;
    storeSave();
    sfx('claim');
    renderMarketView();
    return;
  }

  const shelfBtn = target.closest<HTMLButtonElement>('[data-shelf-idx]');
  if (shelfBtn && !shelfBtn.disabled) {
    const idx = Number(shelfBtn.dataset.shelfIdx);
    const pk = m.offers[idx];
    if (!pk || m.claimed.includes(idx)) return;
    m.claimed.push(idx);
    save.packs[pk] = (save.packs[pk] ?? 0) + 1;
    save.trophy.marketClaims++;
    storeSave();
    sfx('claim');
    renderMarketView();
    checkTrophies();
    return;
  }

  const buyPackBtn = target.closest<HTMLButtonElement>('[data-buy-pack]');
  if (buyPackBtn && !buyPackBtn.disabled) {
    const shopItem = SCRAP_SHOP_PACKS.find(x => x.id === buyPackBtn.dataset.buyPack);
    if (!shopItem || save.scraps < shopItem.cost) return;
    save.scraps -= shopItem.cost;
    save.packs[shopItem.packKey] = (save.packs[shopItem.packKey] ?? 0) + 1;
    save.currentPack = shopItem.packKey;
    save.trophy.scrapBuys++;
    storeSave();
    sfx('claim');
    updateTopCounters();
    renderMarketView();
    checkTrophies();
    return;
  }

  const signBtn = target.closest<HTMLButtonElement>('[data-sign-idx]');
  if (signBtn && !signBtn.disabled) {
    const idx = Number(signBtn.dataset.signIdx);
    const cardKey = m.featuredCards[idx];
    const def = PRO_CARD_BY_KEY.get(cardKey);
    if (!def || m.featuredBought.includes(idx)) return;
    const cost = DIRECT_SIGN_COSTS[def.tier] ?? 240;
    if (save.scraps < cost) return;
    save.scraps -= cost;
    m.featuredBought.push(idx);
    save.trophy.scrapBuys++;
    const outcome = commitPulledCard({ key: def.key, floatBp: rollFloatBp(), tier: def.tier }, false);
    gainCardExp(def.tier);
    storeSave();
    updateTopCounters();
    updateLevelUI();
    sfx('starUp');
    presentCardResult(outcome, 'market', true);
  }
});

/* ---------- Share Poster & Encrypted Gift Redemption ---------- */
let currentShareCanvas: HTMLCanvasElement | null = null;

byId('shareButton').addEventListener('click', () => {
  if (!viewedCard) return;
  if (viewedCard.gifted && viewedCard.copies === 1) {
    openModal('分享限制', '<p>通过他人分享码免费领取且未自己抽到的单卡暂不可二次生成分享码哦，快去开包抽出属于你的选手卡吧！</p>');
    return;
  }
  const code = giftSeal.encode(viewedCard.def.numericId, viewedCard.wear.floatBp, viewedCard.stars);
  currentShareCanvas = renderSharePoster(viewedCard, code);
  save.trophy.shares++;
  storeSave();
  checkTrophies();
  openModal(
    '选手分享卡码',
    `<p style="margin-top:0;font-size:12px;color:#9aa7c7;text-align:center">好友粘贴下方 25 位加密卡码或直接导入此海报图即可领取该选手！</p>
     <img class="share-picture" src="${currentShareCanvas.toDataURL('image/png')}" alt="分享海报" />
     <p class="share-code">${code}</p>
     <div class="share-actions">
       <button type="button" class="claim" id="downloadPosterBtn">保存海报图</button>
       <button type="button" class="claim" id="copyCodeBtn" data-code="${code}">复制卡码</button>
     </div>`
  );
  byId('copyCodeBtn').onclick = async () => {
    try {
      await navigator.clipboard.writeText(code);
      byId('copyCodeBtn').textContent = '已复制！';
    } catch {
      byId('copyCodeBtn').textContent = '请长按上方代码复制';
    }
  };
  byId('downloadPosterBtn').onclick = () => {
    if (!currentShareCanvas) return;
    const a = document.createElement('a');
    a.href = currentShareCanvas.toDataURL('image/png');
    a.download = `cs2-pro-${viewedCard!.def.ign}-${viewedCard!.def.year}.png`;
    a.click();
  };
});

const GIFT_DAILY_LIMIT = 3;
function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getGiftQuotaState() {
  const day = todayStr();
  if (save.giftDay?.day !== day) save.giftDay = { day, count: 0 };
  return save.giftDay;
}

byId('giftButton').addEventListener('click', () => {
  const q = getGiftQuotaState();
  openModal(
    '兑换好友选手分享码',
    `<p style="margin-top:0;font-size:12.5px">粘贴 25 位加密分享卡码，或导入带有矩阵防伪码的选手分享图：</p>
     <textarea class="gift-input" id="giftCodeInput" rows="2" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"></textarea>
     <div class="share-actions">
       <button type="button" class="claim" id="importGiftImgBtn">识别海报图</button>
       <button type="button" class="claim" id="redeemGiftBtn">立即领取</button>
     </div>
     <p style="text-align:center;font-size:11.5px;color:#9aa7c7;margin-top:10px">今日剩余领取额度：<b>${Math.max(0, GIFT_DAILY_LIMIT - q.count)} / ${GIFT_DAILY_LIMIT}</b></p>
     <p id="giftMsg" style="text-align:center;color:#ff6b7a;font-weight:700;min-height:1.4em"></p>
     <input type="file" id="giftFileInput" accept="image/*" hidden />`
  );

  const tryRedeem = (rawText: string) => {
    const msgEl = byId('giftMsg');
    const quota = getGiftQuotaState();
    if (quota.count >= GIFT_DAILY_LIMIT) {
      msgEl.textContent = '今日 3 次领卡额度已用完，明天再来吧！';
      return;
    }
    const decoded = giftSeal.decode(rawText);
    const def = decoded ? PRO_CARD_BY_NUMERIC_ID.get(decoded.cardNumericId) : undefined;
    if (!decoded || !def) {
      msgEl.textContent = '卡码无效或无法识别，请检查是否完整！';
      return;
    }
    quota.count += 1;
    save.trophy.gifts += 1;
    const outcome = commitPulledCard({ key: def.key, floatBp: decoded.floatBp, tier: def.tier }, true);
    gainCardExp(def.tier);
    storeSave();
    updateTopCounters();
    updateLevelUI();
    dialog.close();
    presentCardResult(outcome, 'gift', true);
  };

  byId('redeemGiftBtn').onclick = () => tryRedeem(byId<HTMLTextAreaElement>('giftCodeInput').value);
  const fileInput = byId<HTMLInputElement>('giftFileInput');
  byId('importGiftImgBtn').onclick = () => fileInput.click();
  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const found = scanGiftPictureCode(img);
      if (found) tryRedeem(found);
      else byId('giftMsg').textContent = '未能在图片中识别到防伪矩阵码！';
    };
    img.src = url;
  };
});

/* ---------- Settings, Rules & Save Backup ---------- */
byId('settingsButton').addEventListener('click', () => {
  openModal(
    '游戏说明与本地存档管理',
    `<p style="margin-top:0"><b>🎯 纯正 CS 职业选手开包图鉴</b><br>
     收录 CS 1.6、CS:GO 至 CS2 新纪元共 <b>${PRO_CARDS.length}</b> 张真实职业选手时期卡，支持<b>四阶贴纸全息/金标突破</b>与<b>独立 Float 磨损编号</b>。</p>
     <p><b>💾 本地存档备份（防清理浏览器缓存丢失）</b></p>
     <textarea class="gift-input" id="saveJsonBox" rows="3" style="font-size:11px;text-transform:none" placeholder="点击「导出存档」复制备份代码，或在此粘贴存档后点击「导入恢复」"></textarea>
     <div class="share-actions">
       <button type="button" class="claim" id="exportSaveBtn">导出复制存档</button>
       <button type="button" class="claim" id="importSaveBtn">导入恢复存档</button>
     </div>
     <div style="margin-top:14px;text-align:center">
       <button type="button" id="resetSaveBtn" style="font-size:11.5px;color:#ff6b7a;text-decoration:underline">重置清空本地进度（谨慎操作）</button>
     </div>
     <p id="saveStatusMsg" style="text-align:center;color:#58ff9a;font-size:12px"></p>`
  );

  const box = byId<HTMLTextAreaElement>('saveJsonBox');
  const status = byId('saveStatusMsg');
  byId('exportSaveBtn').onclick = async () => {
    const data = exportSaveJson();
    box.value = data;
    try {
      await navigator.clipboard.writeText(data);
      status.textContent = '存档代码已复制到剪贴板！';
    } catch {
      status.textContent = '存档已生成在上方文本框，请全选复制保存。';
    }
  };
  byId('importSaveBtn').onclick = () => {
    const raw = box.value.trim();
    if (!raw) {
      status.style.color = '#ff6b7a';
      status.textContent = '请先粘贴备份的存档 JSON 内容！';
      return;
    }
    if (importSaveJson(raw)) {
      location.reload();
    } else {
      status.style.color = '#ff6b7a';
      status.textContent = '存档格式校验失败！';
    }
  };
  byId('resetSaveBtn').onclick = () => {
    if (confirm('确定要清空所有已收集的选手卡与等级，重新从 1 级开始吗？')) {
      resetAllSave();
      location.reload();
    }
  };
});

/* ---------- Navigation Bar & Sound Toggle ---------- */
byId('homeButton').addEventListener('click', () => {
  if (opening || activeScreen === 'home') return;
  if (batchOpening) stopBatchMode();
  sfx('nav');
  clearCeremonyEffects();
  showScreen('home');
  syncCurrentPack();
});
byId('binderButton').addEventListener('click', () => {
  if (opening || activeScreen === 'binder') return;
  if (batchOpening) stopBatchMode();
  sfx('nav');
  showBinderScreen();
});
byId('trophyButton').addEventListener('click', () => {
  if (opening || activeScreen === 'trophy') return;
  if (batchOpening) stopBatchMode();
  sfx('nav');
  checkTrophies();
  renderTrophyView();
  showScreen('trophy');
});
byId('marketButton').addEventListener('click', () => {
  if (opening || activeScreen === 'market') return;
  if (batchOpening) stopBatchMode();
  sfx('nav');
  showMarketScreen();
});
byId('scrapButton').addEventListener('click', () => {
  if (opening) return;
  sfx('nav');
  showMarketScreen();
});
byId('soundButton').addEventListener('click', () => {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  save.sound = next;
  storeSave();
  updateSoundButton();
  if (next) sfx('tick');
});

/* ---------- Bootstrap Application ---------- */
function boot(): void {
  initStaticDecor();
  setSoundEnabled(save.sound);
  bindAudioLifecycle();
  updateSoundButton();

  initFxElements(byId<HTMLCanvasElement>('fx'), byId('flash'));
  configurePack3dHooks({
    painter: paintCs2PackLabel,
    getScreen: () => activeScreen,
    isBusy: () => !!grip || opening,
    getProgress: () => tearProgress,
    getGlowTier: currentGlowTier,
    stage: stageDom,
    pouch,
    ribbons,
  });

  pack3d.packKey = save.currentPack;
  if (!initPack3d(pack3dCanvas)) {
    showPackFallback();
  }
  packWrap.classList.toggle('has-interacted', save.guideSeen);

  window.addEventListener('resize', () => {
    sizeFx();
    wakePack();
    kickMini();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (grip) {
        clearGripState();
        setTearVisual(0);
      }
      clearTransientFx();
      clearMouthFx();
    } else if (activeScreen === 'home') {
      wakePack();
      kickMini();
    }
  });

  syncCurrentPack();
  if (hasCurrentPack() && !PACK_KINDS[parsePackKey(save.currentPack).kindId]?.interactiveSoul) {
    ensurePendingPack();
  }
  updateTopCounters();
  updateLevelUI();
  updateMarketBadge();
  checkTrophies(true);
  wakePack();
}

boot();
