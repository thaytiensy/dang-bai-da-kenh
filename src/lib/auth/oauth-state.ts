import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import type { AuthMode, ChannelId } from '@/types/omni';
import { getSessionSecret } from './session';

export const OAUTH_NONCE_COOKIE_NAME = 'dang_bai_oauth_nonce';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 phút

export interface OAuthStatePayload {
  workspaceId: string;
  userId: string;
  channel: ChannelId;
  mode: AuthMode;
  nonce: string;
  iat: number;
  exp: number;
}

const globalForOAuthNonces = globalThis as unknown as {
  __dangBaiConsumedOAuthNonces?: Map<string, number>;
};

function getConsumedNonceStore(): Map<string, number> {
  if (!globalForOAuthNonces.__dangBaiConsumedOAuthNonces) {
    globalForOAuthNonces.__dangBaiConsumedOAuthNonces = new Map<string, number>();
  }
  const now = Date.now();
  for (const [nonce, exp] of globalForOAuthNonces.__dangBaiConsumedOAuthNonces.entries()) {
    if (exp <= now) {
      globalForOAuthNonces.__dangBaiConsumedOAuthNonces.delete(nonce);
    }
  }
  return globalForOAuthNonces.__dangBaiConsumedOAuthNonces;
}

export function clearOAuthNoncesForTests(): void {
  globalForOAuthNonces.__dangBaiConsumedOAuthNonces?.clear();
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64').toString('utf8');
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const pair of cookieHeader.split(';')) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    if (pair.slice(0, eqIdx).trim() === name) {
      return decodeURIComponent(pair.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function getOAuthNonceCookie(request: Request | NextRequest): string | null {
  if ('cookies' in request && typeof request.cookies?.get === 'function') {
    const val = request.cookies.get(OAUTH_NONCE_COOKIE_NAME)?.value;
    if (val) return val;
  }
  return parseCookieHeader(request.headers.get('cookie'), OAUTH_NONCE_COOKIE_NAME);
}

export function setOAuthNonceCookie<T>(response: NextResponse<T>, nonce: string): NextResponse<T> {
  const isHttps =
    Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://')) ||
    process.env.VERCEL === '1';

  response.cookies.set(OAUTH_NONCE_COOKIE_NAME, nonce, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
  });
  return response;
}

export function clearOAuthNonceCookie<T>(response: NextResponse<T>): NextResponse<T> {
  response.cookies.set(OAUTH_NONCE_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export function createSignedOAuthState(params: {
  workspaceId: string;
  userId: string;
  channel: ChannelId;
  mode: AuthMode;
}): { state: string; nonce: string; expiresAt: number } {
  const iat = Date.now();
  const exp = iat + OAUTH_STATE_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload: OAuthStatePayload = {
    workspaceId: params.workspaceId,
    userId: params.userId,
    channel: params.channel,
    mode: params.mode,
    nonce,
    iat,
    exp,
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const sig = toBase64Url(
    crypto.createHmac('sha256', getSessionSecret()).update(encodedPayload).digest()
  );
  return {
    state: `${encodedPayload}.${sig}`,
    nonce,
    expiresAt: exp,
  };
}

function buildOAuthStateError(
  status: 400 | 403,
  message: string
): { ok: false; status: 400 | 403; message: string } {
  return { ok: false, status, message };
}

export function verifySignedOAuthState(params: {
  state: string | undefined | null;
  expectedWorkspaceId: string;
  expectedUserId: string;
  expectedChannel: ChannelId;
  expectedMode: AuthMode;
  cookieNonce?: string | null;
  requireCookieNonce?: boolean;
  skipMemoryConsume?: boolean;
}): { ok: true; payload: OAuthStatePayload } | { ok: false; status: 400 | 403; message: string } {
  const { state } = params;
  if (!state || typeof state !== 'string' || !state.includes('.')) {
    return {
      ok: false,
      status: 400,
      message: 'Thiếu hoặc sai định dạng mã trạng thái OAuth (state).',
    };
  }

  const dotIdx = state.indexOf('.');
  const encodedPayload = state.slice(0, dotIdx);
  const providedSig = state.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) {
    return {
      ok: false,
      status: 400,
      message: 'Mã trạng thái OAuth (state) không hợp lệ.',
    };
  }

  const expectedSig = toBase64Url(
    crypto.createHmac('sha256', getSessionSecret()).update(encodedPayload).digest()
  );
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return {
      ok: false,
      status: 403,
      message: 'Chữ ký xác thực OAuth (state) không hợp lệ.',
    };
  }

  let payload: OAuthStatePayload;
  try {
    payload = JSON.parse(fromBase64Url(encodedPayload)) as OAuthStatePayload;
  } catch {
    return buildOAuthStateError(400, 'Không thể giải mã trạng thái OAuth (state).');
  }

  if (
    !payload ||
    typeof payload.workspaceId !== 'string' ||
    typeof payload.userId !== 'string' ||
    typeof payload.channel !== 'string' ||
    typeof payload.mode !== 'string' ||
    typeof payload.nonce !== 'string' ||
    typeof payload.exp !== 'number'
  ) {
    return {
      ok: false,
      status: 400,
      message: 'Dữ liệu trạng thái OAuth không đầy đủ.',
    };
  }

  if (payload.exp <= Date.now()) {
    return {
      ok: false,
      status: 400,
      message: 'Phiên xác thực OAuth đã hết hạn, vui lòng thử kết nối lại.',
    };
  }

  if (payload.workspaceId !== params.expectedWorkspaceId) {
    return {
      ok: false,
      status: 403,
      message: 'Mã trạng thái OAuth không khớp với không gian làm việc hiện tại.',
    };
  }

  if (payload.userId !== params.expectedUserId) {
    return {
      ok: false,
      status: 403,
      message: 'Mã trạng thái OAuth không thuộc về người dùng đang đăng nhập.',
    };
  }

  if (payload.channel !== params.expectedChannel || payload.mode !== params.expectedMode) {
    return {
      ok: false,
      status: 400,
      message: 'Mã trạng thái OAuth không khớp kênh hoặc chế độ kết nối đã chọn.',
    };
  }

  if (params.requireCookieNonce || params.cookieNonce) {
    const cookieVal = params.cookieNonce ?? '';
    const cookieBuf = Buffer.from(cookieVal, 'utf8');
    const nonceBuf = Buffer.from(payload.nonce, 'utf8');
    if (
      !cookieVal ||
      cookieBuf.length !== nonceBuf.length ||
      !crypto.timingSafeEqual(cookieBuf, nonceBuf)
    ) {
      return {
        ok: false,
        status: 403,
        message: 'Phiên trình duyệt OAuth không khớp hoặc thiếu cookie bảo vệ CSRF.',
      };
    }
  }

  if (!params.skipMemoryConsume) {
    const consumedStore = getConsumedNonceStore();
    if (consumedStore.has(payload.nonce)) {
      return {
        ok: false,
        status: 400,
        message: 'Mã trạng thái OAuth đã được sử dụng trước đó, vui lòng khởi tạo lại kết nối.',
      };
    }
    consumedStore.set(payload.nonce, payload.exp);
  }

  return { ok: true, payload };
}

export async function verifyAndConsumeOAuthState(
  params: {
    state: string | undefined | null;
    expectedWorkspaceId: string;
    expectedUserId: string;
    expectedChannel: ChannelId;
    expectedMode: AuthMode;
    cookieNonce?: string | null;
    requireCookieNonce?: boolean;
  },
  consumeNonceDb: (nonce: string, expiresAtIso: string) => Promise<boolean>
): Promise<{ ok: true; payload: OAuthStatePayload } | { ok: false; status: 400 | 403; message: string }> {
  const verified = verifySignedOAuthState({ ...params, skipMemoryConsume: true });
  if (!verified.ok) return verified;

  const isFresh = await consumeNonceDb(
    verified.payload.nonce,
    new Date(verified.payload.exp).toISOString()
  );
  if (!isFresh) {
    return {
      ok: false,
      status: 400,
      message: 'Mã trạng thái OAuth đã được sử dụng trước đó, vui lòng khởi tạo lại kết nối.',
    };
  }
  return verified;
}
