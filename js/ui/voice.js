// 🎙 말하는 일기 — 녹음해서 태블릿 안(IndexedDB)에만 저장한다 (인터넷에 올라가지 않음)
// 할 일에 record 가 켜져 있으면 그 할 일을 누를 때 이 창이 뜬다. 녹음 시작 → 일시중지/다시하기 → 들어 보기 → 끝.
// 홈 «🎙 녹음»: 할 일과 상관없이 책 읽기·일기·자유 중에 골라 녹음 (길이 제한 없이, 최대 10분). «🎧 녹음함»에서 날짜·시간별로 다시 듣는다.

import { el, esc, koreanDate } from './dom.js';
import * as sound from './sound.js';
import { clockText } from '../logic/clock.js';
import { dateKey, addDays } from '../logic/day.js';
import { isXmasSeason } from '../logic/xmas.js';

const DB = 'ijun-todo-voice';
const STORE = 'clips';
const MIN_SEC = 3;
const MAX_SEC = 600; // 10분이면 저절로 멈춤 (저장 공간 보호)
export const KINDS = [
  { id: 'book', icon: '📖', name: '책 읽기', ask: '무슨 책이야? 제목을 먼저 말하고 소리 내서 읽어 봐!' },
  { id: 'diary', icon: '🎨', name: '일기', ask: '오늘 뭐 했어? 제일 재밌었던 건? 내일 하고 싶은 건?' },
  { id: 'free', icon: '🎤', name: '자유', ask: '노래, 이야기, 하고 싶은 말 — 뭐든지 좋아!' },
  { id: 'santa', icon: '🎅', name: '산타에게', ask: '산타 할아버지께 말해 봐! 받고 싶은 선물은 뭐야? 왜 갖고 싶어? 올해 잘한 일도 자랑해 봐!' },
];
/** 녹음 창에 보일 종류 (산타는 크리스마스 때만) */
const kindsFor = (cur) => KINDS.filter((x) => x.id !== 'santa' || isXmasSeason() || cur === 'santa');
export const kindOf = (c) => KINDS.find((x) => x.id === (c.kind || (c.taskId ? 'diary' : 'free'))) || KINDS[2];
/** 1분 20초 */
export const secLabel = (n) => {
  n = Math.max(0, Math.round(n || 0));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return m ? `${m}분${s ? ` ${s}초` : ''}` : `${s}초`;
};

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
  });
}

const clipId = (date, taskId) => `${date}|${taskId}`;
export async function listClips() {
  try {
    return ((await tx('readonly', (s) => s.getAll())) || []).sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}
export async function getClip(date, taskId) {
  try {
    return await tx('readonly', (s) => s.get(clipId(date, taskId)));
  } catch {
    return null;
  }
}
export const deleteClip = (id) => tx('readwrite', (s) => s.delete(id));
export const clearClips = () => tx('readwrite', (s) => s.clear());

/** 저장된 녹음 재생 (없으면 false) */
let playing = null;
export async function playClip(date, taskId) {
  const c = await getClip(date, taskId);
  if (!c) return false;
  playBlob(c.blob);
  return true;
}
/** 하나만 재생 (다른 걸 누르면 앞의 것은 멈춤). onEnd 는 끝나거나 멈출 때 */
let playingEnd = null;
export function playBlob(blob, onEnd) {
  stopPlay();
  const url = URL.createObjectURL(blob);
  const a = new Audio(url);
  playing = a;
  playingEnd = () => {
    URL.revokeObjectURL(url);
    onEnd?.();
  };
  a.onended = () => {
    if (playing !== a) return;
    const f = playingEnd;
    playing = playingEnd = null;
    f?.();
  };
  a.play().catch(() => stopPlay());
}
export function stopPlay() {
  playing?.pause();
  const f = playingEnd;
  playing = playingEnd = null;
  f?.();
}

function pickType() {
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) if (window.MediaRecorder?.isTypeSupported?.(t)) return t;
  return '';
}

/**
 * 녹음 창. 저장하면 true, 닫으면 false
 * 길이는 고르지 않는다: 녹음 시작 → (일시중지·계속) → 다 했어 → 들어 보기. 언제든 «다시하기». 최대 10분이면 저절로 멈춤.
 * @param task {id, title, icon}
 */
