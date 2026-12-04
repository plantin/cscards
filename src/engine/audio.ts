export interface SoundCue {
  sources: AudioScheduledSourceNode[];
  end: number;
  context: AudioContext | null;
  finished: Promise<Event> | null;
  visualFinished?: boolean;
  waiting?: boolean;
  quick?: boolean;
  unlisten?: (() => void) | null;
}

let AC: AudioContext | null = null;
let masterGain: GainNode | null = null;
let verbIn: ConvolverNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let tearNodes: { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
let audioEnabled = true;
let audioRebuildAfterReturn = false;
let trackedSound: SoundCue | null = null;
const voiceEnds: number[] = [];
const iosAudio = /iPhone|iPad|iPod/i.test(navigator.userAgent);

const NOTE: Record<string, number> = {
  D2: 73.42, E2: 82.41, A2: 110, D3: 146.83, E3: 164.81, G3: 196.0, A3: 220,
  C4: 261.63, D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392.0, A4: 440, B4: 493.88,
  Cs5: 554.37, D5: 587.33, E5: 659.25, Fs5: 739.99, G5: 783.99, A5: 880,
  Cs6: 1108.73, D6: 1174.66, E6: 1318.51, Fs6: 1479.98, A6: 1760, D7: 2349.32,
};

export function setSoundEnabled(on: boolean): void {
  audioEnabled = on;
  if (!on && AC) {
    AC.suspend().catch(() => {});
  }
}

export function isSoundEnabled(): boolean {
  return audioEnabled;
}

export function resetAudioContext(): void {
  const previous = AC;
  if (tearNodes) {
    try { tearNodes.src.stop(); } catch {}
    tearNodes = null;
  }
  AC = null;
  masterGain = null;
  verbIn = null;
  noiseBuf = null;
  voiceEnds.length = 0;
  if (previous && previous.state !== 'closed') {
    try { previous.close().catch(() => {}); } catch {}
  }
}

export function resumeAudioContext(): void {
  if (!audioEnabled || !AC || document.hidden || AC.state === 'closed' || AC.state === 'running') return;
  try { AC.resume().catch(() => {}); } catch {}
}

export function initAudio(): AudioContext | null {
  if (!audioEnabled || document.hidden) return null;
  if (AC?.state === 'closed') resetAudioContext();
  try {
    if (!AC) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      AC = new AudioCtor();
      const comp = AC.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 12;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.2;
      masterGain = AC.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(comp);
      comp.connect(AC.destination);

      const len = Math.floor(AC.sampleRate * 2.4);
      const ir = AC.createBuffer(2, len, AC.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.7) * (i < 400 ? i / 400 : 1);
        }
      }
      verbIn = AC.createConvolver();
      verbIn.buffer = ir;
      const wet = AC.createGain();
      wet.gain.value = 0.4;
      verbIn.connect(wet);
      wet.connect(masterGain);

      const n = AC.sampleRate * 2;
      noiseBuf = AC.createBuffer(1, n, AC.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) nd[i] = Math.random() * 2 - 1;
    }
    resumeAudioContext();
    return AC;
  } catch {
    return null;
  }
}

function routeAudio(node: AudioNode, wet: number): void {
  if (!AC || !masterGain || !verbIn) return;
  node.connect(masterGain);
  if (wet > 0) {
    const send = AC.createGain();
    send.gain.value = wet;
    node.connect(send);
    send.connect(verbIn);
  }
}

function shapeEnv(gain: GainNode, t: number, attack: number, decay: number, volume: number): void {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function voicesAt(t: number): number {
  while (voiceEnds.length && voiceEnds[0] < t) voiceEnds.shift();
  return voiceEnds.length;
}

function addVoice(end: number): void {
  let i = voiceEnds.length;
  while (i && voiceEnds[i - 1] > end) i--;
  voiceEnds.splice(i, 0, end);
}

function trackSoundEnd(source: AudioScheduledSourceNode, end: number): void {
  const cue = trackedSound;
  if (!cue || !AC) return;
  cue.sources.push(source);
  if (end <= cue.end) return;
  cue.end = end;
  cue.context = AC;
  cue.finished = new Promise(resolve => source.addEventListener('ended', resolve, { once: true }));
}

function bell(freq: number, t: number, decay: number, volume: number, wet = 0.55): void {
  if (!AC) return;
  const busy = voicesAt(t);
  if (busy >= 110 && volume < 0.06) return;
  const partials: [number, number][] = busy >= 60 ? [[1, 1]] : [[1, 1], [2.76, 0.26], [5.4, 0.1]];
  for (const [ratio, level] of partials) {
    if (freq * ratio > 15000 || volume * level < 0.003) continue;
    addVoice(t + decay + 0.1);
    const osc = AC.createOscillator();
    const gain = AC.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    shapeEnv(gain, t, 0.004, decay / Math.sqrt(ratio), volume * level);
    osc.connect(gain);
    routeAudio(gain, wet);
    osc.start(t);
    osc.stop(t + decay + 0.1);
    trackSoundEnd(osc, t + decay + 0.1);
  }
}

function pad(freqs: number[], t: number, duration: number, volume: number): void {
  if (!AC) return;
  const filter = AC.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1550;
  const gain = AC.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + duration * 0.3);
  gain.gain.linearRampToValueAtTime(0, t + duration);
  filter.connect(gain);
  routeAudio(gain, 0.68);
  for (const f of freqs) {
    for (const cents of [-7, 7]) {
      const osc = AC.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      osc.detune.value = cents;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + duration + 0.05);
      trackSoundEnd(osc, t + duration + 0.05);
    }
  }
}

