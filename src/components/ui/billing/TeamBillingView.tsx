'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CreditCard,
  Crown,
  KeyRound,
  Loader2,
  MailPlus,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { PlanTier, Workspace, WorkspaceRole } from '@/types/saas';
import { PLAN_SPECS } from '@/lib/constants/saas-specs';
import { PLAN_LABELS, ROLE_LABELS } from '@/utils/labels';

export interface PlanChangeOptions {
  action?: 'create_order' | 'verify_order' | 'activate' | 'downgrade';
  billingCycle?: 'monthly' | 'yearly';
  orderCode?: string;
  activationCode?: string;
}

export interface PlanChangeResult {
  ok: boolean;
  message?: string;
  order?: {
    orderCode: string;
    amountVnd: number;
    status: string;
  };
}

interface TeamBillingViewProps {
  workspace: Workspace;
  onChangePlan: (tier: PlanTier, options?: PlanChangeOptions) => Promise<PlanChangeResult> | void;
  onInviteMember: (email: string, role: WorkspaceRole) => void;
  onChangeMemberRole: (memberId: string, role: WorkspaceRole) => void;
  onRemoveMember: (memberId: string) => void;
}

const PLAN_ORDER: PlanTier[] = ['FREE', 'STARTER', 'PRO', 'BUSINESS'];

