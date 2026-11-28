// 효과음 — 음원 파일 없이 WebAudio 로 합성 (오프라인·저작권 걱정 없음)

import * as store from '../store.js';

let ctx = null;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'sine', vol = 0.25, slideTo = null } = {}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(start, dur, vol = 0.15, freq = 1800) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t0);
  f.frequency.exponentialRampToValueAtTime(freq * 3, t0 + dur);
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

const SOUNDS = {
  tap: () => tone(660, 0, 0.08, { type: 'triangle', vol: 0.15 }),
  check: () => {
    tone(784, 0, 0.12, { type: 'triangle' });
    tone(1175, 0.09, 0.22, { type: 'triangle' });
  },
  undo: () => tone(500, 0, 0.15, { type: 'sine', slideTo: 330, vol: 0.18 }),
  correct: () => {
    tone(880, 0, 0.1, { type: 'square', vol: 0.1 });
    tone(1320, 0.08, 0.18, { type: 'square', vol: 0.1 });
  },
  wrong: () => tone(260, 0, 0.25, { type: 'sine', slideTo: 200, vol: 0.2 }),
  shoot: () => noise(0, 0.25, 0.25, 900),
  hit: () => {
    noise(0, 0.12, 0.3, 300);
    tone(180, 0, 0.18, { type: 'square', vol: 0.12, slideTo: 60 });
  },
  boost: () => tone(200, 0, 0.35, { type: 'sawtooth', vol: 0.08, slideTo: 700 }),
  tick: () => tone(1000, 0, 0.04, { type: 'square', vol: 0.06 }),
  start: () => {
    [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.14, { type: 'square', vol: 0.1 }));
  },
  sticker: () => {
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.2, { type: 'triangle', vol: 0.15 }));
  },
  win: () => {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((f, i) => tone(f, i * 0.13, i === notes.length - 1 ? 0.6 : 0.16, { type: 'square', vol: 0.11 }));
  },
  fail: () => {
    [392, 349, 330].forEach((f, i) => tone(f, i * 0.2, 0.25, { type: 'triangle', vol: 0.15 }));
  },
  timerEnd: () => {
    [0, 0.3, 0.6].forEach((s) => {
      tone(1047, s, 0.15, { type: 'square', vol: 0.12 });
      tone(1319, s + 0.12, 0.15, { type: 'square', vol: 0.12 });
    });
  },
};

export function play(name) {
  if (!store.get()?.sound) return;
  try {
    SOUNDS[name]?.();
  } catch {}
}

/** 첫 터치 때 오디오를 깨운다 (브라우저 자동재생 정책) */
export function unlockOnFirstTouch() {
  const f = () => {
    ac();
    window.removeEventListener('pointerdown', f);
  };
  window.addEventListener('pointerdown', f);
}
