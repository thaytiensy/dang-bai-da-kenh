import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { CHANNEL_SPECS } from '@/lib/constants/plans';
import { fail, fromZodError, ok } from '@/lib/http/response';
import { fallbackStore } from '@/lib/services/fallback-store';
import { channelIdSchema, oauthCallbackSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ channel: string }> };

async function handleCallback(
  request: NextRequest,
  channelParam: string,
  rawPayload: Record<string, unknown>
) {
  const tenant = requireTenantContext(request, { minRole: 'EDITOR' });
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
  const account = fallbackStore.connectAccount(tenant.ctx.workspace.id, {
    channel,
    authMode: parsed.data.mode,
    accountName:
      parsed.data.accountName ||
      `${tenant.ctx.workspace.brandName} · ${CHANNEL_SPECS[channel].label}`,
    accountHandle: `@${tenant.ctx.workspace.slug.slice(0, 18)}`,
  });

  return ok(
    {
      connected: true,
      account,
    },
    { status: 201, workspaceId: tenant.ctx.workspace.id }
  );
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    return await handleCallback(request, channel, {
      code: request.nextUrl.searchParams.get('code') ?? 'sandbox_auth_code',
      state: request.nextUrl.searchParams.get('state') ?? undefined,
      mode: request.nextUrl.searchParams.get('mode') ?? 'sandbox',
      accountName: request.nextUrl.searchParams.get('accountName') ?? undefined,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return await handleCallback(request, channel, body);
  } catch (error) {
    return handleRouteError(error);
  }
}
