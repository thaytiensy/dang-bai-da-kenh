import { NextRequest } from 'next/server';
import {
  computeBotFleetFromStats,
  getTotalSystemTokensSaved,
} from '@/core/app-builder/bot-registry';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const counters = await appRuntime.getBotFleetStats(tenant.ctx.workspace.id);
    const bots = computeBotFleetFromStats(counters);
    const stats = getTotalSystemTokensSaved(bots);

    return ok(
      {
        bots,
        stats,
        counters,
        tokenOptimizationActive: true,
      },
      { workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
