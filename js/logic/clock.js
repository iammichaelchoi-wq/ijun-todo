// 홈 화면 시계 · 잠자기까지 남은 시간 (tests/clock.test.js)

/** «오후 7:42» */
export function clockText(d) {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`;
}

/** «9시» / «9시 30분» */
export function bedLabel(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}시${m ? ` ${m}분` : ''}`;
}

/** 잠자는 시각까지 남은 분 (지났으면 0 이하). 새벽 4시 전은 «어젯밤에 이어서»로 본다 */
export function minutesToBed(d, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  let now = d.getHours() * 60 + d.getMinutes();
  if (d.getHours() < 4) now += 24 * 60;
  return h * 60 + m - now;
}

/** «🌙 9시 잠자기까지 <b>1시간 18분</b>» */
export function bedtimeText(d, hhmm) {
  const left = minutesToBed(d, hhmm);
  const label = bedLabel(hhmm);
  if (left <= 0) return `🌙 ${label} 잘 시간이에요`;
  const h = Math.floor(left / 60);
  const m = left % 60;
  const parts = [h ? `${h}시간` : '', m ? `${m}분` : ''].filter(Boolean).join(' ');
  return `🌙 ${label} 잠자기까지 <b>${parts}</b>`;
}
