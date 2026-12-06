import { NextRequest } from 'next/server';
import { processConsultationDialogue } from '@/core/app-builder/consultant-engine';
import type { AppSpec } from '@/core/app-builder/types';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, ok } from '@/lib/http/response';

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = (await request.json().catch(() => ({}))) as {
      text?: string;
      spec?: AppSpec | null;
      historyCount?: number;
    };
    const userText = (body.text || '').trim();
    if (!userText) {
      return fail(400, 'MISSING_TEXT', 'Vui lòng nhập nội dung trao đổi.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    const result = processConsultationDialogue(
      userText,
      body.spec ?? null,
      Number(body.historyCount || 0)
    );

    return ok(result, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
