import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, ok } from '@/lib/http/response';

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const body = (await request.json().catch(() => ({}))) as {
      mode?: 'qr_check' | 'activation_code';
      orderCode?: string;
      activationCode?: string;
      billingCycle?: 'monthly' | 'yearly';
    };

    if (body.mode === 'qr_check') {
      const orderCode = (body.orderCode || '').trim();
      return fail(
        402,
        'PAYMENT_NOT_CONFIRMED',
        `Chưa ghi nhận xác nhận thanh toán tự động cho đơn ${orderCode || 'PRO'}. Vui lòng liên hệ quản trị viên để cấp mã kích hoạt sau khi chuyển khoản.`,
        { workspaceId: tenant.ctx.workspace.id }
      );
    }

    const code = (body.activationCode || '').trim().toUpperCase();
    if (!code) {
      return fail(400, 'MISSING_ACTIVATION_CODE', 'Vui lòng nhập mã kích hoạt Pro.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    const configuredCodes = (process.env.PRO_ACTIVATION_CODES || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const serverSecret = process.env.PRO_LICENSE_SECRET?.trim();
    let matched = false;
    let billingCycle: 'monthly' | 'yearly' = 'monthly';

    if (configuredCodes.length > 0 && configuredCodes.includes(code)) {
      matched = true;
      billingCycle = code.includes('-YR') || code.includes('YEAR') ? 'yearly' : 'monthly';
    } else if (serverSecret) {
      const parts = code.split('-');
      if (parts.length === 3 && parts[0] === 'PRO') {
        const expected = crypto
          .createHmac('sha256', serverSecret)
          .update(`PRO-${parts[1]}`)
          .digest('hex')
          .slice(0, 4)
          .toUpperCase();
        if (expected === parts[2]) {
          matched = true;
          billingCycle = parts[1]!.endsWith('Y') ? 'yearly' : 'monthly';
        }
      }
    }

    if (!matched) {
      return fail(
        403,
        'INVALID_ACTIVATION_CODE',
        'Mã kích hoạt Pro không hợp lệ hoặc chưa được máy chủ cấp phép.',
        { workspaceId: tenant.ctx.workspace.id }
      );
    }

    return ok(
      {
        activated: true,
        billingCycle,
        orderCode: code,
        message: 'Đã xác thực mã kích hoạt Pro từ máy chủ thành công.',
      },
      { workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