export function recordDiary(task, date, { free = false } = {}) {
  return new Promise((resolve) => {
    let kind = free ? task.kind || 'book' : 'diary';
    const kindInfo = () => KINDS.find((x) => x.id === kind);
    let stream = null;
    let rec = null;
    let chunks = [];
    let elapsed = 0; // 지금까지 녹음한 시간(ms, 쉬는 시간 빼고)
    let runFrom = 0; // 녹음 중이면 마지막으로 시작/계속한 시각
    let discard = false;
    let dur = 0;
    let iv = null;
    let blob = null;
    let url = null;
    let closed = false; // 창을 닫으면 다시는 마이크를 켜지 않는다
    let starting = false; // 마이크 허락을 기다리는 중 (두 번 눌러도 한 번만)

    const m = el(`<div class="modal-back"><div class="modal vd-box">
      <h2>${esc(task.icon || '🎙')} ${esc(task.title)}</h2>
      <div class="vd-step vd-pick">
        ${free ? `<div class="vd-kinds">${kindsFor(kind).map((x) => `<button class="vd-kind ${x.id === kind ? 'on' : ''}" data-kind="${x.id}"><span>${x.icon}</span>${x.name}</button>`).join('')}</div>` : ''}
        <div class="vd-santa" ${kind === 'santa' ? '' : 'hidden'}>🎅<span>🎁</span></div>
        <p class="vd-ask">${esc(kindInfo().ask)}</p>
        <button class="vd-mic" data-a="rec" aria-label="녹음 시작"><span>🎙</span>녹음 시작</button>
      </div>
      <div class="vd-step vd-rec" hidden>
        <div class="vd-live"><i></i> <span>녹음 중</span></div>
        <b class="vd-time">0:00</b>
        <div class="vd-ctrl">
          <button class="btn big" data-a="pause">⏸ 일시중지</button>
          <button class="btn big" data-a="redo">↺ 다시하기</button>
          <button class="btn primary big" data-a="stop">✔ 다 했어</button>
        </div>
      </div>
      <div class="vd-step vd-done" hidden>
        <p class="vd-ask">잘 녹음됐는지 들어 봐!</p>
        <audio controls></audio>
        <div class="modal-btns">
          <button class="btn" data-a="again">↺ 다시하기</button>
          <button class="btn primary big" data-a="save">✔ 이걸로 끝!</button>
        </div>
      </div>
      <p class="vd-err" hidden></p>
      <div class="modal-btns vd-close"><button class="btn" data-a="close">닫기</button></div>
    </div></div>`);
    document.body.append(m);
    const step = (name) => m.querySelectorAll('.vd-step').forEach((x) => (x.hidden = !x.classList.contains(`vd-${name}`)));
    const err = (msg) => {
      const e = m.querySelector('.vd-err');
      e.textContent = msg;
      e.hidden = !msg;
    };
    const now = () => elapsed + (runFrom ? Date.now() - runFrom : 0);
    const release = () => {
      clearInterval(iv);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    };
    const finish = (v) => {
      closed = true;
      discard = true;
      if (rec && rec.state !== 'inactive') rec.stop();
      release();
      if (url) URL.revokeObjectURL(url);
      sound.refreshMusic();
      m.remove();
      resolve(v);
    };
    const setPaused = (p) => {
      m.querySelector('.vd-rec').classList.toggle('paused', p);
      m.querySelector('.vd-live span').textContent = p ? '잠깐 쉬는 중' : '녹음 중';
      m.querySelector('[data-a=pause]').textContent = p ? '▶ 계속하기' : '⏸ 일시중지';
    };

    async function begin() {
      if (closed || starting) return;
      err('');
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        err('이 기기에서는 녹음을 할 수 없어요');
        return;
      }
      if (!stream) {
        starting = true;
        let got = null;
        try {
          got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        } catch {
          err('마이크를 쓸 수 없어요. 엄마 아빠에게 «마이크 허용»을 부탁해 줘!');
          return;
        } finally {
          starting = false;
        }
        if (closed || stream) {
          // 기다리는 사이 창을 닫았거나 이미 다른 마이크가 켜져 있으면 바로 끈다
          got.getTracks().forEach((t) => t.stop());
          if (closed) return;
        } else stream = got;
      }
      if (closed) return;
      sound.pauseMusic();
      const type = pickType();
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      rec = r;
      chunks = [];
      discard = false;
      r.ondataavailable = (e) => e.data.size && r === rec && chunks.push(e.data);
      r.onstop = () => {
        if (r !== rec || discard) return;
        dur = Math.min(MAX_SEC, Math.round(now() / 1000));
        runFrom = 0;
        release();
        blob = new Blob(chunks, { type: r.mimeType || type || 'audio/webm' });
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        m.querySelector('audio').src = url;
        step('done');
      };
      r.start(1000);
      elapsed = 0;
      runFrom = Date.now();
      setPaused(false);
      step('rec');
      clearInterval(iv);
      const paint = () => {
        const sec = Math.floor(now() / 1000);
        m.querySelector('.vd-time').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        if (sec >= MAX_SEC) stopRec(true);
      };
      paint();
      iv = setInterval(paint, 250);
    }
    function togglePause() {
      if (!rec) return;
      if (rec.state === 'recording') {
        rec.pause();
        elapsed = now();
        runFrom = 0;
        setPaused(true);
      } else if (rec.state === 'paused') {
        rec.resume();
        runFrom = Date.now();
        setPaused(false);
      }
      sound.play('tap');
    }
    function redo() {
      // 지금 녹음은 버리고 바로 처음부터
      discard = true;
      if (rec && rec.state !== 'inactive') rec.stop();
      sound.play('tap');
      begin();
    }
    function stopRec(auto = false) {
      if (!rec || rec.state === 'inactive') return;
      if (!auto && now() / 1000 < MIN_SEC) {
        sound.play('wrong');
        return;
      }
      clearInterval(iv);
      rec.stop();
      sound.play('correct');
    }
    async function save() {
      try {
        const at = Date.now();
        const k = kindInfo();
        const rec0 = free
          ? { id: `free|${at}`, date, taskId: null, kind, title: k.name }
          : { id: clipId(date, task.id), date, taskId: task.id, kind: 'diary', title: task.title };
        await tx('readwrite', (s) => s.put({ ...rec0, blob, type: blob.type, sec: dur, at }));
        finish(true);
      } catch {
        err('저장하지 못했어요. 저장 공간을 확인해 주세요');
      }
    }

    m.addEventListener('click', (e) => {
      const kb = e.target.closest('[data-kind]');
      if (kb) {
        kind = kb.dataset.kind;
        m.querySelectorAll('[data-kind]').forEach((b) => b.classList.toggle('on', b === kb));
        m.querySelector('.vd-pick .vd-ask').textContent = kindInfo().ask;
        m.querySelector('.vd-santa').hidden = kind !== 'santa';
        sound.play('tap');
        return;
      }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (starting && a !== 'close') return;
      if (a === 'rec') begin();
      if (a === 'pause') togglePause();
      if (a === 'redo') redo();
      if (a === 'stop') stopRec();
      if (a === 'again') {
        m.querySelector('audio').pause();
        begin();
      }
      if (a === 'save') save();
      if (a === 'close') finish(false);
    });
  });
}

