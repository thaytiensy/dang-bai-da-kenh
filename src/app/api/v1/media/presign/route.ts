import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { presignMediaSchema } from '@/lib/validation/schemas';

export async function POST(request: NextRequest) {
  try {
    const tenant = requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = presignMediaSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    const assetId = crypto.randomUUID();
    const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const objectKey = `khong-gian/${tenant.ctx.workspace.id}/phuong-tien/${assetId}-${safeName}`;
    const publicBase =
      process.env.R2_PUBLIC_BASE_URL || 'https://dang-bai-da-kenh.vercel.app/tep-mau';

    return ok(
      {
        assetId,
        workspaceId: tenant.ctx.workspace.id,
        objectKey,
        uploadUrl: `${publicBase}/tai-len/${objectKey}?chu-ky=thu-nghiem`,
        publicUrl: `${publicBase}/${objectKey}`,
        cropMode: parsed.data.cropMode,
        safeZoneSpec: {
          frameWidth: 1080,
          frameHeight: 1920,
          safeWidth: 860,
          safeHeight: 1180,
          margins: { top: 220, bottom: 520, left: 60, right: 160 },
        },
        expiresInSeconds: 900,
      },
      { status: 201, workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