function formatPriceVnd(amount: number): string {
  if (amount === 0) return '0đ';
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export const TeamBillingView: React.FC<TeamBillingViewProps> = ({
  workspace,
  onChangePlan,
  onInviteMember,
  onChangeMemberRole,
  onRemoveMember,
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('EDITOR');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [checkoutTier, setCheckoutTier] = useState<PlanTier | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<{
    orderCode: string;
    amountVnd: number;
  } | null>(null);
  const [activationCode, setActivationCode] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutFeedback, setCheckoutFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const handleSelectPlan = async (tier: PlanTier) => {
    if (tier === 'FREE') {
      await onChangePlan('FREE', { action: 'downgrade' });
      return;
    }
    setCheckoutTier(tier);
    setCheckoutOrder(null);
    setActivationCode('');
    setCheckoutFeedback(null);
    setCheckoutBusy(true);
    try {
      const res = await onChangePlan(tier, {
        action: 'create_order',
        billingCycle,
      });
      if (res && res.order) {
        setCheckoutOrder({
          orderCode: res.order.orderCode,
          amountVnd: res.order.amountVnd,
        });
      } else if (res && !res.ok && res.message) {
        setCheckoutFeedback({ ok: false, text: res.message });
      }
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleVerifyPaidOrder = async () => {
    if (!checkoutTier || !checkoutOrder) return;
    setCheckoutBusy(true);
    setCheckoutFeedback(null);
    try {
      const res = await onChangePlan(checkoutTier, {
        action: 'verify_order',
        orderCode: checkoutOrder.orderCode,
      });
      if (res?.ok) {
        setCheckoutTier(null);
      } else {
        setCheckoutFeedback({
          ok: false,
          text:
            res?.message ||
            `Đơn ${checkoutOrder.orderCode} chưa có xác nhận thanh toán từ máy chủ.`,
        });
      }
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleActivatePaidPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutTier || !activationCode.trim()) return;
    setCheckoutBusy(true);
    setCheckoutFeedback(null);
    try {
      const res = await onChangePlan(checkoutTier, {
        action: 'activate',
        billingCycle,
        orderCode: checkoutOrder?.orderCode,
        activationCode: activationCode.trim(),
      });
      if (res?.ok) {
        setCheckoutTier(null);
      } else {
        setCheckoutFeedback({
          ok: false,
          text: res?.message || 'Mã kích hoạt gói cước không hợp lệ.',
        });
      }
    } finally {
      setCheckoutBusy(false);
    }
  };

  const currentPlan = PLAN_SPECS[workspace.plan];
  const isOwnerOrAdmin =
    workspace.role === 'OWNER' || workspace.role === 'ADMIN';
  const maxMembers = currentPlan.maxMembers ?? 999;
  const memberLimitReached = workspace.members.length >= maxMembers;

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    const trimmed = inviteEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setInviteError('Vui lòng nhập hộp thư thành viên hợp lệ.');
      return;
    }
    if (workspace.members.some((m) => m.email.toLowerCase() === trimmed.toLowerCase())) {
      setInviteError('Địa chỉ này đã nằm trong cửa hàng.');
      return;
    }
    if (memberLimitReached) {
      setInviteError(`Gói ${PLAN_LABELS[workspace.plan]} tối đa ${maxMembers} thành viên.`);
      return;
    }
    onInviteMember(trimmed, inviteRole);
    setInviteEmail('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Quản lý thành viên */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Đội ngũ cửa hàng: {workspace.name}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                Đang sử dụng {workspace.members.length} / {currentPlan.maxMembers ?? 'Không giới hạn'} thành viên (Gói {PLAN_LABELS[workspace.plan]})
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
            <Shield className="w-3.5 h-3.5 text-indigo-600" />
            Vai trò của bạn: <strong>{ROLE_LABELS[workspace.role]}</strong>
          </span>
        </div>

        {/* Biểu mẫu mời thành viên */}
        {isOwnerOrAdmin && (
          <form
            onSubmit={handleInvite}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <UserPlus className="w-4 h-4 text-indigo-600" />
              <span>Mời thành viên mới vào cửa hàng</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="nhanvien@cuahang.vn"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm focus:border-indigo-500 focus:outline-none"
              />
              <select
                aria-label="Chọn vai trò thành viên mới"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ADMIN">Quản trị viên (Toàn quyền vận hành)</option>
                <option value="EDITOR">Biên tập viên (Soạn & Lên lịch)</option>
                <option value="VIEWER">Người xem (Chỉ xem báo cáo)</option>
              </select>
              <button
                type="submit"
                disabled={memberLimitReached}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <MailPlus className="w-4 h-4" />
                <span>Gửi lời mời</span>
              </button>
            </div>
            {inviteError && (
              <p className="text-xs font-medium text-rose-600">{inviteError}</p>
            )}
          </form>
        )}

        {/* Danh sách thành viên */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-4">Thành viên</th>
                <th className="py-2.5 px-3">Trạng thái</th>
                <th className="py-2.5 px-3">Vai trò</th>
                <th className="py-2.5 pl-3 text-right">Quản lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {workspace.members.map((member) => (
                <tr key={member.id}>
                  <td className="py-3 pr-4">
                    <p className="font-bold text-slate-900">{member.name}</p>
                    <p className="text-[11px] text-slate-500">{member.email}</p>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        member.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {member.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã gửi lời mời'}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {isOwnerOrAdmin && member.role !== 'OWNER' ? (
                      <select
                        aria-label={`Vai trò của ${member.name}`}
                        value={member.role}
                        onChange={(e) =>
                          onChangeMemberRole(member.id, e.target.value as WorkspaceRole)
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                      >
                        <option value="ADMIN">Quản trị viên</option>
                        <option value="EDITOR">Biên tập viên</option>
                        <option value="VIEWER">Người xem</option>
                      </select>
                    ) : (
                      <span className="inline-flex rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        {ROLE_LABELS[member.role]}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    {isOwnerOrAdmin && member.role !== 'OWNER' ? (
                      <button
                        type="button"
                        onClick={() => onRemoveMember(member.id)}
                        aria-label={`Xóa ${member.name}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Gỡ</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Bảng gói cước thuần Việt: Miễn phí / Khởi đầu / Chuyên nghiệp / Doanh nghiệp */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Gói Cước Dịch Vụ (Miễn phí · Khởi đầu · Chuyên nghiệp · Doanh nghiệp)
              </h3>
              <p className="text-xs text-slate-500">
                Hạn mức áp dụng ngay cho cửa hàng <strong>{workspace.name}</strong>
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-slate-200/70 p-1 self-start">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              Trả theo tháng
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                billingCycle === 'yearly'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              Trả theo năm (-17%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {PLAN_ORDER.map((tier) => {
            const spec = PLAN_SPECS[tier];
            const isCurrent = workspace.plan === tier;
            const price =
              billingCycle === 'monthly'
                ? spec.priceMonthlyVnd
                : Math.round(spec.priceYearlyVnd / 12);

            return (
              <div
                key={tier}
                className={`relative flex flex-col justify-between rounded-2xl border p-5 transition ${
                  isCurrent
                    ? 'border-indigo-600 bg-white ring-2 ring-indigo-600/20 shadow-md'
                    : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
                      Gói {PLAN_LABELS[spec.tier]}
                    </span>
                    {spec.badge && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        <Crown className="w-3 h-3" />
                        {spec.badge}
                      </span>
                    )}
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-slate-900">
                      {spec.name}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">{spec.tagline}</p>
                  </div>

                  <div className="pt-1">
                    <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      {formatPriceVnd(price)}
                    </span>
                    <span className="text-xs text-slate-500"> / tháng</span>
                  </div>

                  <ul className="space-y-2 pt-2 border-t border-slate-100">
                    {spec.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-xs text-slate-700"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5">
                  <button
                    type="button"
                    disabled={isCurrent || !isOwnerOrAdmin}
                    onClick={() => void handleSelectPlan(tier)}
                    className={`w-full rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
                      isCurrent
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                        : 'bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50'
                    }`}
                  >
                    {isCurrent
                      ? 'Gói đang sử dụng'
                      : `Chuyển sang gói ${PLAN_LABELS[spec.tier]}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {checkoutTier && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Thanh toán & kích hoạt gói cước"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold">
                  Thanh toán nâng cấp gói {PLAN_LABELS[checkoutTier]}
                </h4>
                <p className="text-[11px] text-slate-300">
                  Cửa hàng: {workspace.name} ·{' '}
                  {billingCycle === 'yearly' ? 'Chu kỳ năm' : 'Chu kỳ tháng'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutTier(null)}
                aria-label="Đóng hộp thoại thanh toán"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {checkoutOrder ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Mã đơn hàng (đã lưu DB):</span>
                    <strong className="font-mono text-indigo-700">{checkoutOrder.orderCode}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Số tiền thanh toán:</span>
                    <strong className="text-slate-900">
                      {formatPriceVnd(checkoutOrder.amountVnd)}
                    </strong>
                  </div>
                  <p className="text-[11px] text-slate-500 pt-1">
                    Chuyển khoản kèm nội dung <strong>{checkoutOrder.orderCode}</strong> hoặc liên hệ Zalo <strong>0353 205 414</strong> để nhận mã kích hoạt sau khi đối soát.
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang tạo đơn thanh toán trên máy chủ...
                </div>
              )}

              {checkoutOrder && (
                <button
                  type="button"
                  disabled={checkoutBusy}
                  onClick={() => void handleVerifyPaidOrder()}
                  className="w-full py-2.5 px-4 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Kiểm tra xác nhận thanh toán từ máy chủ
                </button>
              )}

              <form onSubmit={(e) => void handleActivatePaidPlan(e)} className="space-y-2.5 pt-2 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700">
                  Hoặc nhập mã kích hoạt gói đã cấp:
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={activationCode}
                      onChange={(e) => setActivationCode(e.target.value)}
                      placeholder="VD: PLAN-PRO-XXXX-XXXX"
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={checkoutBusy || !activationCode.trim()}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    Kích hoạt
                  </button>
                </div>
              </form>

              {checkoutFeedback && (
                <div
                  className={`rounded-xl p-3 text-xs flex items-start gap-2 border ${
                    checkoutFeedback.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{checkoutFeedback.text}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
