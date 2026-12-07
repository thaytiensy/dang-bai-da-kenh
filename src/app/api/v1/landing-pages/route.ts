import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { createLandingPageSchema } from '@/lib/validation/schemas';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const landingPages = await appRuntime.listLandingPages(tenant.ctx.workspace.id);
    return ok({ landingPages }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = createLandingPageSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    const landingPage = await appRuntime.createLandingPage(tenant.ctx.workspace.id, parsed.data);
    return ok({ landingPage }, { status: 201, workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
