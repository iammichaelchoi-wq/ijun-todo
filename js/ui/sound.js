// 효과음 + 배경음악 — 음원 파일 없이 WebAudio 로 합성 (오프라인)
// 배경음악은 직접 작곡한 오리지널: 들판(잔잔한 피아노), 전투(빠른 피아노 오스티나토), 경주(신나는 리듬).
// 같은 곡이 똑같이 반복되지 않게 멜로디는 정해진 음계 안에서 조금씩 바뀐다.

import * as store from '../store.js';

let ctx = null;
let master, sfxBus, musicBus, reverbIn;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    buildGraph(ctx);
  }
  if (ctx.state === 'suspended' && document.visibilityState === 'visible') ctx.resume();
  return ctx;
}

// 공간감(리버브)을 노이즈로 만든 잔향으로
function impulse(c, seconds = 2.6, decay = 3) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function buildGraph(c) {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master = c.createGain();
  master.gain.value = 0.9;
  master.connect(comp).connect(c.destination);
  const verb = c.createConvolver();
  verb.buffer = impulse(c);
  const verbGain = c.createGain();
  verbGain.gain.value = 0.32;
  reverbIn = c.createGain();
  reverbIn.connect(verb).connect(verbGain).connect(master);
  sfxBus = c.createGain();
  sfxBus.gain.value = 0.8;
  sfxBus.connect(master);
  sfxBus.connect(reverbIn);
  musicBus = c.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(master);
  musicBus.connect(reverbIn);
}

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// ── 악기 ──

/** 피아노 비슷한 소리: 배음 몇 개 + 빠른 시작, 천천히 사라짐 */
function piano(bus, midi, t0, { vol = 0.2, len = 1.6, bright = 1 } = {}) {
  const c = ctx;
  const f = hz(midi);
  const out = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(9000, f * 6 * bright + 400), t0);
  lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), t0 + len);
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
  out.gain.exponentialRampToValueAtTime(vol * 0.35, t0 + 0.25);
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  [
    [1, 1, 'triangle'],
    [2, 0.35, 'sine'],
    [3, 0.12, 'sine'],
    [1.003, 0.4, 'sine'],
  ].forEach(([mul, g, type]) => {
    const o = c.createOscillator();
    const og = c.createGain();
    o.type = type;
    o.frequency.value = f * mul;
    og.gain.value = g;
    o.connect(og).connect(lp);
    o.start(t0);
    o.stop(t0 + len + 0.05);
  });
  lp.connect(out).connect(bus);
}

/** 종소리 (맑고 반짝이는 소리) */
function bell(bus, midi, t0, { vol = 0.14, len = 1.4 } = {}) {
  const c = ctx;
  const f = hz(midi);
  [
    [1, 1],
    [2.76, 0.35],
    [5.4, 0.12],
  ].forEach(([mul, g]) => {
    const o = c.createOscillator();
    const og = c.createGain();
    o.type = 'sine';
    o.frequency.value = f * mul;
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(vol * g, t0 + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + len / mul ** 0.5);
    o.connect(og).connect(bus);
    o.start(t0);
    o.stop(t0 + len + 0.05);
  });
}

/** 부드러운 현악 패드 */
function pad(bus, midis, t0, len, vol = 0.035) {
  const c = ctx;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1100;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + len * 0.35);
  g.gain.linearRampToValueAtTime(0.0001, t0 + len);
  for (const m of midis) {
    for (const det of [-7, 7]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(m);
      o.detune.value = det;
      o.connect(lp);
      o.start(t0);
      o.stop(t0 + len + 0.05);
    }
  }
  lp.connect(g).connect(bus);
}

function pluck(bus, midi, t0, { vol = 0.12, len = 0.25, type = 'square', cutoff = 2400 } = {}) {
  const c = ctx;
  const o = c.createOscillator();
  const lp = c.createBiquadFilter();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = hz(midi);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(cutoff, t0);
  lp.frequency.exponentialRampToValueAtTime(300, t0 + len);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.connect(lp).connect(g).connect(bus);
  o.start(t0);
  o.stop(t0 + len + 0.05);
}

function sweep(bus, t0, { dur = 0.3, vol = 0.2, from = 600, to = 3000, type = 'bandpass', q = 1.2 } = {}) {
  const c = ctx;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t0);
  f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(t0);
}

