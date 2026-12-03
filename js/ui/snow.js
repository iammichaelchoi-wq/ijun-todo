// ❄ 눈 내리기 — 화면 위에 살짝 (누르기는 막지 않는다). 움직임 줄이기 설정이면 안 내린다.

export function startSnow(n = 28, top = false) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};
  const box = document.createElement('div');
  box.className = top ? 'snow on-top' : 'snow';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    const size = 11 + Math.random() * 15;
    const dur = 9 + Math.random() * 10;
    f.textContent = Math.random() < 0.55 ? '❄' : '●';
    f.style.cssText = `left:${Math.random() * 100}%;font-size:${f.textContent === '●' ? size * 0.45 : size}px;animation-duration:${dur}s,${3 + Math.random() * 3}s;animation-delay:${-Math.random() * dur}s,${-Math.random() * 3}s;opacity:${0.5 + Math.random() * 0.45}`;
    box.append(f);
  }
  document.body.append(box);
  return () => box.remove();
}
