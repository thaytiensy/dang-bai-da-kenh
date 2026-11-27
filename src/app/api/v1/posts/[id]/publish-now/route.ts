import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { schedulePostSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = schedulePostSchema.safeParse({ ...(body ?? {}), publishNow: true });
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    await appRuntime.schedulePost(tenant.ctx.workspace.id, id, tenant.ctx.user.id, {
      ...parsed.data,
      publishNow: true,
    });
    const execution = await appRuntime.runDueCronJobs();
    const post = await appRuntime.getPost(tenant.ctx.workspace.id, id);
    const allJobs = await appRuntime.listJobs(tenant.ctx.workspace.id);
    const jobs = allJobs.filter((j) => j.postId === id);
    const quota = await appRuntime.getUsageQuota(tenant.ctx.workspace.id);

    return ok({ post, jobs, quota, execution }, { status: 201, workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