function hiss(
  t: number,
  duration: number,
  volume: number,
  opts: { type?: BiquadFilterType; f0?: number; f1?: number; q?: number; attack?: number; wet?: number } = {}
): void {
  if (!AC || !noiseBuf) return;
  const { type = 'bandpass', f0 = 2000, f1 = f0, q = 1, attack = 0.008, wet = 0.12 } = opts;
  const src = AC.createBufferSource();
  const filter = AC.createBiquadFilter();
  const gain = AC.createGain();
  src.buffer = noiseBuf;
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(f0, t);
  filter.frequency.exponentialRampToValueAtTime(f1, t + duration);
  shapeEnv(gain, t, attack, Math.max(0.01, duration - attack), volume);
  src.connect(filter);
  filter.connect(gain);
  routeAudio(gain, wet);
  const offset = Math.random() * 1.2;
  src.start(t, offset, duration + 0.1);
  trackSoundEnd(src, t + Math.min(duration + 0.1, noiseBuf.duration - offset));
}

function thump(t: number, f0: number, f1: number, duration: number, volume: number): void {
  if (!AC || !masterGain) return;
  const osc = AC.createOscillator();
  const gain = AC.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + duration);
  shapeEnv(gain, t, 0.006, duration, volume);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t);
  osc.stop(t + duration + 0.1);
  trackSoundEnd(osc, t + duration + 0.1);
}

function tone(
  type: OscillatorType,
  f0: number,
  f1: number,
  t: number,
  duration: number,
  volume: number,
  wet = 0.2,
  attack = 0.01
): void {
  if (!AC) return;
  const osc = AC.createOscillator();
  const gain = AC.createGain();
  const filter = AC.createBiquadFilter();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + duration);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.max(f0, f1) * 3, t);
  shapeEnv(gain, t, attack, Math.max(0.02, duration - attack), volume);
  osc.connect(filter);
  filter.connect(gain);
  routeAudio(gain, wet);
  osc.start(t);
  osc.stop(t + duration + 0.1);
  trackSoundEnd(osc, t + duration + 0.1);
}

export function sfx(kind: string, tier = 0, cue: SoundCue | null = null): void {
  const previous = trackedSound;
  trackedSound = cue;
  try {
    playSoundEffect(kind, tier);
  } catch {
    // Ignore transient WebAudio errors
  } finally {
    trackedSound = previous;
  }
}

