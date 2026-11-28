import { NextResponse } from 'next/server';
import { SYSTEM_BOTS, getTotalSystemTokensSaved } from '@/core/app-builder/bot-registry';

export async function GET() {
  const stats = getTotalSystemTokensSaved();
  return NextResponse.json({
    ok: true,
    data: {
      bots: SYSTEM_BOTS,
      stats,
      tokenOptimizationActive: true,
    },
  });
}
