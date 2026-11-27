import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { SUBSCRIPTION_PLANS } from '@/lib/constants/plans';
import { fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { upgradePlanSchema } from '@/lib/validation/schemas';

export async function GET() {
  return ok({
    plans: Object.values(SUBSCRIPTION_PLANS),
  });
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'OWNER' });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = upgradePlanSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    const workspace = await appRuntime.upgradeWorkspacePlan(
      tenant.ctx.workspace.id,
      parsed.data.planTier
    );
    const quota = await appRuntime.getUsageQuota(workspace.id);

    return ok(
      {
        workspace,
        plan: SUBSCRIPTION_PLANS[workspace.planTier],
        quota,
      },
      { workspaceId: workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
