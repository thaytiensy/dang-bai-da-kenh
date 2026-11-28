import { NextRequest, NextResponse } from 'next/server';
import { processConsultationDialogue } from '@/core/app-builder/consultant-engine';
import type { AppSpec } from '@/core/app-builder/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userText = body.text || '';
    const existingSpec: AppSpec | null = body.spec || null;
    const historyCount = Number(body.historyCount || 0);

    const result = processConsultationDialogue(userText, existingSpec, historyCount);

    return NextResponse.json({
      ok: true,
      data: result,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: 'Không thể xử lý đối thoại tư vấn: ' + String(error) },
      { status: 400 }
    );
  }
}
