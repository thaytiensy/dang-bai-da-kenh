import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { createPostSchema } from '@/lib/validation/schemas';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const posts = await appRuntime.listPosts(tenant.ctx.workspace.id);
    return ok(
      { posts },
      {
        workspaceId: tenant.ctx.workspace.id,
        pagination: { total: posts.length, page: 1, pageSize: posts.length || 20 },
      }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    const post = await appRuntime.createPost(
      tenant.ctx.workspace.id,
      tenant.ctx.user.id,
      parsed.data
    );
    return ok({ post }, { status: 201, workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
