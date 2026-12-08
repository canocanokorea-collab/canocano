// 어드민 API 공통 인증 헬퍼.
// functions/_lib 처럼 밑줄로 시작하는 폴더는 Pages 라우트로 노출되지 않는다.
// 토큰은 Web Crypto(HMAC-SHA256) 로 서명한 `{만료시각}.{서명}` 형식이라 따로 저장할 필요가 없다.

const DEFAULT_ADMIN_PASSWORD = 'cano2026!';
const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12시간

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function hmacSha256(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return toBase64Url(new Uint8Array(signature));
}

/** 로그인에 쓰는 마스터 비밀번호 (ADMIN_PASSWORD 가 없으면 기본값). */
export function getMasterPassword(env: any): string {
  const value = env?.ADMIN_PASSWORD;
  return typeof value === 'string' && value.length > 0 ? value : DEFAULT_ADMIN_PASSWORD;
}

/** 토큰 서명 키. ADMIN_API_TOKEN 이 있으면 그것을, 없으면 마스터 비밀번호를 쓴다. */
function getSigningSecret(env: any): string {
  const value = env?.ADMIN_API_TOKEN;
  if (typeof value === 'string' && value.length > 0) return value;
  return getMasterPassword(env);
}

function safeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createAdminToken(env: any): Promise<{ token: string; expiresAt: number }> {
  const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const payload = String(expiresAt);
  const signature = await hmacSha256(getSigningSecret(env), payload);
  return { token: `${payload}.${signature}`, expiresAt };
}

export async function verifyAdminToken(env: any, token: string | null | undefined): Promise<boolean> {
  if (!token || typeof token !== 'string') return false;

  // ADMIN_API_TOKEN 이 설정돼 있으면 그 값을 그대로 Bearer 토큰으로도 쓸 수 있게 한다.
  const staticToken = env?.ADMIN_API_TOKEN;
  if (typeof staticToken === 'string' && staticToken.length > 0 && safeEqual(token, staticToken)) {
    return true;
  }

  const dot = token.indexOf('.');
  if (dot <= 0 || dot === token.length - 1) return false;

  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!/^\d{1,12}$/.test(payload)) return false;

  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false;

  const expected = await hmacSha256(getSigningSecret(env), payload);
  return safeEqual(signature, expected);
}

export function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export function unauthorizedResponse(): Response {
  return jsonResponse({ success: false, error: '인증이 필요합니다.' }, 401);
}

export function preflightResponse(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

function readBearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization') || request.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

/**
 * 어드민 권한이 없으면 401 Response 를 돌려주고, 있으면 null 을 돌려준다.
 *   const denied = await requireAdmin(context);
 *   if (denied) return denied;
 */
export async function requireAdmin(context: any): Promise<Response | null> {
  const token = readBearerToken(context.request);
  if (!token) return unauthorizedResponse();
  const ok = await verifyAdminToken(context.env, token);
  return ok ? null : unauthorizedResponse();
}
