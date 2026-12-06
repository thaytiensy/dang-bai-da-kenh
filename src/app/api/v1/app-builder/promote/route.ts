import { NextRequest } from 'next/server';
import { buildCampaignFromGeneratedApp } from '@/core/app-builder/campaign-linker';
import type { GeneratedApp } from '@/core/app-builder/types';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, ok } from '@/lib/http/response';
import type { Workspace } from '@/types/saas';

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = (await request.json().catch(() => ({}))) as {
      app?: GeneratedApp;
      workspace?: Workspace;
    };
    if (!body.app || !body.workspace) {
      return fail(400, 'MISSING_PAYLOAD', 'Thiếu thông tin app hoặc workspace.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    const campaign = buildCampaignFromGeneratedApp(body.app, body.workspace);
    return ok(campaign, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
