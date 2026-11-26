'use client';

import { useCallback, useEffect, useState } from 'react';
import KhungUngDung, { type ThongTinPhien } from '@/components/KhungUngDung';
import { CHANNEL_SPECS } from '@/lib/constants/plans';
import type { AuthMode, ChannelId, ConnectedAccount } from '@/types/omni';

function NoiDungKetNoiKenh({
  phien,
  taiLaiPhien,
}: {
  phien: ThongTinPhien;
  taiLaiPhien: () => Promise<void>;
}) {
  const [danhSachKenh, setDanhSachKenh] = useState<ConnectedAccount[]>([]);
  const [kenh, setKenh] = useState<ChannelId>('youtube');
  const [cheDo, setCheDo] = useState<AuthMode>('sandbox');
  const [tenTaiKhoan, setTenTaiKhoan] = useState('');
  const [loi, setLoi] = useState<string | null>(null);
  const [thongBao, setThongBao] = useState<string | null>(null);

  const taiDanhSachKenh = useCallback(async () => {
    const res = await fetch('/api/v1/accounts', {
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
      cache: 'no-store',
    });
    const json = await res.json();
    if (json.ok && json.data?.accounts) {
      setDanhSachKenh(json.data.accounts as ConnectedAccount[]);
    }
  }, [phien.activeWorkspace.id]);

  useEffect(() => {
    void taiDanhSachKenh();
  }, [taiDanhSachKenh]);

  async function xuLyKetNoi(e: React.FormEvent) {
    e.preventDefault();
    setLoi(null);
    setThongBao(null);
    const res = await fetch('/api/v1/accounts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-id': phien.activeWorkspace.id,
      },
      body: JSON.stringify({
        channel: kenh,
        authMode: cheDo,
        accountName: tenTaiKhoan,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setLoi(json.error?.message || 'Không thể kết nối kênh.');
      return;
    }
    setTenTaiKhoan('');
    setThongBao(`Đã kết nối kênh ${CHANNEL_SPECS[kenh].label} thành công.`);
    await Promise.all([taiDanhSachKenh(), taiLaiPhien()]);
  }

  async function ngatKetNoi(accountId: string) {
    setLoi(null);
    const res = await fetch(`/api/v1/accounts?accountId=${encodeURIComponent(accountId)}`, {
      method: 'DELETE',
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
    });
    const json = await res.json();
    if (!json.ok) {
      setLoi(json.error?.message || 'Không thể ngắt kết nối kênh.');
      return;
    }
    await Promise.all([taiDanhSachKenh(), taiLaiPhien()]);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
        <h2 className="text-lg font-semibold text-slate-900">Thêm kênh kết nối mới</h2>
        <p className="mt-1 text-xs text-slate-500">
          Giới hạn gói {phien.plan.name}: {phien.quota.channelsConnected}/
          {phien.quota.channelsLimit ?? '∞'} kênh.
        </p>

        {loi ? (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {loi}
          </div>
        ) : null}
        {thongBao ? (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {thongBao}
          </div>
        ) : null}

        <form onSubmit={(e) => void xuLyKetNoi(e)} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="chon-kenh" className="block text-sm font-medium text-slate-700">
              Nền tảng
            </label>
            <select
              id="chon-kenh"
              value={kenh}
              onChange={(e) => setKenh(e.target.value as ChannelId)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {Object.values(CHANNEL_SPECS).map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="che-do" className="block text-sm font-medium text-slate-700">
              Chế độ vận hành
            </label>
            <select
              id="che-do"
              value={cheDo}
              onChange={(e) => setCheDo(e.target.value as AuthMode)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="sandbox">Chế độ chạy thử</option>
              <option value="live">Chế độ chạy thật</option>
            </select>
          </div>

          <div>
            <label htmlFor="ten-tai-khoan" className="block text-sm font-medium text-slate-700">
              Tên trang / kênh hiển thị
            </label>
            <input
              id="ten-tai-khoan"
              type="text"
              required
              value={tenTaiKhoan}
              onChange={(e) => setTenTaiKhoan(e.target.value)}
              placeholder="Ví dụ: Cửa hàng Thời trang ABC"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Kết nối kênh
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
        <h2 className="text-lg font-semibold text-slate-900">
          Kênh đã kết nối ({danhSachKenh.length})
        </h2>
        <div className="mt-4 divide-y divide-slate-100">
          {danhSachKenh.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Chưa có kênh nào trong không gian làm việc này.
            </p>
          ) : (
            danhSachKenh.map((acc) => (
              <div key={acc.id} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{acc.accountName}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {CHANNEL_SPECS[acc.channel].label} ·{' '}
                    {acc.authMode === 'sandbox' ? 'Chạy thử' : 'Chạy thật'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void ngatKetNoi(acc.id)}
                  className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  Ngắt kết nối
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export default function ManHinhKetNoiKenh() {
  return (
    <KhungUngDung
      tieuDe="Kết nối kênh"
      moTa="Gắn tài khoản Facebook, TikTok, YouTube, Zalo, Instagram và Threads cho không gian hiện tại."
    >
      {(phien, taiLaiPhien) =>
        phien ? <NoiDungKetNoiKenh phien={phien} taiLaiPhien={taiLaiPhien} /> : null
      }
    </KhungUngDung>
  );
}
