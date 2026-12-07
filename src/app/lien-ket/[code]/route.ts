import { NextRequest, NextResponse } from 'next/server';
import { appRuntime } from '@/lib/services/app-runtime';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ code: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { code } = await context.params;
  const referrer = request.headers.get('referer');
  const userAgent = request.headers.get('user-agent');
  const resolved = await appRuntime.resolveAndTrackShortLink(code, { referrer, userAgent });

  if (!resolved) {
    return NextResponse.redirect(new URL('/dang-nhap', request.url), { status: 302 });
  }

  return NextResponse.redirect(resolved.targetUrl, { status: 302 });
}
