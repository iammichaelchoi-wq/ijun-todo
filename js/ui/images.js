// 부모 설정에서 올린 캐릭터 이미지 — IndexedDB 에 기기 안에만 저장 (인터넷에 올라가지 않음)

const DB = 'ijun-todo-images';
const STORE = 'images';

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
    const s = t.objectStore(STORE);
    const out = fn(s);
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
  });
}

export async function listImages() {
  try {
    return (await tx('readonly', (s) => s.getAll())) || [];
  } catch {
    return [];
  }
}

export const putImage = (rec) => tx('readwrite', (s) => s.put(rec));
export const deleteImage = (id) => tx('readwrite', (s) => s.delete(id));
export const clearImages = () => tx('readwrite', (s) => s.clear());

/** 큰 사진은 600px 로 줄여서 저장 (저장 공간 절약) */
export function shrink(file, max = 600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('변환 실패'))), 'image/png');
    };
    img.onerror = () => reject(new Error('이미지를 읽을 수 없어요'));
    img.src = URL.createObjectURL(file);
  });
}

export function blobToDataURL(blob) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.readAsDataURL(blob);
  });
}

export async function dataURLToBlob(url) {
  return (await fetch(url)).blob();
}
