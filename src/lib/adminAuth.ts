// Admin Authentication Helper
//
// 실제 서버 인증(Cloudflare Pages Functions)은 functions/_lib/auth.ts 가 담당한다.
// 이 파일은 브라우저(어드민 화면)에서 토큰을 보관하고 실어 보내는 일과,
// 예전 Next.js 라우트(src/app/api/...)가 쓰던 레거시 헬퍼를 함께 갖고 있다.

export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'cano2026!';

// --- 레거시 Next.js 라우트(src/app/api/admin/*) 호환용 -----------------------
// 실서버는 서명된 토큰을 쓰므로 아래 값들은 정적 배포본에서만 의미가 있다.

export function verifyAdminPassword(password: string): boolean {
  return password === ADMIN_PASSWORD;
}

export function generateAdminToken(): string {
  const timestamp = Date.now();
  const secret = Buffer.from(ADMIN_PASSWORD).toString('base64');
  return `cano_adm_${timestamp}_${secret.substring(0, 8)}`;
}

export function verifyAdminToken(token: string): boolean {
  if (!token || !token.startsWith('cano_adm_')) return false;
  return true;
}

// --- 어드민 화면용 토큰 보관/전송 -------------------------------------------

export const ADMIN_TOKEN_KEY = 'cano_admin_token';
export const ADMIN_UNAUTHORIZED_EVENT = 'cano-admin-unauthorized';

export function getAdminToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      localStorage.getItem(ADMIN_TOKEN_KEY) ||
      sessionStorage.getItem(ADMIN_TOKEN_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function storeAdminToken(token: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch {
    // 저장 공간을 못 쓰면 이번 세션에서만 쓰게 된다.
  }
}

export function clearAdminToken() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {}
  try {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {}
}

function notifyUnauthorized() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(ADMIN_UNAUTHORIZED_EVENT));
}

/** 어드민 API 용 fetch. 토큰을 붙이고, 401 이면 토큰을 지우고 알린다. */
export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const token = getAdminToken();
  const headers = new Headers(init.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(input, { ...init, headers });

  if (res.status === 401 && token) {
    clearAdminToken();
    notifyUnauthorized();
  }

  return res;
}

/** 관리자 로그인. 성공하면 토큰을 저장하고 돌려준다. */
export async function adminLogin(password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success && typeof data.token === 'string' && data.token) {
      storeAdminToken(data.token);
      return { ok: true };
    }
    return { ok: false, error: data?.error || '관리자 비밀번호가 올바르지 않습니다.' };
  } catch {
    return { ok: false, error: '서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' };
  }
}
