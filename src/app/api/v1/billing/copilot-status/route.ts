import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const subscription = await appRuntime.getCopilotSubscription(
      tenant.ctx.user.id,
      tenant.ctx.workspace.id
    );
    const mainPlanTier = tenant.ctx.workspace.planTier;
    const unifiedSubscription =
      mainPlanTier !== 'FREE'
        ? {
            ...subscription,
            tier: 'pro' as const,
            billingCycle: subscription.billingCycle ?? 'monthly',
            proActivatedAt: subscription.proActivatedAt ?? tenant.ctx.workspace.updatedAt,
            proExpiresAt: null,
          }
        : subscription;

    return ok(
      { subscription: unifiedSubscription, mainPlanTier },
      { workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action === 'record_free_run') {
      const subscription = await appRuntime.recordCopilotFreeRun(
        tenant.ctx.user.id,
        tenant.ctx.workspace.id
      );
      return ok({ subscription }, { workspaceId: tenant.ctx.workspace.id });
    }

    if (body.action === 'reset_to_free') {
      const subscription = await appRuntime.resetCopilotToFree(
        tenant.ctx.user.id,
        tenant.ctx.workspace.id
      );
      return ok({ subscription }, { workspaceId: tenant.ctx.workspace.id });
    }

    return fail(400, 'INVALID_ACTION', 'Hành động không hợp lệ.', {
      workspaceId: tenant.ctx.workspace.id,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
