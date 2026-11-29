// 🎙 말하는 일기 — 녹음해서 태블릿 안(IndexedDB)에만 저장한다 (인터넷에 올라가지 않음)
// 할 일에 record(초)가 있으면 그 할 일을 누를 때 이 창이 뜬다. 30초·45초·1분 중에 고르고 녹음 → 들어 보기 → 끝.

import { el, esc } from './dom.js';
import * as sound from './sound.js';

const DB = 'ijun-todo-voice';
const STORE = 'clips';
export const RECORD_OPTS = [30, 45, 60];
export const recordLabel = (s) => (s >= 60 ? `${s / 60}분` : `${s}초`);
const MIN_SEC = 3;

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

/** 저장된 녹음 재생 (없으면 false) */
let playing = null;
export async function playClip(date, taskId) {
  const c = await getClip(date, taskId);
  if (!c) return false;
  playing?.pause();
  const url = URL.createObjectURL(c.blob);
  playing = new Audio(url);
  playing.onended = () => URL.revokeObjectURL(url);
  playing.play().catch(() => {});
  return true;
}

function pickType() {
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) if (window.MediaRecorder?.isTypeSupported?.(t)) return t;
  return '';
}

/**
 * 녹음 창. 저장하면 true, 닫으면 false
 * @param task {id, title, icon, record}
 */
export function recordDiary(task, date) {
  return new Promise((resolve) => {
    let limit = RECORD_OPTS.includes(task.record) ? task.record : 60;
    let stream = null;
    let rec = null;
    let chunks = [];
    let startAt = 0;
    let dur = 0;
    let iv = null;
    let blob = null;
    let url = null;

    const m = el(`<div class="modal-back"><div class="modal vd-box">
      <h2>${esc(task.icon || '🎙')} ${esc(task.title)}</h2>
      <div class="vd-step vd-pick">
        <p class="vd-ask">오늘 뭐 했어? 제일 재밌었던 건? 내일 하고 싶은 건?</p>
        <div class="vd-len">얼마나 말할까?
          <div class="seg">${RECORD_OPTS.map((s) => `<button class="mini ${s === limit ? 'on' : ''}" data-len="${s}">${recordLabel(s)}</button>`).join('')}</div>
        </div>
        <button class="vd-mic" data-a="rec" aria-label="녹음 시작"><span>🎙</span>녹음 시작</button>
      </div>
      <div class="vd-step vd-rec" hidden>
        <div class="vd-live"><i></i> 녹음 중</div>
        <div class="kt-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg"/></svg><b>0</b></div>
        <button class="btn primary big" data-a="stop">✋ 다 말했어</button>
      </div>
      <div class="vd-step vd-done" hidden>
        <p class="vd-ask">잘 녹음됐는지 들어 봐!</p>
        <audio controls></audio>
        <div class="modal-btns">
          <button class="btn" data-a="again">↺ 다시 녹음</button>
          <button class="btn primary big" data-a="save">✔ 이걸로 끝!</button>
        </div>
      </div>
      <p class="vd-err" hidden></p>
      <div class="modal-btns vd-close"><button class="btn" data-a="close">닫기</button></div>
    </div></div>`);
    document.body.append(m);
    const ring = m.querySelector('.ring-fg');
    const C = 2 * Math.PI * 52;
    ring.style.strokeDasharray = C;
    const step = (name) => m.querySelectorAll('.vd-step').forEach((x) => (x.hidden = !x.classList.contains(`vd-${name}`)));
    const err = (msg) => {
      const e = m.querySelector('.vd-err');
      e.textContent = msg;
      e.hidden = !msg;
    };
    const release = () => {
      clearInterval(iv);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    };
    const finish = (v) => {
      release();
      if (rec && rec.state !== 'inactive') rec.stop();
      if (url) URL.revokeObjectURL(url);
      sound.refreshMusic();
      m.remove();
      resolve(v);
    };

    async function begin() {
      err('');
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        err('이 기기에서는 녹음을 할 수 없어요');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch {
        err('마이크를 쓸 수 없어요. 엄마 아빠에게 «마이크 허용»을 부탁해 줘!');
        return;
      }
      sound.pauseMusic();
      const type = pickType();
      rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        dur = Math.min(limit, Math.round((Date.now() - startAt) / 1000));
        release();
        blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        m.querySelector('audio').src = url;
        step('done');
      };
      rec.start(1000);
      startAt = Date.now();
      step('rec');
      const paint = () => {
        const sec = (Date.now() - startAt) / 1000;
        m.querySelector('.kt-ring b').textContent = Math.max(0, Math.ceil(limit - sec));
        ring.style.strokeDashoffset = C * Math.min(1, sec / limit);
        if (sec >= limit) stopRec();
      };
      paint();
      iv = setInterval(paint, 200);
    }
    function stopRec() {
      if (!rec || rec.state === 'inactive') return;
      if ((Date.now() - startAt) / 1000 < MIN_SEC) {
        sound.play('wrong');
        return;
      }
      clearInterval(iv);
      rec.stop();
      sound.play('correct');
    }
    async function save() {
      try {
        await tx('readwrite', (s) => s.put({ id: clipId(date, task.id), date, taskId: task.id, title: task.title, blob, type: blob.type, sec: dur, at: Date.now() }));
        finish(true);
      } catch {
        err('저장하지 못했어요. 저장 공간을 확인해 주세요');
      }
    }

    m.addEventListener('click', (e) => {
      const len = e.target.closest('[data-len]');
      if (len) {
        limit = +len.dataset.len;
        m.querySelectorAll('[data-len]').forEach((b) => b.classList.toggle('on', b === len));
        sound.play('tap');
        return;
      }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'rec') begin();
      if (a === 'stop') stopRec();
      if (a === 'again') {
        m.querySelector('audio').pause();
        step('pick');
      }
      if (a === 'save') save();
      if (a === 'close') finish(false);
    });
  });
}