function drum(bus, t0, { freq = 120, to = 45, dur = 0.25, vol = 0.35 } = {}) {
  const c = ctx;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(bus);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** 나팔 비슷한 소리 (톱니파 두 개 + 열리는 필터) */
function brass(bus, midi, t0, { vol = 0.1, len = 0.3 } = {}) {
  const c = ctx;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(500, t0);
  f.frequency.exponentialRampToValueAtTime(3200, t0 + 0.06);
  f.frequency.exponentialRampToValueAtTime(1600, t0 + len);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04);
  g.gain.setValueAtTime(vol * 0.8, t0 + Math.max(0.05, len - 0.08));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len + 0.12);
  f.connect(g).connect(bus);
  for (const d of [-6, 6]) {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz(midi);
    o.detune.value = d;
    o.connect(f);
    o.start(t0);
    o.stop(t0 + len + 0.2);
  }
}

/** 박수 소리: 짧은 손뼉을 여러 사람이 치는 것처럼 흩뿌린다 */
function applause(bus, t0, dur = 3) {
  const n = Math.floor(dur * 34);
  for (let i = 0; i < n; i++) {
    const t = t0 + Math.pow(Math.random(), 1.4) * dur; // 처음에 많고 점점 줄어든다
    const fade = 1 - (t - t0) / dur;
    const f = 900 + Math.random() * 1600;
    sweep(bus, t, { dur: 0.025 + Math.random() * 0.02, vol: (0.05 + Math.random() * 0.07) * (0.35 + 0.65 * fade), from: f, to: f * 0.7, q: 0.9 + Math.random() });
  }
}

const hat = (bus, t0, vol = 0.05) => sweep(bus, t0, { dur: 0.05, vol, from: 7000, to: 9000, type: 'highpass', q: 0.7 });
const snare = (bus, t0, vol = 0.12) => {
  sweep(bus, t0, { dur: 0.16, vol, from: 1800, to: 1200, q: 0.6 });
  drum(bus, t0, { freq: 220, to: 140, dur: 0.1, vol: vol * 0.8 });
};

