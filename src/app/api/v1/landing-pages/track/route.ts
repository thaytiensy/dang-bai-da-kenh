import { NextRequest, NextResponse } from 'next/server';
import { appRuntime } from '@/lib/services/app-runtime';

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { slug?: string };
  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  if (!slug) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  await appRuntime.trackLandingPageCtaClick(slug);
  return NextResponse.json({ ok: true });
}
