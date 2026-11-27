import { NextRequest } from 'next/server';
import { createSessionPayload, setSessionCookies, signSessionToken } from '@/lib/auth/session';
import { handleRouteError } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { loginSchema } from '@/lib/validation/schemas';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error);
    }

    const { user, workspaces, activeWorkspace } = await appRuntime.loginUser(parsed.data);
    const session = createSessionPayload({
      userId: user.id,
      activeWorkspaceId: activeWorkspace.id,
      isDemo: Boolean(user.isDemo),
    });
    const token = signSessionToken(session);
    const quota = await appRuntime.getUsageQuota(activeWorkspace.id);

    const response = ok(
      {
        user,
        workspaces,
        activeWorkspace,
        quota,
        token,
      },
      { workspaceId: activeWorkspace.id }
    );

    return setSessionCookies(response, token, activeWorkspace.id);
  } catch (error) {
    return handleRouteError(error);
  }
}
