import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as { runImmediately?: boolean } | null;

    let jobs = await appRuntime.retryPostFailedOnly(
      tenant.ctx.user.id,
      tenant.ctx.workspace.id,
      id
    );

    if (body?.runImmediately) {
      await appRuntime.runDueCronJobs();
      const allJobs = await appRuntime.listJobs(tenant.ctx.workspace.id);
      jobs = allJobs.filter((j) => j.postId === id);
    }

    const post = await appRuntime.getPost(tenant.ctx.workspace.id, id);
    return ok({ jobs, post }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
