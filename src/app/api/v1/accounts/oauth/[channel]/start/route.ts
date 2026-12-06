import { NextRequest } from 'next/server';
import {
  buildProviderAuthorizationUrl,
  getConfiguredProviderOAuth,
  getProviderOAuthEnvNames,
} from '@/lib/auth/oauth-providers';
import { createSignedOAuthState, setOAuthNonceCookie } from '@/lib/auth/oauth-state';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { CHANNEL_SPECS } from '@/lib/constants/plans';
import { fail, ok } from '@/lib/http/response';
import { channelIdSchema, oauthStartQuerySchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ channel: string }> };

async function handleStart(request: NextRequest, channelParam: string) {
  const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
  if (!tenant.ok) return tenant.response;

  const channelParsed = channelIdSchema.safeParse(channelParam);
  if (!channelParsed.success) {
    return fail(400, 'INVALID_CHANNEL', `Kênh "${channelParam}" không được hỗ trợ.`, {
      workspaceId: tenant.ctx.workspace.id,
    });
  }

  const queryParsed = oauthStartQuerySchema.safeParse({
    mode: request.nextUrl.searchParams.get('mode') ?? 'sandbox',
    redirectUri: request.nextUrl.searchParams.get('redirectUri') ?? undefined,
  });
  const mode = queryParsed.success ? queryParsed.data.mode : 'sandbox';
  const channel = channelParsed.data;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const callbackEndpoint = `${baseUrl}/api/v1/accounts/oauth/${channel}/callback`;

  if (mode === 'live') {
    const providerConfig = getConfiguredProviderOAuth(channel);
    if (!providerConfig) {
      const envNames = getProviderOAuthEnvNames(channel);
      return fail(
        400,
        'OAUTH_NOT_CONFIGURED',
        `Kênh ${CHANNEL_SPECS[channel].label} chưa có khóa OAuth thật (${envNames.clientIdEnv}, ${envNames.clientSecretEnv}).`,
        {
          workspaceId: tenant.ctx.workspace.id,
          details: {
            channel,
            requiredEnvVars: [envNames.clientIdEnv, envNames.clientSecretEnv],
            callbackUrl: callbackEndpoint,
          },
        }
      );
    }

    const { state, nonce, expiresAt } = createSignedOAuthState({
      workspaceId: tenant.ctx.workspace.id,
      userId: tenant.ctx.user.id,
      channel,
      mode: 'live',
    });

    const authorizationUrl = buildProviderAuthorizationUrl({
      config: providerConfig,
      redirectUri: callbackEndpoint,
      state,
    });

    const response = ok(
      {
        channel,
        channelLabel: CHANNEL_SPECS[channel].label,
        mode: 'live',
        state,
        expiresAt: new Date(expiresAt).toISOString(),
        authorizationUrl,
        callbackUrl: callbackEndpoint,
      },
      { workspaceId: tenant.ctx.workspace.id }
    );
    return setOAuthNonceCookie(response, nonce);
  }

  const { state, nonce, expiresAt } = createSignedOAuthState({
    workspaceId: tenant.ctx.workspace.id,
    userId: tenant.ctx.user.id,
    channel,
    mode: 'sandbox',
  });

  const callbackUrl = `${callbackEndpoint}?state=${encodeURIComponent(state)}&code=sandbox_ok&mode=sandbox`;

  const response = ok(
    {
      channel,
      channelLabel: CHANNEL_SPECS[channel].label,
      mode: 'sandbox',
      state,
      expiresAt: new Date(expiresAt).toISOString(),
      authorizationUrl: callbackUrl,
      callbackUrl,
    },
    { workspaceId: tenant.ctx.workspace.id }
  );

  return setOAuthNonceCookie(response, nonce);
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    return await handleStart(request, channel);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    return await handleStart(request, channel);
  } catch (error) {
    return handleRouteError(error);
  }
}
