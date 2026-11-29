// 작은 DOM 도우미

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/** data-act="이름" 이 붙은 요소의 클릭을 handlers[이름](요소, 이벤트) 로 보낸다 */
export function delegate(root, handlers, type = 'click') {
  const fn = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const h = handlers[t.dataset.act];
    if (h) h(t, e);
  };
  root.addEventListener(type, fn);
  return () => root.removeEventListener(type, fn);
}

let toastTimer;
export function toast(msg, ms = 2200) {
  let t = $('#toast');
  if (!t) {
    t = el('<div id="toast" role="status"></div>');
    document.body.append(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/** 간단한 모달. 내용 HTML 과 버튼 목록을 받고, 누른 버튼 값을 돌려준다 */
export function modal(inner, { buttons = [{ label: '확인', value: true, cls: 'primary' }], cls = '', onMount } = {}) {
  return new Promise((resolve) => {
    const m = el(`<div class="modal-back"><div class="modal ${cls}">
      <div class="modal-body">${inner}</div>
      <div class="modal-btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>
    </div></div>`);
    document.body.append(m);
    const close = (v) => {
      m.remove();
      resolve(v);
    };
    m.querySelector('.modal-btns').addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const def = buttons[+b.dataset.i];
      if (def.collect) {
        const v = def.collect(m);
        if (v === false) return; // 입력 확인 실패 → 닫지 않음
        close(v);
      } else close(def.value);
    });
    onMount?.(m, close);
  });
}

export function confirmBox(msg, okLabel = '확인', danger = false, cancelLabel = '취소') {
  return modal(`<p class="modal-msg">${msg}</p>`, {
    buttons: [
      { label: cancelLabel, value: false },
      { label: okLabel, value: true, cls: danger ? 'danger' : 'primary' },
    ],
  });
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
export const dayName = (i) => DAY_NAMES[i];

export function koreanDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  const wd = new Date(y, m - 1, d).getDay();
  return `${m}월 ${d}일 ${DAY_NAMES[wd]}요일`;
}

export function download(filename, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}
