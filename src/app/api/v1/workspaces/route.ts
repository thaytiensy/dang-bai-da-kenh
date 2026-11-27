import { NextRequest } from 'next/server';
import { handleRouteError, requireAuth } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { createWorkspaceSchema } from '@/lib/validation/schemas';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (!auth.ok) return auth.response;

    const workspaces = await appRuntime.listWorkspacesForUser(auth.user.id);
    return ok({
      workspaces,
      activeWorkspaceId: auth.session.activeWorkspaceId,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error);
    }

    const result = await appRuntime.createWorkspace(auth.user.id, parsed.data);
    return ok(result, { status: 201, workspaceId: result.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
