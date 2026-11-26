import { createSessionPayload, setSessionCookies, signSessionToken } from '@/lib/auth/session';
import { handleRouteError } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { fallbackStore } from '@/lib/services/fallback-store';

export async function POST() {
  try {
    const { user, workspace, membership } = fallbackStore.createOrGetDemoSession();
    const session = createSessionPayload({
      userId: user.id,
      activeWorkspaceId: workspace.id,
      isDemo: true,
    });
    const token = signSessionToken(session);
    const quota = fallbackStore.getUsageQuota(workspace.id);

    const response = ok(
      {
        user,
        workspace,
        membership,
        quota,
        token,
      },
      { workspaceId: workspace.id }
    );

    return setSessionCookies(response, token, workspace.id);
  } catch (error) {
    return handleRouteError(error);
  }
}