function playSoundEffect(kind: string, tier = 0): void {
  if (!initAudio() || !AC) return;
  const t = AC.currentTime + 0.015;
  const arp = (notes: string[], step: number, volume: number, decay: number) =>
    notes.forEach((n, i) => bell(NOTE[n], t + i * step, decay, volume * (1 - i * 0.04)));

  if (kind === 'tick') {
    // Crisp CS2 tactical metallic click
    bell(1860, t, 0.055, 0.05, 0.15);
    hiss(t, 0.025, 0.04, { type: 'highpass', f0: 5600 });
  } else if (kind === 'fav') {
    bell(NOTE.D6, t, 0.28, 0.07);
    bell(NOTE.A6, t + 0.08, 0.42, 0.075);
  } else if (kind === 'unfav') {
    bell(NOTE.A5, t, 0.16, 0.04, 0.3);
  } else if (kind === 'claim') {
    // Weapon rack lock + capsule drop
    thump(t, 190, 72, 0.2, 0.44);
    hiss(t, 0.18, 0.1, { f0: 1100, f1: 5800, q: 1.1 });
    bell(NOTE.A5, t + 0.05, 0.26, 0.11);
    bell(NOTE.D6, t + 0.13, 0.34, 0.11);
    bell(NOTE.Fs6, t + 0.21, 0.65, 0.12);
  } else if (kind === 'starUp') {
    // CS2 Sticker Craft Breakthrough! Metallic headshot dink + rising chord
    thump(t, 160, 52, 0.45, 0.55);
    bell(2480, t, 0.35, 0.11, 0.5);
    arp(['D5', 'Fs5', 'A5', 'D6', 'A6'], 0.065, 0.095, 1.1);
    hiss(t, 0.35, 0.08, { type: 'highpass', f0: 3500, f1: 9200, attack: 0.08 });
  } else if (kind === 'cell') {
    const step = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][tier % 10];
    bell(880 * Math.pow(2, step / 12), t, 0.22, 0.034);
    bell(1760 * Math.pow(2, step / 12), t, 0.12, 0.012);
  } else if (kind === 'levelParty') {
    thump(t, 140, 50, 0.4, 0.42);
    thump(t + 0.98, 150, 46, 0.6, 0.52);
    pad([NOTE.D4, NOTE.A4, NOTE.Fs5], t, 1, 0.045);
    pad([NOTE.A3, NOTE.E4, NOTE.Cs5], t + 0.5, 0.5, 0.04);
    pad([NOTE.D4, NOTE.A4, NOTE.D5, NOTE.Fs5], t + 0.98, 1.8, 0.055);
    ([
      ['A5', 0, 0.22], ['A5', 0.13, 0.22], ['D6', 0.26, 0.5],
      ['Fs6', 0.52, 0.24], ['E6', 0.65, 0.24], ['Fs6', 0.78, 0.3],
      ['A6', 0.98, 1.5], ['D7', 1.1, 1.6],
    ] as [string, number, number][]).forEach(([n, at, len], i) =>
      bell(NOTE[n], t + at, len, i >= 6 ? 0.1 : 0.085)
    );
  } else if (kind === 'levelUp') {
    thump(t, 150, 48, 0.5, 0.5);
    hiss(t, 0.5, 0.05, { type: 'highpass', f0: 1800, f1: 9000, attack: 0.3 });
    pad([NOTE.D4, NOTE.A4, NOTE.D5, NOTE.Fs5], t, 1.5, 0.05);
    ['D5', 'Fs5', 'A5', 'D6', 'Fs6', 'A6', 'D7'].forEach((n, i) =>
      bell(NOTE[n], t + i * 0.07, i === 6 ? 1.3 : 0.45, 0.085 - i * 0.004)
    );
  } else if (kind === 'sheet') {
    hiss(t, 0.12, 0.05, { type: 'lowpass', f0: 1100, f1: 350 });
    bell(NOTE.A5, t, 0.18, 0.03);
  } else if (kind === 'nav') {
    hiss(t, 0.11, 0.04, { f0: 850, f1: 2100, q: 0.8 });
  } else if (kind === 'tear') {
    hiss(t, 0.72, 0.2, { f0: 1200, f1: 3900, q: 1.15, attack: 0.04 });
    for (let i = 0; i < 24; i++) {
      hiss(t + Math.pow(i / 24, 0.85) * 0.7, 0.035, 0.1 + Math.random() * 0.12, {
        f0: 2600 + Math.random() * 4200,
        q: 3,
      });
    }
    thump(t, 175, 90, 0.12, 0.09);
  } else if (kind === 'burst') {
    thump(t, 130, 36, 0.55, 0.52);
    hiss(t, 0.5, 0.2, { type: 'highpass', f0: 450, f1: 7500, attack: 0.03, wet: 0.4 });
    hiss(t, 0.26, 0.18, { type: 'lowpass', f0: 3200, f1: 220 });
    for (let i = 0; i < 4 + tier * 3; i++) {
      bell(2200 + Math.random() * 3200, t + 0.04 + Math.random() * 0.4, 0.4, 0.02);
    }
  } else if (kind === 'flip') {
    hiss(t, 0.2, 0.08, { f0: 550, f1: 2300, q: 0.8, attack: 0.06 });
    hiss(t + 0.3, 0.2, 0.06, { f0: 2400, f1: 650, q: 0.8, attack: 0.04 });
  } else if (kind === 'bloop') {
    const f = [392, 466, 523, 587, 698][Math.floor(Math.random() * 5)] * (1 + tier * 0.05);
    tone('sine', f, f * 1.9, t, 0.16, 0.055, 0.4, 0.01);
  } else if (kind === 'swell') {
    hiss(t, 1.4, 0.07 + tier * 0.01, { type: 'bandpass', f0: 280, f1: 1900, q: 0.6, attack: 1, wet: 0.7 });
    pad([NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4], t, 1.8, 0.03);
  } else if (kind === 'urIntro') {
    // Covert Red alert + arena chord
    tone('square', 880, 880, t, 0.08, 0.05, 0.3, 0.005);
    tone('square', 880, 880, t + 0.18, 0.08, 0.05, 0.3, 0.005);
    hiss(t, 0.42, 0.22, { type: 'highpass', f0: 1500, f1: 9000, attack: 0.38, wet: 0.5 });
    thump(t + 0.36, 125, 38, 1.4, 0.38);
    pad([NOTE.D2, NOTE.A2, NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4, NOTE.A4], t + 0.36, 2.4, 0.052);
    const run = ['D5', 'E5', 'Fs5', 'A5', 'Cs6', 'D6', 'E6', 'Fs6', 'A6', 'D7'];
    run.forEach((n, i) => bell(NOTE[n], t + 0.62 + i * 0.052, 0.5, 0.042));
    run.slice().reverse().forEach((n, i) => bell(NOTE[n], t + 1.24 + i * 0.052, 0.5, 0.035));
  } else if (kind === 'urBuild') {
    // Accelerating CS2 C4 beep + Major Arena sub-bass kicks!
    const c4Times = [0, 0.55, 1.0, 1.35, 1.62, 1.82];
    c4Times.forEach((ct, idx) => {
      tone('sine', 2720, 2720, t + ct, 0.065, 0.06 + idx * 0.008, 0.25, 0.003);
    });
    const waves = [0, 0.75, 1.35, 1.8];
    const runs = [
      ['D4', 'Fs4', 'A4', 'D5'],
      ['Fs4', 'A4', 'D5', 'Fs5', 'A5'],
      ['A4', 'D5', 'Fs5', 'A5', 'D6', 'Fs6'],
      ['D5', 'Fs5', 'A5', 'D6', 'Fs6', 'A6', 'D7'],
    ];
    waves.forEach((w, k) => {
      hiss(t + w, 0.9, 0.1 + k * 0.05, { type: 'bandpass', f0: 300, f1: 2600 + k * 1200, q: 0.6, attack: 0.5, wet: 0.7 });
      thump(t + w + 0.45, 95 + k * 10, 40, 0.9, 0.38 + k * 0.18);
      pad([NOTE.D2 * (k > 1 ? 1 : 2), NOTE.A2, NOTE.D3, NOTE.Fs4].slice(0, 2 + k), t + w, 1.4, 0.03 + k * 0.012);
      runs[k].forEach((n, i) => bell(NOTE[n], t + w + 0.05 + i * (0.07 - k * 0.01), 0.9, 0.05 + k * 0.008, 0.8));
    });
    hiss(t, 2, 0.14, { type: 'highpass', f0: 800, f1: 9200, attack: 1.8, wet: 0.6 });
  } else if (kind === 'urDrop') {
    thump(t, 96, 28, 1.8, 1.5);
    thump(t + 0.02, 62, 26, 1.6, 0.95);
    hiss(t, 2.4, 0.28, { type: 'lowpass', f0: 9000, f1: 300, wet: 0.7 });
    pad([NOTE.D2, NOTE.A2, NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.Cs5, NOTE.E5], t, 6, 0.072);
    for (const n of ['D5', 'Fs5', 'A5', 'D6', 'Fs6', 'A6']) bell(NOTE[n], t, 3.2, 0.06, 0.9);
    const fall = ['D7', 'A6', 'Fs6', 'E6', 'D6', 'Cs6', 'A5', 'Fs5', 'E5', 'D5'];
    fall.forEach((n, i) => bell(NOTE[n], t + 0.15 + i * 0.06, 1.2, 0.045, 0.9));
    const up = ['D5', 'E5', 'Fs5', 'A5', 'Cs6', 'D6', 'E6', 'Fs6', 'A6', 'D7'];
    for (let wave = 0; wave < 4; wave++) {
      const at = t + 0.9 + wave * 0.95;
      hiss(at, 0.95, 0.07 + wave * 0.015, { type: 'bandpass', f0: 400, f1: 3600, q: 0.6, attack: 0.45, wet: 0.7 });
      up.forEach((n, i) => bell(NOTE[n], at + i * 0.045, 0.7, 0.034 + wave * 0.004, 0.85));
      thump(at + 0.42, 100, 42, 0.7, 0.35);
    }
  } else if (kind === 'urShimmer') {
    for (let i = 0; i < 40; i++) bell(3000 + Math.random() * 5000, t + Math.random() * 1.3, 0.25, 0.013, 0.9);
    hiss(t, 1.3, 0.08, { type: 'highpass', f0: 4000, f1: 9000, attack: 0.3, wet: 0.7 });
  } else if (kind === 'urLand') {
    thump(t, 115, 36, 1.2, 1);
    hiss(t, 1.6, 0.14, { type: 'highpass', f0: 6000, f1: 9500, attack: 0.01, wet: 0.8 });
    for (const n of ['D5', 'Fs5', 'A5', 'D6', 'A6']) bell(NOTE[n], t, 2.6, 0.048, 0.9);
    pad([NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.Cs5], t, 3.2, 0.045);
  } else if (kind === 'reveal') {
    if (tier === 0) {
      bell(NOTE.A5, t, 0.3, 0.055, 0.25);
      hiss(t, 0.05, 0.03, { type: 'highpass', f0: 4200 });
    } else if (tier === 1) {
      arp(['D5', 'Fs5', 'A5', 'D6'], 0.082, 0.08, 1.1);
    } else if (tier === 2) {
      thump(t, 110, 45, 0.5, 0.32);
      pad([NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4], t, 2.6, 0.04);
      arp(['D5', 'Fs5', 'A5', 'D6', 'Fs6', 'A6'], 0.07, 0.085, 1.5);
    } else {
      const grand = tier === 4;
      pad(
        grand
          ? [NOTE.D2, NOTE.D3, NOTE.A3, NOTE.D4, NOTE.E4, NOTE.Fs4, NOTE.A4, NOTE.Cs5]
          : [NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4, NOTE.A4],
        t,
        grand ? 5.2 : 3.6,
        0.046
      );
      arp(
        grand
          ? ['D5', 'E5', 'Fs5', 'A5', 'Cs6', 'D6', 'Fs6', 'A6', 'D7']
          : ['D5', 'Fs5', 'A5', 'Cs6', 'E6', 'A6'],
        grand ? 0.058 : 0.068,
        0.082,
        1.7
      );
      const chordAt = t + (grand ? 0.6 : 0.48);
      for (const n of ['D6', 'Fs6', 'A6']) bell(NOTE[n], chordAt, 2.4, 0.055, 0.85);
    }
  }
}