// ── 효과음 ──
const SOUNDS = {
  tap: (t) => pluck(sfxBus, 84, t, { vol: 0.07, len: 0.07, type: 'triangle', cutoff: 3000 }),
  check: (t) => {
    bell(sfxBus, 86, t, { vol: 0.16 });
    bell(sfxBus, 93, t + 0.09, { vol: 0.16, len: 1.8 });
  },
  undo: (t) => {
    piano(sfxBus, 76, t, { vol: 0.12, len: 0.5 });
    piano(sfxBus, 71, t + 0.1, { vol: 0.1, len: 0.7 });
  },
  correct: (t) => [79, 83, 88].forEach((m, i) => bell(sfxBus, m, t + i * 0.06, { vol: 0.13, len: 1.1 })),
  wrong: (t) => {
    piano(sfxBus, 55, t, { vol: 0.16, len: 0.5, bright: 0.4 });
    piano(sfxBus, 54, t + 0.14, { vol: 0.14, len: 0.6, bright: 0.4 });
  },
  shoot: (t) => {
    pluck(sfxBus, 50, t, { vol: 0.14, len: 0.18, type: 'sawtooth', cutoff: 1500 });
    sweep(sfxBus, t + 0.02, { dur: 0.28, vol: 0.16, from: 900, to: 4000 });
  },
  hit: (t) => {
    drum(sfxBus, t, { freq: 160, to: 50, dur: 0.22, vol: 0.4 });
    sweep(sfxBus, t, { dur: 0.15, vol: 0.18, from: 2000, to: 500, q: 0.8 });
    bell(sfxBus, 91, t + 0.05, { vol: 0.06, len: 0.5 });
  },
  boost: (t) => {
    sweep(sfxBus, t, { dur: 0.45, vol: 0.16, from: 300, to: 4000, q: 2 });
    pluck(sfxBus, 62, t, { vol: 0.06, len: 0.4, type: 'sawtooth', cutoff: 3000 });
  },
  tick: (t) => pluck(sfxBus, 88, t, { vol: 0.06, len: 0.05, type: 'triangle', cutoff: 5000 }),
  start: (t) => [62, 66, 69, 74].forEach((m, i) => piano(sfxBus, m, t + i * 0.035, { vol: 0.13, len: 1.2 })),
  sticker: (t) => [86, 90, 93, 98].forEach((m, i) => bell(sfxBus, m, t + i * 0.08, { vol: 0.11, len: 1.4 })),
  // 짧은 축하 팡파르 (직접 만든 것)
  win: (t) => {
    const mel = [
      [67, 0],
      [72, 0.14],
      [76, 0.28],
      [74, 0.42],
      [79, 0.56],
      [84, 0.84],
    ];
    mel.forEach(([m, s], i) => piano(sfxBus, m, t + s, { vol: 0.17, len: i === mel.length - 1 ? 2.4 : 0.8 }));
    [48, 55, 64].forEach((m) => piano(sfxBus, m, t, { vol: 0.08, len: 1.2 }));
    [53, 60, 69].forEach((m) => piano(sfxBus, m, t + 0.42, { vol: 0.08, len: 1.2 }));
    [48, 55, 64, 67].forEach((m) => piano(sfxBus, m, t + 0.84, { vol: 0.09, len: 2.4 }));
    pad(sfxBus, [60, 64, 67], t + 0.84, 2.2, 0.03);
    [96, 100, 103].forEach((m, i) => bell(sfxBus, m, t + 0.9 + i * 0.1, { vol: 0.06 }));
  },
  // 🎉 하루 할 일 다 했을 때: 빵빠레 + 박수 (직접 만든 것)
  cheer: (t) => {
    const mel = [
      [67, 0, 0.1],
      [67, 0.13, 0.1],
      [67, 0.26, 0.1],
      [72, 0.4, 0.5],
      [67, 0.95, 0.14],
      [72, 1.12, 0.14],
      [76, 1.29, 0.14],
      [79, 1.46, 1.1],
    ];
    mel.forEach(([m, s, len]) => {
      brass(sfxBus, m, t + s, { vol: 0.09, len });
      brass(sfxBus, m - 12, t + s, { vol: 0.05, len });
    });
    [[48, 0.4], [55, 0.4], [64, 0.4], [48, 1.46], [52, 1.46], [55, 1.46], [60, 1.46]].forEach(([m, s]) => brass(sfxBus, m, t + s, { vol: 0.035, len: s > 1 ? 1.1 : 0.5 }));
    [0.4, 1.46].forEach((s) => {
      drum(sfxBus, t + s, { freq: 110, to: 50, dur: 0.5, vol: 0.4 });
      sweep(sfxBus, t + s, { dur: 1.2, vol: 0.05, from: 6000, to: 9000, type: 'highpass', q: 0.5 }); // 심벌
    });
    for (let i = 0; i < 8; i++) snare(sfxBus, t + 1.0 + i * 0.055, 0.04 + i * 0.008); // 작은북 굴리기
    [96, 100, 103, 108].forEach((m, i) => bell(sfxBus, m, t + 1.6 + i * 0.09, { vol: 0.05 }));
    applause(sfxBus, t + 1.5, 3.4);
  },
  fail: (t) => {
    [[69, 0], [67, 0.25], [64, 0.5], [65, 0.85]].forEach(([m, s]) => piano(sfxBus, m, t + s, { vol: 0.13, len: 1 }));
    [53, 57, 60].forEach((m) => piano(sfxBus, m, t + 0.85, { vol: 0.07, len: 1.6 }));
  },
  timerEnd: (t) => [0, 0.35, 0.7].forEach((s) => {
    bell(sfxBus, 88, t + s, { vol: 0.15 });
    bell(sfxBus, 93, t + s + 0.12, { vol: 0.15 });
  }),
};

export function play(name) {
  if (!store.get()?.sound) return;
  try {
    const c = ac();
    if (c) SOUNDS[name]?.(c.currentTime + 0.01);
  } catch {}
}

// ── 배경음악 ──
// 박자 단위로 조금 앞서 예약하는 방식 (look-ahead scheduler)

const rnd = (a) => a[Math.floor(Math.random() * a.length)];

