// 영어 읽어주기(speechSynthesis)와 따라 말하기 인식(SpeechRecognition)

let voice = null;

function pickVoice() {
  const vs = window.speechSynthesis?.getVoices() || [];
  voice =
    vs.find((v) => v.lang === 'en-US' && /google/i.test(v.name)) ||
    vs.find((v) => v.lang === 'en-US') ||
    vs.find((v) => v.lang?.startsWith('en')) ||
    null;
}

if ('speechSynthesis' in window) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

export const canSpeak = () => 'speechSynthesis' in window;
export const hasEnglishVoice = () => Boolean(voice);

/** 영어로 읽어주기. 끝나면 resolve */
export function speak(text, { rate = 0.85, lang = 'en-US' } = {}) {
  return new Promise((resolve) => {
    if (!canSpeak() || !text) return resolve();
    const s = window.speechSynthesis;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    if (voice && lang.startsWith('en')) u.voice = voice;
    u.rate = rate;
    u.pitch = 1.05;
    let done = false;
    const fin = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    u.onend = fin;
    u.onerror = fin;
    setTimeout(fin, 1500 + text.length * 120); // 일부 기기에서 onend 가 안 오는 경우 대비
    s.speak(u);
  });
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = () => Boolean(Rec);

/**
 * 한 번 듣기. { heard: [문자열...] } 또는 { error } 로 resolve (reject 하지 않음)
 */
export function listenOnce({ lang = 'en-US', timeoutMs = 7000 } = {}) {
  return new Promise((resolve) => {
    if (!Rec) return resolve({ error: 'unsupported' });
    let rec;
    try {
      rec = new Rec();
    } catch {
      return resolve({ error: 'unsupported' });
    }
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 5;
    let settled = false;
    const fin = (v) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        rec.abort();
      } catch {}
      resolve(v);
    };
    rec.onresult = (e) => {
      const heard = [];
      for (const res of e.results) for (const alt of res) heard.push(alt.transcript);
      fin({ heard });
    };
    rec.onerror = (e) => fin({ error: e.error || 'error' });
    rec.onend = () => fin({ error: 'no-speech' });
    const timer = setTimeout(() => fin({ error: 'timeout' }), timeoutMs);
    try {
      rec.start();
    } catch {
      fin({ error: 'start-failed' });
    }
  });
}
