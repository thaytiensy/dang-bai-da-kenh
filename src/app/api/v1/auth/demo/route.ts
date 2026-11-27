import { createSessionPayload, setSessionCookies, signSessionToken } from '@/lib/auth/session';
import { handleRouteError } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function POST() {
  try {
    const { user, workspace, membership, workspaces } =
      await appRuntime.createOrGetDemoSession();
    const session = createSessionPayload({
      userId: user.id,
      activeWorkspaceId: workspace.id,
      isDemo: true,
    });
    const token = signSessionToken(session);
    const quota = await appRuntime.getUsageQuota(workspace.id);

    const response = ok(
      {
        user,
        workspace,
        workspaces,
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
