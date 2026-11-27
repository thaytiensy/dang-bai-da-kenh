import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { inviteMemberSchema, updateMemberRoleSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = await requireTenantContext(request, { workspaceIdOverride: id });
    if (!tenant.ok) return tenant.response;

    const members = await appRuntime.listMembers(id);
    return ok({ members }, { workspaceId: id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = await requireTenantContext(request, {
      workspaceIdOverride: id,
      minRole: 'ADMIN',
    });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = inviteMemberSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: id });
    }

    const member = await appRuntime.addMember(id, tenant.ctx.user.id, parsed.data);
    return ok({ member }, { status: 201, workspaceId: id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = await requireTenantContext(request, {
      workspaceIdOverride: id,
      minRole: 'ADMIN',
    });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = updateMemberRoleSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: id });
    }

    const member = await appRuntime.updateMemberRole(id, parsed.data.memberId, parsed.data.role);
    return ok({ member }, { workspaceId: id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = await requireTenantContext(request, {
      workspaceIdOverride: id,
      minRole: 'ADMIN',
    });
    if (!tenant.ok) return tenant.response;

    const memberId = request.nextUrl.searchParams.get('memberId')?.trim();
    if (!memberId) {
      return fail(400, 'MISSING_MEMBER_ID', 'Cần truyền mã thành viên cần xóa.', {
        workspaceId: id,
      });
    }

    await appRuntime.removeMember(id, memberId);
    return ok({ removed: true, memberId }, { workspaceId: id });
  } catch (error) {
    return handleRouteError(error);
  }
}
