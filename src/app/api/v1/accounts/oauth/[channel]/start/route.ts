import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { CHANNEL_SPECS } from '@/lib/constants/plans';
import { fail, ok } from '@/lib/http/response';
import { channelIdSchema, oauthStartQuerySchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ channel: string }> };

function handleStart(request: NextRequest, channelParam: string) {
  const tenant = requireTenantContext(request, { minRole: 'EDITOR' });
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
  const state = Buffer.from(
    JSON.stringify({
      workspaceId: tenant.ctx.workspace.id,
      channel,
      mode,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const callbackUrl = `${baseUrl}/api/v1/accounts/oauth/${channel}/callback?state=${encodeURIComponent(state)}&code=sandbox_ok&mode=${mode}`;

  return ok(
    {
      channel,
      channelLabel: CHANNEL_SPECS[channel].label,
      mode,
      state,
      authorizationUrl: callbackUrl,
      callbackUrl,
    },
    { workspaceId: tenant.ctx.workspace.id }
  );
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    return handleStart(request, channel);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { channel } = await context.params;
    return handleStart(request, channel);
  } catch (error) {
    return handleRouteError(error);
  }
}
