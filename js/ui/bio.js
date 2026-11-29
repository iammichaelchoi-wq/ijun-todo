// 엄마 지문 확인 (WebAuthn — 태블릿에 등록된 지문·얼굴 잠금을 쓴다. 서버 없이 기기 안에서만)
// 비밀번호는 아이가 옆에서 보고 외우기 쉬워서, 엄마 검사는 지문으로도 할 수 있게 한다.
// 지문이 안 되면(취소·다른 기기·백업 복원) 언제든 비밀번호로 넘어간다.

const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** 이 기기에서 지문(화면 잠금 생체 인증)을 쓸 수 있나 */
export async function bioSupported() {
  try {
    return Boolean(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()));
  } catch {
    return false;
  }
}

/** 지문 등록 → 저장할 id (실패하면 throw) */
export async function bioRegister() {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: rand(32),
      rp: { name: '이준이 할 일' },
      user: { id: rand(16), name: 'parent', displayName: '엄마 아빠' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      attestation: 'none',
      timeout: 60_000,
    },
  });
  return toB64(cred.rawId);
}

/** 지문 확인. 통과하면 true, 취소·실패면 false */
export async function bioVerify(id) {
  try {
    const cred = await navigator.credentials.get({
      publicKey: {
        challenge: rand(32),
        allowCredentials: [{ type: 'public-key', id: fromB64(id), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    const flags = new Uint8Array(cred.response.authenticatorData)[32];
    return Boolean(flags & 0x04); // UV: 지문·얼굴 등으로 본인 확인을 했다
  } catch {
    return false;
  }
}
