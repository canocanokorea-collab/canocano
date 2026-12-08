import {
  createAdminToken,
  getMasterPassword,
  jsonResponse,
  preflightResponse,
  requireAdmin,
} from '../../_lib/auth';

const WRONG_PASSWORD_HEADERS = { 'Cache-Control': 'no-store' };

export async function onRequestPost(context: any) {
  try {
    const body = await context.request.json().catch(() => null);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!password) {
      return jsonResponse({ success: false, error: '비밀번호를 입력해 주세요.' }, 400);
    }

    if (password !== getMasterPassword(context.env)) {
      return jsonResponse(
        { success: false, error: '비밀번호가 일치하지 않습니다.' },
        401,
        WRONG_PASSWORD_HEADERS
      );
    }

    const { token, expiresAt } = await createAdminToken(context.env);

    return jsonResponse(
      {
        success: true,
        token,
        expiresAt,
        message: '로그인 성공',
      },
      200,
      WRONG_PASSWORD_HEADERS
    );
  } catch (e: any) {
    return jsonResponse({ success: false, error: e?.message || 'Error' }, 500);
  }
}

// 저장된 토큰이 아직 쓸 수 있는지 확인할 때 사용한다.
export async function onRequestGet(context: any) {
  const denied = await requireAdmin(context);
  if (denied) return denied;
  return jsonResponse({ success: true, authenticated: true }, 200, WRONG_PASSWORD_HEADERS);
}

export async function onRequestOptions() {
  return preflightResponse();
}
