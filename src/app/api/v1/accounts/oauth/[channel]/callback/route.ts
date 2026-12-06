import { NextRequest, NextResponse } from 'next/server';
import {
  exchangeProviderOAuthCode,
  getConfiguredProviderOAuth,
  getProviderOAuthEnvNames,
} from '@/lib/auth/oauth-providers';
import {
  clearOAuthNonceCookie,
  getOAuthNonceCookie,
  verifyAndConsumeOAuthState,
} from '@/lib/auth/oauth-state';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { CHANNEL_SPECS } from '@/lib/constants/plans';
import { fail, fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { channelIdSchema, oauthCallbackSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ channel: string }> };

async function handleCallback(
  request: NextRequest,
  channelParam: string,
  rawPayload: Record<string, unknown>,
  requireCookieNonce: boolean,
  isBrowserRedirect = false
) {
  const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
  if (!tenant.ok) return tenant.response;

  const channelParsed = channelIdSchema.safeParse(channelParam);
  if (!channelParsed.success) {
    return fail(400, 'INVALID_CHANNEL', `Kênh "${channelParam}" không được hỗ trợ.`, {
      workspaceId: tenant.ctx.workspace.id,
    });
  }

  const parsed = oauthCallbackSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
  }

  const channel = channelParsed.data;
  const cookieNonce = getOAuthNonceCookie(request);
  const stateCheck = await verifyAndConsumeOAuthState(
    {
      state: parsed.data.state,
      expectedWorkspaceId: tenant.ctx.workspace.id,
      expectedUserId: tenant.ctx.user.id,
      expectedChannel: channel,
      expectedMode: parsed.data.mode,
      cookieNonce,
      requireCookieNonce,
    },
    (nonce, expiresAtIso) => appRuntime.consumeOAuthNonce(nonce, expiresAtIso)
  );

  if (!stateCheck.ok) {
    const errRes = fail(stateCheck.status, 'INVALID_OAUTH_STATE', stateCheck.message, {
      workspaceId: tenant.ctx.workspace.id,
    });
    return clearOAuthNonceCookie(errRes);
  }

  if (parsed.data.mode === 'live') {
    const providerConfig = getConfiguredProviderOAuth(channel);
    if (!providerConfig) {
      const envNames = getProviderOAuthEnvNames(channel);
      return clearOAuthNonceCookie(
        fail(
          400,
          'OAUTH_NOT_CONFIGURED',
          `Kênh ${CHANNEL_SPECS[channel].label} chưa có khóa OAuth thật (${envNames.clientIdEnv}, ${envNames.clientSecretEnv}).`,
          { workspaceId: tenant.ctx.workspace.id }
        )
      );
    }

    if (!parsed.data.code || parsed.data.code === 'sandbox_ok' || parsed.data.code === 'ma_xac_thuc_thu_nghiem') {
      return clearOAuthNonceCookie(
        fail(400, 'INVALID_OAUTH_CODE', 'Thiếu mã xác thực OAuth hợp lệ từ nhà cung cấp.', {
          workspaceId: tenant.ctx.workspace.id,
        })
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
    const redirectUri = `${baseUrl}/api/v1/accounts/oauth/${channel}/callback`;
    const exchanged = await exchangeProviderOAuthCode({
      config: providerConfig,
      code: parsed.data.code,
      redirectUri,
    });

    const account = await appRuntime.connectAccount(tenant.ctx.workspace.id, {
      channel,
      authMode: 'live',
      accountName: exchanged.displayName,
      accountHandle: exchanged.accountHandle,
      externalAccountId: exchanged.externalAccountId,
      replaceExistingChannel: true,
      realTokens: {
        accessToken: exchanged.accessToken,
        refreshToken: exchanged.refreshToken,
        expiresInSeconds: exchanged.expiresInSeconds,
        metadata: exchanged.metadata,
      },
    });

    if (isBrowserRedirect) {
      const redirectTarget = new URL('/ket-noi-kenh', baseUrl);
      redirectTarget.searchParams.set('ket_noi', 'thanh_cong');
      redirectTarget.searchParams.set('kenh', channel);
      return clearOAuthNonceCookie(NextResponse.redirect(redirectTarget));
    }

    return clearOAuthNonceCookie(
      ok(
        { connected: true, account },
        { status: 201, workspaceId: tenant.ctx.workspace.id }
      )
    );
  }

  const account = await appRuntime.connectAccount(tenant.ctx.workspace.id, {
    channel,
    authMode: 'sandbox',
    accountName:
      parsed.data.accountName ||
      `${tenant.ctx.workspace.brandName} · ${CHANNEL_SPECS[channel].label}`,
    accountHandle: `@${tenant.ctx.workspace.slug.slice(0, 18)}`,
  });

  const response = ok(
    {
      connected: true,
      account,
    },
    { status: 201, workspaceId: tenant.ctx.workspace.id }
  );
  return clearOAuthNonceCookie(response);
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    const providerError = request.nextUrl.searchParams.get('error');
    if (providerError) {
      return clearOAuthNonceCookie(
        fail(400, 'OAUTH_PROVIDER_DENIED', `Nhà cung cấp từ chối cấp quyền: ${providerError}.`)
      );
    }
    const modeParam = request.nextUrl.searchParams.get('mode') ?? (request.nextUrl.searchParams.get('code') === 'sandbox_ok' ? 'sandbox' : 'live');
    const acceptHeader = request.headers.get('accept') || '';
    const isBrowserRedirect = modeParam === 'live' && acceptHeader.includes('text/html');

    return await handleCallback(
      request,
      channel,
      {
        code: request.nextUrl.searchParams.get('code') ?? undefined,
        state: request.nextUrl.searchParams.get('state') ?? undefined,
        mode: modeParam,
        accountName: request.nextUrl.searchParams.get('accountName') ?? undefined,
      },
      true,
      isBrowserRedirect
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return await handleCallback(request, channel, body, false, false);
  } catch (error) {
    return handleRouteError(error);
  }
}
