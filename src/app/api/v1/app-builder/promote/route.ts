import { NextRequest, NextResponse } from 'next/server';
import { buildCampaignFromGeneratedApp } from '@/core/app-builder/campaign-linker';
import type { GeneratedApp } from '@/core/app-builder/types';
import type { Workspace } from '@/types/saas';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const app: GeneratedApp = body.app;
    const workspace: Workspace = body.workspace;

    if (!app || !workspace) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu thông tin app hoặc workspace.' },
        { status: 400 }
      );
    }

    const campaign = buildCampaignFromGeneratedApp(app, workspace);

    return NextResponse.json({
      ok: true,
      data: campaign,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: 'Không thể tạo chiến dịch quảng bá: ' + String(error) },
      { status: 400 }
    );
  }
}