/** 🎙 홈에서 자유 녹음 (책 읽기·일기·자유). 저장하면 true */
export const recordFree = (kind) =>
  recordDiary(kind === 'santa' ? { icon: '🎅', title: '산타 할아버지께 말하기', kind } : { icon: '🎙', title: '녹음하기', kind }, dateKey(), { free: true });

/** 🎧 녹음함 — 날짜별로 묶고, 그 안은 시간 순 (최근 것 위). 아이는 듣기만 (지우기는 부모 설정) */
export async function openVoiceBox() {
  let filter = 'all';
  let clips = await listClips();
  const m = el(`<div class="modal-back"><div class="modal vb-box">
    <h2>🎧 녹음함</h2>
    <div class="vb-filter">${[{ id: 'all', icon: '', name: '전체' }, ...KINDS.filter((x) => x.id !== 'santa' || isXmasSeason() || clips.some((c) => c.kind === 'santa'))].map((x) => `<button class="mini ${x.id === 'all' ? 'on' : ''}" data-f="${x.id}">${x.icon} ${x.name}</button>`).join('')}</div>
    <div class="vb-list"></div>
    <div class="modal-btns"><button class="btn" data-a="close">닫기</button><button class="btn primary" data-a="new">🎙 새로 녹음</button></div>
  </div></div>`);
  document.body.append(m);
  const list = m.querySelector('.vb-list');
  const today = dateKey();
  const dayWord = (d) => (d === today ? '오늘 · ' : d === addDays(today, -1) ? '어제 · ' : '');

  function paint() {
    stopPlay();
    const shown = clips.filter((c) => filter === 'all' || kindOf(c).id === filter);
    if (!shown.length) {
      list.innerHTML = `<p class="muted vb-empty">${clips.length ? '여기에는 아직 녹음이 없어요' : '아직 녹음이 없어요.<br>«🎙 새로 녹음»을 눌러 책을 읽거나 일기를 말해 봐!'}</p>`;
      return;
    }
    let html = '';
    let day = '';
    for (const c of shown) {
      if (c.date !== day) {
        day = c.date;
        html += `<h3 class="vb-day">${dayWord(day)}${koreanDate(day)}</h3>`;
      }
      const k = kindOf(c);
      html += `<div class="vb-row">
        <span class="vb-icon">${k.icon}</span>
        <span class="vb-main"><b>${esc(c.title || k.name)}</b><small>${clockText(new Date(c.at))} · ${secLabel(c.sec)}</small></span>
        <button class="vb-play" data-play="${esc(c.id)}" aria-label="듣기">▶ 듣기</button>
      </div>`;
    }
    list.innerHTML = html;
  }
  paint();

  const close = () => {
    stopPlay();
    sound.refreshMusic();
    m.remove();
  };
  m.addEventListener('click', async (e) => {
    const f = e.target.closest('[data-f]');
    if (f) {
      filter = f.dataset.f;
      m.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', b === f));
      sound.play('tap');
      paint();
      return;
    }
    const p = e.target.closest('[data-play]');
    if (p) {
      if (p.classList.contains('on')) {
        stopPlay();
        return;
      }
      const c = clips.find((x) => x.id === p.dataset.play);
      if (!c) return;
      sound.pauseMusic();
      playBlob(c.blob, () => {
        p.classList.remove('on');
        p.textContent = '▶ 듣기';
      });
      p.classList.add('on');
      p.textContent = '⏸ 멈춤';
      return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') close();
    if (a === 'new') {
      stopPlay();
      m.hidden = true;
      const ok = await recordFree(filter === 'all' ? undefined : filter);
      m.hidden = false;
      if (ok) {
        sound.play('sticker');
        clips = await listClips();
        paint();
      }
    }
  });
}
