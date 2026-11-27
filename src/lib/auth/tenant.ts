import type { NextRequest, NextResponse } from 'next/server';
import { ROLE_LABELS, ROLE_RANK, SUBSCRIPTION_PLANS } from '@/lib/constants/plans';
import { fail } from '@/lib/http/response';
import { appRuntime, StoreError } from '@/lib/services/app-runtime';
import {
  ACTIVE_WORKSPACE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth/session';
import type { ApiResponse, SessionPayload, TenantContext, User, WorkspaceRole } from '@/types/omni';

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

function getCookieValue(request: Request | NextRequest, name: string): string | null {
  if ('cookies' in request && typeof request.cookies?.get === 'function') {
    const val = request.cookies.get(name)?.value;
    if (val) return val;
  }
  return parseCookieHeader(request.headers.get('cookie'), name);
}

export function extractSessionToken(request: Request | NextRequest): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return getCookieValue(request, SESSION_COOKIE_NAME);
}

export async function requireAuth(
  request: Request | NextRequest
): Promise<
  | { ok: true; user: User; session: SessionPayload }
  | { ok: false; response: NextResponse<ApiResponse<never>> }
> {
  const token = extractSessionToken(request);
  const session = verifySessionToken(token);
  if (!session) {
    return {
      ok: false,
      response: fail(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.'),
    };
  }

  let user = await appRuntime.getUserById(session.userId);
  if (!user && session.isDemo) {
    const demo = await appRuntime.createOrGetDemoSession();
    user = (await appRuntime.getUserById(session.userId)) ?? demo.user;
  }
  if (!user) {
    return {
      ok: false,
      response: fail(401, 'UNAUTHORIZED', 'Tài khoản phiên đăng nhập không còn tồn tại.'),
    };
  }
  return { ok: true, user, session };
}

export async function requireTenantContext(
  request: Request | NextRequest,
  options?: {
    minRole?: WorkspaceRole;
    allowedRoles?: WorkspaceRole[];
    workspaceIdOverride?: string;
  }
): Promise<
  | { ok: true; ctx: TenantContext }
  | { ok: false; response: NextResponse<ApiResponse<never>> }
> {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth;
  }

  const headerWorkspaceId = request.headers.get('x-workspace-id')?.trim();
  const cookieWorkspaceId = getCookieValue(request, ACTIVE_WORKSPACE_COOKIE_NAME)?.trim();
  const workspaceId =
    options?.workspaceIdOverride?.trim() ||
    headerWorkspaceId ||
    cookieWorkspaceId ||
    auth.session.activeWorkspaceId;

  if (!workspaceId) {
    return {
      ok: false,
      response: fail(400, 'WORKSPACE_REQUIRED', 'Thiếu mã không gian làm việc.'),
    };
  }

  let workspace = await appRuntime.getWorkspaceById(workspaceId);
  let membership = await appRuntime.getMembership(auth.user.id, workspaceId);

  if ((!workspace || !membership) && auth.session.isDemo) {
    const demo = await appRuntime.createOrGetDemoSession();
    workspace = demo.workspace;
    membership = demo.membership;
  }

  if (!workspace || !membership) {
    return {
      ok: false,
      response: fail(
        403,
        'TENANT_ACCESS_DENIED',
        'Bạn không có quyền truy cập vào không gian làm việc này.',
        { workspaceId }
      ),
    };
  }

  if (options?.allowedRoles && !options.allowedRoles.includes(membership.role)) {
    return {
      ok: false,
      response: fail(
        403,
        'INSUFFICIENT_ROLE',
        `Vai trò ${ROLE_LABELS[membership.role]} không được phép thực hiện thao tác này.`,
        { workspaceId }
      ),
    };
  }

  if (options?.minRole && ROLE_RANK[membership.role] < ROLE_RANK[options.minRole]) {
    return {
      ok: false,
      response: fail(
        403,
        'INSUFFICIENT_ROLE',
        `Cần quyền tối thiểu ${ROLE_LABELS[options.minRole]} (hiện tại: ${ROLE_LABELS[membership.role]}).`,
        { workspaceId }
      ),
    };
  }

  const plan = SUBSCRIPTION_PLANS[workspace.planTier];
  const quota = await appRuntime.getUsageQuota(workspace.id);

  return {
    ok: true,
    ctx: {
      user: auth.user,
      workspace,
      membership,
      plan,
      quota,
      session: auth.session,
    },
  };
}

export function handleRouteError(
  error: unknown,
  workspaceId?: string
): NextResponse<ApiResponse<never>> {
  if (error instanceof StoreError) {
    return fail(error.status, error.code, error.message, {
      details: error.details,
      workspaceId,
    });
  }
  const message = error instanceof Error ? error.message : 'Lỗi hệ thống nội bộ.';
  return fail(500, 'INTERNAL_SERVER_ERROR', message, { workspaceId });
}