const SONGS = {
  // 들판: 느리고 비어 있는 피아노. 오른손은 음을 띄엄띄엄, 왼손은 넓게 펼친 화음.
  field: {
    bpm: 76,
    steps: 8, // 한 마디 8분음표 8칸
    vol: 0.55,
    chords: [
      { bass: 38, voice: [57, 62, 64, 66], scale: [74, 76, 78, 81, 83, 86] }, // D add9
      { bass: 43, voice: [59, 62, 66, 69], scale: [74, 76, 78, 79, 83, 86] }, // G maj7
      { bass: 35, voice: [57, 62, 66, 69], scale: [73, 74, 78, 81, 83, 85] }, // Bm7
      { bass: 45, voice: [57, 61, 64, 71], scale: [73, 76, 78, 81, 83, 85] }, // A sus
      { bass: 43, voice: [59, 62, 64, 69], scale: [74, 76, 79, 81, 83, 86] }, // G6/9
      { bass: 42, voice: [57, 61, 66, 69], scale: [73, 76, 78, 81, 85, 88] }, // F#m
      { bass: 40, voice: [55, 59, 62, 66], scale: [74, 76, 78, 79, 83, 86] }, // Em9
      { bass: 45, voice: [57, 61, 64, 67], scale: [73, 76, 79, 81, 85, 88] }, // A7
    ],
    step(t, bar, i, len, st) {
      const ch = this.chords[bar % this.chords.length];
      if (i === 0) {
        piano(musicBus, ch.bass, t, { vol: 0.13, len: len * 8, bright: 0.5 });
        if (bar % 2 === 0) pad(musicBus, ch.voice, t, len * 16, 0.016);
      }
      if (i === 1 || i === 3) piano(musicBus, ch.voice[i === 1 ? 1 : 2], t, { vol: 0.06, len: len * 6, bright: 0.6 });
      if (i === 2) piano(musicBus, ch.voice[3], t, { vol: 0.05, len: len * 5, bright: 0.6 });
      // 오른손 멜로디: 마디마다 2~3음, 자주 쉼
      const want = st.phrase[i];
      if (want) {
        st.idx = Math.max(0, Math.min(ch.scale.length - 1, st.idx + rnd([-2, -1, -1, 1, 1, 2, 0])));
        piano(musicBus, ch.scale[st.idx], t, { vol: 0.11, len: len * 7, bright: 0.9 });
        if (Math.random() < 0.15) bell(musicBus, ch.scale[st.idx] + 12, t + len * 0.5, { vol: 0.025, len: 2 });
      }
      if (i === 7) st.phrase = rnd(FIELD_RHYTHMS);
    },
    init: () => ({ idx: 2, phrase: FIELD_RHYTHMS[0] }),
  },
  // 전투: 빠르고 긴장감 있는 피아노 반복 + 낮은 북 + 높은 엇박 화음
  battle: {
    bpm: 152,
    steps: 16, // 16분음표 16칸
    vol: 0.5,
    bars: [
      { root: 45, line: [45, 52, 57, 52, 60, 52, 57, 52], stab: [69, 70] }, // A 단조
      { root: 41, line: [41, 48, 53, 48, 57, 48, 53, 48], stab: [65, 66] }, // F
      { root: 43, line: [43, 50, 55, 50, 59, 50, 55, 50], stab: [67, 68] }, // G
      { root: 40, line: [40, 47, 52, 47, 56, 47, 52, 47], stab: [68, 69] }, // E
    ],
    step(t, bar, i, len) {
      const b = this.bars[bar % this.bars.length];
      if (i % 2 === 0) piano(musicBus, b.line[(i / 2) % 8], t, { vol: 0.09, len: len * 2.2, bright: 1.2 });
      if (i === 0 || i === 6 || i === 10) drum(musicBus, t, { freq: 110, to: 40, dur: 0.3, vol: 0.32 });
      if (i === 4 || i === 12) snare(musicBus, t, 0.07);
      if (i % 2 === 1) hat(musicBus, t, 0.025);
      // 엇박에 높고 날카로운 두 음 (반음 부딪힘으로 긴장감)
      if (i === 3 || i === 11 || (bar % 2 === 1 && i === 14)) {
        for (const m of b.stab) piano(musicBus, m + 12, t, { vol: 0.045, len: len * 1.5, bright: 1.5 });
      }
      if (i === 0 && bar % 4 === 0) pad(musicBus, [b.root + 12, b.root + 19], t, len * 64, 0.02);
      // 4마디마다 끝에 빠른 상승 음
      if (bar % 4 === 3 && i >= 12) piano(musicBus, 64 + (i - 12) * 2 + (i === 15 ? 1 : 0), t, { vol: 0.07, len: len * 2, bright: 1.4 });
    },
  },
  // 경주: 밝고 신나는 리듬
  race: {
    bpm: 138,
    steps: 16,
    vol: 0.45,
    bars: [
      { bass: 36, arp: [60, 64, 67, 72] },
      { bass: 41, arp: [60, 65, 69, 72] },
      { bass: 43, arp: [62, 67, 71, 74] },
      { bass: 36, arp: [60, 64, 67, 76] },
    ],
    step(t, bar, i, len) {
      const b = this.bars[bar % this.bars.length];
      if (i % 4 === 0) drum(musicBus, t, { freq: 130, to: 45, dur: 0.22, vol: 0.3 });
      if (i === 4 || i === 12) snare(musicBus, t, 0.08);
      if (i % 2 === 1) hat(musicBus, t, 0.03);
      if (i % 2 === 0) pluck(musicBus, b.bass + (i % 4 === 2 ? 12 : 0), t, { vol: 0.08, len: len * 1.6, type: 'sawtooth', cutoff: 900 });
      if (i % 2 === 0) pluck(musicBus, b.arp[(i / 2) % 4] + 12, t, { vol: 0.035, len: len * 1.5, type: 'square', cutoff: 3000 });
    },
  },
};
// 들판 멜로디 리듬 (8칸 중 어디에 음을 칠지)
const FIELD_RHYTHMS = [
  [0, 0, 0, 1, 0, 0, 1, 0],
  [0, 0, 1, 0, 0, 0, 0, 1],
  [0, 1, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 1, 0, 1],
  [0, 0, 1, 0, 1, 0, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

let current = null; // { name, song, bar, i, next, state }
let timer = 0;

function schedule() {
  if (!current || !ctx) return;
  const { song } = current;
  const len = 60 / song.bpm / (song.steps / 4);
  while (current.next < ctx.currentTime + 0.25) {
    try {
      song.step(current.next, current.bar, current.i, len, current.state);
    } catch {}
    current.next += len;
    if (++current.i >= song.steps) {
      current.i = 0;
      current.bar++;
    }
  }
}

function fadeTo(v, sec = 0.6) {
  const t = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setValueAtTime(musicBus.gain.value, t);
  musicBus.gain.linearRampToValueAtTime(v, t + sec);
}

let wanted = null;

/** 배경음악 바꾸기. name: 'field' | 'battle' | 'race' | null(끄기) */
export function music(name) {
  wanted = name;
  const on = store.get()?.music !== false && name;
  if (!on) {
    if (current && ctx) {
      fadeTo(0, 0.5);
      const old = current;
      setTimeout(() => current === old && stopNow(), 600);
    }
    return;
  }
  if (current?.name === name) return;
  const c = ac();
  if (!c) return;
  stopNow();
  const song = SONGS[name];
  current = { name, song, bar: 0, i: 0, next: c.currentTime + 0.1, state: song.init ? song.init() : {} };
  fadeTo(song.vol, 1.2);
  timer = setInterval(schedule, 60);
  schedule();
}

function stopNow() {
  clearInterval(timer);
  timer = 0;
  current = null;
}

/** 🎵 켜기/끄기 뒤에 다시 맞추기 */
export const refreshMusic = () => music(wanted);

/** 첫 터치 때 오디오를 깨운다 (브라우저 자동재생 정책) */
export function unlockOnFirstTouch() {
  const f = () => {
    ac();
    if (wanted && !current) music(wanted);
    window.removeEventListener('pointerdown', f);
  };
  window.addEventListener('pointerdown', f);
  // 앱을 내리면 소리도 멈춤
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') ctx.suspend();
    else ctx.resume();
  });
}

/** 녹음하는 동안 배경음악 잠깐 끄기 (refreshMusic 으로 다시 켠다) */
export function pauseMusic() {
  const w = wanted;
  music(null);
  wanted = w;
}
