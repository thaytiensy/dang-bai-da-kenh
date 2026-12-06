import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { verifyCopilotActivationCodeServer } from '@/lib/billing/license-verify';
import { fail, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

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
      if (orderCode) {
        const order = await appRuntime.findBillingOrderByCode(tenant.ctx.workspace.id, orderCode);
        if (order && order.status === 'PAID') {
          const saved = await appRuntime.activateCopilotPro({
            userId: tenant.ctx.user.id,
            workspaceId: tenant.ctx.workspace.id,
            billingCycle: order.billingCycle,
            activationMethod: 'qr_instant',
            orderCode: order.orderCode,
          });
          return ok(
            {
              activated: true,
              subscription: saved,
              billingCycle: saved.billingCycle,
              orderCode: saved.orderCode,
              message: 'Đã xác nhận thanh toán đơn Pro và lưu vào cơ sở dữ liệu.',
            },
            { workspaceId: tenant.ctx.workspace.id }
          );
        }
      }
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

    const verified = verifyCopilotActivationCodeServer(code);
    if (!verified.ok) {
      return fail(
        403,
        'INVALID_ACTIVATION_CODE',
        'Mã kích hoạt Pro không hợp lệ hoặc chưa được máy chủ cấp phép.',
        { workspaceId: tenant.ctx.workspace.id }
      );
    }

    const saved = await appRuntime.activateCopilotPro({
      userId: tenant.ctx.user.id,
      workspaceId: tenant.ctx.workspace.id,
      billingCycle: verified.billingCycle,
      activationMethod: 'activation_code',
      orderCode: verified.code,
    });

    return ok(
      {
        activated: true,
        subscription: saved,
        billingCycle: saved.billingCycle,
        orderCode: saved.orderCode,
        message: 'Đã xác thực và lưu gói Trợ lý AI Pro xuống cơ sở dữ liệu thành công.',
      },
      { workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
