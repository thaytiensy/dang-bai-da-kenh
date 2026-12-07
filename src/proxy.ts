import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/auth/session';

const PUBLIC_API_PATHS = new Set([
  '/api/v1/health',
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/logout',
  '/api/v1/auth/demo',
  '/api/v1/billing/plans',
  '/api/v1/cron/publish',
  '/api/v1/webhook-inbound',
  '/api/v1/ingest-url',
  '/api/v1/landing-pages/track',
]);

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();

  if (pathname.startsWith('/api/v1/') && !PUBLIC_API_PATHS.has(pathname)) {
    const hasBearer = Boolean(request.headers.get('authorization')?.toLowerCase().startsWith('bearer '));
    const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    const hasApiKey = Boolean(request.headers.get('x-api-key'));

    if (!hasBearer && !hasCookie && !hasApiKey) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Vui lòng đăng nhập trước khi sử dụng tính năng này.',
          },
          meta: {
            requestId,
            timestamp: new Date().toISOString(),
          },
        },
        { status: 401 }
      );
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/api/v1/:path*'],
};
