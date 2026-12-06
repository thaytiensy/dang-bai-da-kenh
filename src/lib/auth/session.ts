import crypto from 'node:crypto';
import type { NextResponse } from 'next/server';
import type { SessionPayload } from '@/types/omni';

export const SESSION_COOKIE_NAME = 'dang_bai_phien';
export const ACTIVE_WORKSPACE_COOKIE_NAME = 'dang_bai_khong_gian';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

const globalForSecret = globalThis as unknown as {
  __dangBaiDevSessionSecret?: string;
};

export function getSessionSecret(): string {
  const envSecret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.AUTH_SESSION_SECRET?.trim() ||
    process.env.CRYPTO_MASTER_KEY?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';
  const isProdRuntime = process.env.VERCEL === '1' && !isBuildPhase;
  if (isProdRuntime) {
    throw new Error('Thiếu biến môi trường SESSION_SECRET hoặc AUTH_SESSION_SECRET trên môi trường chính thức.');
  }
  if (!globalForSecret.__dangBaiDevSessionSecret) {
    globalForSecret.__dangBaiDevSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForSecret.__dangBaiDevSessionSecret;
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

export function createSessionPayload(params: {
  userId: string;
  activeWorkspaceId: string;
  isDemo?: boolean;
}): SessionPayload {
  const now = Date.now();
  return {
    sessionId: crypto.randomUUID(),
    userId: params.userId,
    activeWorkspaceId: params.activeWorkspaceId,
    isDemo: Boolean(params.isDemo),
    issuedAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
}

export function signSessionToken(payload: SessionPayload): string {
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest();
  return `${encodedPayload}.${toBase64Url(sig)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return null;
  }
  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) {
    return null;
  }

  const expectedSig = toBase64Url(
    crypto.createHmac('sha256', getSessionSecret()).update(encodedPayload).digest()
  );

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(fromBase64Url(encodedPayload)) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.activeWorkspaceId !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookies<T>(
  response: NextResponse<T>,
  token: string,
  workspaceId: string
): NextResponse<T> {
  const isHttps =
    Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://')) ||
    process.env.VERCEL === '1';
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge,
  });

  response.cookies.set(ACTIVE_WORKSPACE_COOKIE_NAME, workspaceId, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge,
  });

  return response;
}

export function clearSessionCookies<T>(response: NextResponse<T>): NextResponse<T> {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(ACTIVE_WORKSPACE_COOKIE_NAME, '', {
    httpOnly: false,
    path: '/',
    maxAge: 0,
  });
  return response;
}
