'use client';

import { useCallback, useEffect, useState } from 'react';
import KhungUngDung, { type ThongTinPhien } from '@/components/KhungUngDung';
import { ROLE_LABELS, SUBSCRIPTION_PLANS } from '@/lib/constants/plans';
import type { PlanTier, WorkspaceMember, WorkspaceRole } from '@/types/omni';

function NoiDungDoiNguVaGoi({
  phien,
  taiLaiPhien,
}: {
  phien: ThongTinPhien;
  taiLaiPhien: () => Promise<void>;
}) {
  const [thanhVien, setThanhVien] = useState<WorkspaceMember[]>([]);
  const [emailMoi, setEmailMoi] = useState('');
  const [vaiTroMoi, setVaiTroMoi] = useState<Exclude<WorkspaceRole, 'OWNER'>>('EDITOR');
  const [tenKhongGianMoi, setTenKhongGianMoi] = useState('');
  const [thongBao, setThongBao] = useState<string | null>(null);
  const [loi, setLoi] = useState<string | null>(null);

  const taiThanhVien = useCallback(async () => {
    const res = await fetch(`/api/v1/workspaces/${phien.activeWorkspace.id}/members`, {
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
      cache: 'no-store',
    });
    const json = await res.json();
    if (json.ok && json.data?.members) {
      setThanhVien(json.data.members as WorkspaceMember[]);
    }
  }, [phien.activeWorkspace.id]);

  useEffect(() => {
    void taiThanhVien();
  }, [taiThanhVien]);

  async function xuLyMoiThanhVien(e: React.FormEvent) {
    e.preventDefault();
    setLoi(null);
    setThongBao(null);
    const res = await fetch(`/api/v1/workspaces/${phien.activeWorkspace.id}/members`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-id': phien.activeWorkspace.id,
      },
      body: JSON.stringify({ email: emailMoi, role: vaiTroMoi }),
    });
    const json = await res.json();
    if (!json.ok) {
      setLoi(json.error?.message || 'Không thể mời thành viên.');
      return;
    }
    setEmailMoi('');
    setThongBao('Đã thêm thành viên vào không gian làm việc.');
    await Promise.all([taiThanhVien(), taiLaiPhien()]);
  }

  async function xuLyTaoKhongGian(e: React.FormEvent) {
    e.preventDefault();
    setLoi(null);
    setThongBao(null);
    const res = await fetch('/api/v1/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: tenKhongGianMoi, brandName: tenKhongGianMoi }),
    });
    const json = await res.json();
    if (!json.ok) {
      setLoi(json.error?.message || 'Không thể tạo không gian làm việc mới.');
      return;
    }
    setTenKhongGianMoi('');
    setThongBao('Đã tạo không gian làm việc mới thành công.');
    await taiLaiPhien();
  }

  async function nangCapGoi(planTier: PlanTier) {
    setLoi(null);
    setThongBao(null);
    const res = await fetch('/api/v1/billing/plans', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-id': phien.activeWorkspace.id,
      },
      body: JSON.stringify({ planTier }),
    });
    const json = await res.json();
    if (!json.ok) {
      setLoi(json.error?.message || 'Không thể đổi gói cước.');
      return;
    }
    setThongBao(`Đã chuyển sang gói ${SUBSCRIPTION_PLANS[planTier].name}.`);
    await taiLaiPhien();
  }

  return (
    <div className="space-y-6">
      {thongBao ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {thongBao}
        </div>
      ) : null}
      {loi ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {loi}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs text-slate-500">Gói hiện tại</div>
          <div className="mt-1 text-xl font-bold text-indigo-700">{phien.plan.name}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs text-slate-500">Không gian làm việc</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {phien.quota.workspacesUsed} / {phien.quota.workspacesLimit ?? '∞'}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs text-slate-500">Kênh kết nối</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {phien.quota.channelsConnected} / {phien.quota.channelsLimit ?? '∞'}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs text-slate-500">Lượt AI trong tháng</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {phien.quota.aiGenerationsThisMonth} / {phien.quota.aiGenerationsLimit ?? '∞'}
          </div>
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Object.values(SUBSCRIPTION_PLANS).map((goi) => {
          const dangDung = goi.tier === phien.plan.tier;
          return (
            <div
              key={goi.tier}
              className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs ${
                dangDung ? 'border-indigo-600 bg-indigo-50/40' : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <div className="text-base font-bold text-slate-900">{goi.name}</div>
                <div className="mt-1 text-xl font-bold text-indigo-700">
                  {goi.monthlyPriceVnd === 0
                    ? '0đ / tháng'
                    : `${goi.monthlyPriceVnd.toLocaleString('vi-VN')}đ / tháng`}
                </div>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {goi.features.map((tinhNang) => (
                    <li key={tinhNang}>• {tinhNang}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={dangDung}
                onClick={() => void nangCapGoi(goi.tier)}
                className={`mt-5 w-full rounded-xl px-3 py-2 text-xs font-semibold ${
                  dangDung
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {dangDung ? 'Đang sử dụng' : `Chọn gói ${goi.name}`}
              </button>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Thành viên ({thanhVien.length}/{phien.quota.membersLimit ?? '∞'})
          </h2>
          <form onSubmit={(e) => void xuLyMoiThanhVien(e)} className="mt-4 flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={emailMoi}
              onChange={(e) => setEmailMoi(e.target.value)}
              placeholder="Email cộng tác viên"
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={vaiTroMoi}
              onChange={(e) => setVaiTroMoi(e.target.value as Exclude<WorkspaceRole, 'OWNER'>)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ADMIN">Quản trị viên</option>
              <option value="EDITOR">Biên tập viên</option>
              <option value="VIEWER">Người xem</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Mời
            </button>
          </form>

          <div className="mt-4 divide-y divide-slate-100">
            {thanhVien.map((tv) => (
              <div key={tv.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <div className="font-medium text-slate-900">{tv.fullName || tv.email}</div>
                  <div className="text-xs text-slate-500">{tv.email}</div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {ROLE_LABELS[tv.role]}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900">Tạo thêm không gian thương hiệu</h2>
          <form onSubmit={(e) => void xuLyTaoKhongGian(e)} className="mt-4 flex gap-2">
            <input
              type="text"
              required
              value={tenKhongGianMoi}
              onChange={(e) => setTenKhongGianMoi(e.target.value)}
              placeholder="Tên thương hiệu / cửa hàng mới"
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Tạo mới
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export default function ManHinhDoiNguVaGoiCuoc() {
  return (
    <KhungUngDung
      tieuDe="Đội ngũ & Gói cước"
      moTa="Quản lý thành viên phân quyền, không gian thương hiệu và hạn mức gói dịch vụ."
    >
      {(phien, taiLaiPhien) =>
        phien ? <NoiDungDoiNguVaGoi phien={phien} taiLaiPhien={taiLaiPhien} /> : null
      }
    </KhungUngDung>
  );
}