export function tearStart(): void {
  if (!initAudio() || !AC || !noiseBuf || !masterGain || tearNodes) return;
  try {
    const src = AC.createBufferSource();
    const filter = AC.createBiquadFilter();
    const gain = AC.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 1.25;
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start();
    tearNodes = { src, filter, gain };
  } catch {}
}

export function tearDrive(speed: number, p: number): void {
  if (!tearNodes || !AC) return;
  try {
    const t = AC.currentTime;
    const { gain, filter } = tearNodes;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(Math.min(0.32, speed * 7), t, 0.015);
    gain.gain.setTargetAtTime(0, t + 0.07, 0.05);
    filter.frequency.setTargetAtTime(1550 + p * 2700, t, 0.03);
    if (speed > 0.004 && Math.random() < 0.55) {
      hiss(t, 0.03, 0.07 + Math.random() * 0.08, { f0: 2900 + Math.random() * 3600, q: 3 });
    }
  } catch {}
}

export function tearStop(): void {
  if (!tearNodes || !AC) return;
  const { src, gain } = tearNodes;
  tearNodes = null;
  try {
    gain.gain.cancelScheduledValues(AC.currentTime);
    gain.gain.setTargetAtTime(0, AC.currentTime, 0.04);
    src.stop(AC.currentTime + 0.3);
  } catch {}
}

export function bindAudioLifecycle(): void {
  const onForeground = () => {
    if (!document.hidden && audioEnabled) resumeAudioContext();
  };
  const onGesture = (event: Event) => {
    if (!event.isTrusted || !audioEnabled || document.hidden) return;
    if (audioRebuildAfterReturn) {
      audioRebuildAfterReturn = false;
      if (AC) resetAudioContext();
    }
    initAudio();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (iosAudio && AC) audioRebuildAfterReturn = true;
      tearStop();
    } else {
      onForeground();
    }
  });
  window.addEventListener('pagehide', () => {
    if (iosAudio && AC) audioRebuildAfterReturn = true;
  });
  window.addEventListener('pageshow', onForeground);
  window.addEventListener('focus', onForeground);
  for (const ev of ['pointerdown', 'touchend', 'keydown']) {
    document.addEventListener(ev, onGesture, { capture: true, passive: true });
  }
}
