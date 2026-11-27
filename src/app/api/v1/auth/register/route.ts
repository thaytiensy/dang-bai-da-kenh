import { NextRequest } from 'next/server';
import { createSessionPayload, setSessionCookies, signSessionToken } from '@/lib/auth/session';
import { handleRouteError } from '@/lib/auth/tenant';
import { ok, fromZodError } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { registerSchema } from '@/lib/validation/schemas';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error);
    }

    const { user, workspace, membership } = await appRuntime.registerUser(parsed.data);
    const session = createSessionPayload({
      userId: user.id,
      activeWorkspaceId: workspace.id,
      isDemo: false,
    });
    const token = signSessionToken(session);
    const quota = await appRuntime.getUsageQuota(workspace.id);

    const response = ok(
      {
        user,
        workspace,
        membership,
        quota,
        token,
      },
      { status: 201, workspaceId: workspace.id }
    );

    return setSessionCookies(response, token, workspace.id);
  } catch (error) {
    return handleRouteError(error);
  }
}
