import { NextRequest } from 'next/server';
import {
  clearOAuthNonceCookie,
  getOAuthNonceCookie,
  verifySignedOAuthState,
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
  requireCookieNonce: boolean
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
  const stateCheck = verifySignedOAuthState({
    state: parsed.data.state,
    expectedWorkspaceId: tenant.ctx.workspace.id,
    expectedUserId: tenant.ctx.user.id,
    expectedChannel: channel,
    expectedMode: parsed.data.mode,
    cookieNonce,
    requireCookieNonce,
  });

  if (!stateCheck.ok) {
    const errRes = fail(stateCheck.status, 'INVALID_OAUTH_STATE', stateCheck.message, {
      workspaceId: tenant.ctx.workspace.id,
    });
    return clearOAuthNonceCookie(errRes);
  }

  const account = await appRuntime.connectAccount(tenant.ctx.workspace.id, {
    channel,
    authMode: parsed.data.mode,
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
    return await handleCallback(
      request,
      channel,
      {
        code: request.nextUrl.searchParams.get('code') ?? 'ma_xac_thuc_thu_nghiem',
        state: request.nextUrl.searchParams.get('state') ?? undefined,
        mode: request.nextUrl.searchParams.get('mode') ?? 'sandbox',
        accountName: request.nextUrl.searchParams.get('accountName') ?? undefined,
      },
      true
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return await handleCallback(request, channel, body, false);
  } catch (error) {
    return handleRouteError(error);
  }
}
