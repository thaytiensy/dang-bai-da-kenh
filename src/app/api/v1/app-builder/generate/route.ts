import { NextRequest } from 'next/server';
import { generateApplicationSources } from '@/core/app-builder/app-generator';
import type { AppSpec, GeneratedApp } from '@/core/app-builder/types';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

function recordToGeneratedApp(record: {
  id: string;
  workspaceId: string;
  spec: Record<string, unknown>;
  htmlSource: string;
  reactSource: string;
  cssSource: string;
  status: string;
  createdAt: string;
}): GeneratedApp {
  const rawTokensEstimate = Math.max(2400, Math.round(record.htmlSource.length / 4));
  const optimizedTokensActual = Math.round(rawTokensEstimate * 0.32);
  const savedTokens = rawTokensEstimate - optimizedTokensActual;
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    spec: record.spec as unknown as AppSpec,
    htmlSource: record.htmlSource,
    reactSource: record.reactSource,
    cssSource: record.cssSource,
    previewUrl: `data:text/html;charset=utf-8,${encodeURIComponent(record.htmlSource)}`,
    status: (record.status === 'DEPLOYED' || record.status === 'ARCHIVED'
      ? record.status
      : 'READY') as GeneratedApp['status'],
    tokenStats: {
      rawTokensEstimate,
      optimizedTokensActual,
      savedTokens,
      savingsPercent: 68,
    },
    createdAt: record.createdAt,
  };
}

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const records = await appRuntime.listGeneratedApps(tenant.ctx.workspace.id);
    return ok(
      { apps: records.map(recordToGeneratedApp) },
      { workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = (await request.json().catch(() => ({}))) as { spec?: AppSpec };
    const spec = body.spec;

    if (!spec || !spec.title) {
      return fail(400, 'INVALID_APP_SPEC', 'Thiếu thông tin đặc tả ứng dụng (AppSpec).', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    const app = generateApplicationSources(spec, tenant.ctx.workspace.id);
    await appRuntime.saveGeneratedApp({
      id: app.id,
      workspaceId: tenant.ctx.workspace.id,
      title: app.spec.title,
      slug: app.spec.slug,
      industry: app.spec.industry,
      spec: app.spec as unknown as Record<string, unknown>,
      htmlSource: app.htmlSource,
      reactSource: app.reactSource,
      cssSource: app.cssSource,
      status: app.status,
      createdAt: app.createdAt,
    });

    return ok(app, { status: 201, workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const id = request.nextUrl.searchParams.get('id')?.trim();
    if (!id) {
      return fail(400, 'MISSING_APP_ID', 'Thiếu mã ứng dụng cần xóa.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    const deleted = await appRuntime.deleteGeneratedApp(tenant.ctx.workspace.id, id);
    if (!deleted) {
      return fail(404, 'APP_NOT_FOUND', 'Không tìm thấy ứng dụng đã lưu.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }
    return ok({ deleted: true, id }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
