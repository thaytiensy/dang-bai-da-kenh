import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { verifyWorkspacePlanActivationCodeServer } from '@/lib/billing/license-verify';
import { SUBSCRIPTION_PLANS } from '@/lib/constants/plans';
import { fail, fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { upgradePlanSchema } from '@/lib/validation/schemas';

export async function GET() {
  return ok({
    plans: Object.values(SUBSCRIPTION_PLANS),
  });
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'OWNER' });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = upgradePlanSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    const { planTier, action, billingCycle = 'monthly', orderCode, activationCode } = parsed.data;
    const workspaceId = tenant.ctx.workspace.id;

    // 1. Chuyển về gói Miễn phí được phép thực hiện trực tiếp
    if (planTier === 'FREE' || action === 'downgrade') {
      const workspace = await appRuntime.upgradeWorkspacePlan(workspaceId, 'FREE');
      const quota = await appRuntime.getUsageQuota(workspace.id);
      return ok(
        {
          workspace,
          plan: SUBSCRIPTION_PLANS[workspace.planTier],
          quota,
        },
        { workspaceId: workspace.id }
      );
    }

    // 2. Tạo đơn thanh toán PENDING thật trong PostgreSQL
    if (action === 'create_order') {
      const order = await appRuntime.createBillingOrder({
        workspaceId,
        userId: tenant.ctx.user.id,
        planTier,
        billingCycle,
      });
      return ok(
        {
          paymentRequired: true,
          order,
          plan: SUBSCRIPTION_PLANS[planTier],
          message: `Đã tạo đơn ${order.orderCode} cho gói ${SUBSCRIPTION_PLANS[planTier].name}. Vui lòng thanh toán và nhập mã kích hoạt để nâng cấp.`,
        },
        { status: 201, workspaceId }
      );
    }

    // 3. Kiểm tra trạng thái đơn hàng đã đối soát thanh toán trong DB
    if (action === 'verify_order') {
      if (!orderCode) {
        return fail(400, 'MISSING_ORDER_CODE', 'Thiếu mã đơn hàng cần kiểm tra.', { workspaceId });
      }
      const order = await appRuntime.findBillingOrderByCode(workspaceId, orderCode);
      if (!order) {
        return fail(404, 'ORDER_NOT_FOUND', `Không tìm thấy đơn thanh toán ${orderCode}.`, {
          workspaceId,
        });
      }
      if (order.status !== 'PAID') {
        return fail(
          402,
          'PAYMENT_NOT_CONFIRMED',
          `Đơn ${order.orderCode} (${order.amountVnd.toLocaleString('vi-VN')}đ) đang ở trạng thái chờ đối soát thanh toán. Vui lòng nhập mã kích hoạt sau khi chuyển khoản.`,
          { workspaceId, details: { orderCode: order.orderCode, status: order.status } }
        );
      }
      const workspace = await appRuntime.upgradeWorkspacePlan(workspaceId, order.planTier);
      const quota = await appRuntime.getUsageQuota(workspace.id);
      return ok(
        {
          workspace,
          plan: SUBSCRIPTION_PLANS[workspace.planTier],
          quota,
          order,
        },
        { workspaceId: workspace.id }
      );
    }

    // 4. Nâng cấp gói trả phí (STARTER / PRO / BUSINESS) bắt buộc có mã kích hoạt hợp lệ hoặc đơn đã PAID
    if (orderCode) {
      const existingOrder = await appRuntime.findBillingOrderByCode(workspaceId, orderCode);
      if (existingOrder && existingOrder.status === 'PAID' && existingOrder.planTier === planTier) {
        const workspace = await appRuntime.upgradeWorkspacePlan(workspaceId, planTier);
        const quota = await appRuntime.getUsageQuota(workspace.id);
        return ok(
          {
            workspace,
            plan: SUBSCRIPTION_PLANS[workspace.planTier],
            quota,
            order: existingOrder,
          },
          { workspaceId: workspace.id }
        );
      }
    }

    if (!activationCode) {
      return fail(
        402,
        'PAYMENT_REQUIRED',
        `Gói ${SUBSCRIPTION_PLANS[planTier].name} yêu cầu thanh toán hoặc mã kích hoạt hợp lệ từ máy chủ.`,
        { workspaceId }
      );
    }

    const verified = verifyWorkspacePlanActivationCodeServer(activationCode, planTier);
    if (!verified.ok) {
      return fail(
        403,
        'INVALID_ACTIVATION_CODE',
        `Mã kích hoạt không hợp lệ cho gói ${SUBSCRIPTION_PLANS[planTier].name}.`,
        { workspaceId }
      );
    }

    const paidOrder = await appRuntime.markBillingOrderPaid({
      workspaceId,
      userId: tenant.ctx.user.id,
      planTier,
      billingCycle,
      orderCode,
      activationCode: verified.code,
    });
    const workspace = await appRuntime.upgradeWorkspacePlan(workspaceId, planTier);
    const quota = await appRuntime.getUsageQuota(workspace.id);

    return ok(
      {
        workspace,
        plan: SUBSCRIPTION_PLANS[workspace.planTier],
        quota,
        order: paidOrder,
      },
      { workspaceId: workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
