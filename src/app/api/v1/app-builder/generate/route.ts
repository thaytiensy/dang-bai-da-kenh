import { NextRequest, NextResponse } from 'next/server';
import { generateApplicationSources } from '@/core/app-builder/app-generator';
import type { AppSpec } from '@/core/app-builder/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const spec: AppSpec = body.spec;
    const workspaceId = body.workspaceId || 'ws-default';

    if (!spec || !spec.title) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu thông tin đặc tả ứng dụng (AppSpec).' },
        { status: 400 }
      );
    }

    const app = generateApplicationSources(spec, workspaceId);

    return NextResponse.json({
      ok: true,
      data: app,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: 'Không thể sinh mã nguồn ứng dụng: ' + String(error) },
      { status: 400 }
    );
  }
}
