'use client';

import { useCallback, useEffect, useState } from 'react';
import KhungUngDung, { type ThongTinPhien } from '@/components/KhungUngDung';
import { CHANNEL_SPECS } from '@/lib/constants/plans';
import type { PublishJob } from '@/types/omni';

const NHAN_TRANG_THAI: Record<PublishJob['status'], string> = {
  QUEUED: 'Đang chờ xử lý',
  RUNNING: 'Đang đăng',
  RETRYING: 'Đang thử lại',
  SUCCEEDED: 'Đăng thành công',
  FAILED: 'Thất bại',
  CANCELLED: 'Đã hủy',
};

function NoiDungLichDang({ phien }: { phien: ThongTinPhien }) {
  const [tacVu, setTacVu] = useState<PublishJob[]>([]);
  const [thongBao, setThongBao] = useState<string | null>(null);
  const [dangXuLy, setDangXuLy] = useState(false);

  const taiTacVu = useCallback(async () => {
    const res = await fetch('/api/v1/jobs', {
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
      cache: 'no-store',
    });
    const json = await res.json();
    if (json.ok && json.data?.jobs) {
      setTacVu(json.data.jobs as PublishJob[]);
    }
  }, [phien.activeWorkspace.id]);

  useEffect(() => {
    void taiTacVu();
  }, [taiTacVu]);

  async function chayBoXuLyLich() {
    setDangXuLy(true);
    setThongBao(null);
    const res = await fetch('/api/v1/cron/publish', { method: 'POST' });
    const json = await res.json();
    if (json.ok) {
      setThongBao(`Đã xử lý xong ${json.data.succeeded} tác vụ đến hạn.`);
      await taiTacVu();
    }
    setDangXuLy(false);
  }

  async function huyTacVu(id: string) {
    await fetch(`/api/v1/jobs/${id}/cancel`, {
      method: 'POST',
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
    });
    await taiTacVu();
  }

  async function thuLaiTacVu(id: string) {
    await fetch(`/api/v1/jobs/${id}/retry`, {
      method: 'POST',
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
    });
    await taiTacVu();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Hàng đợi hẹn lịch</h2>
          <p className="text-xs text-slate-500">
            Theo dõi toàn bộ bài đăng đang chờ hoặc đã xuất bản trong không gian hiện tại.
          </p>
        </div>
        <button
          type="button"
          disabled={dangXuLy}
          onClick={() => void chayBoXuLyLich()}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {dangXuLy ? 'Đang chạy...' : 'Chạy bộ xử lý lịch ngay'}
        </button>
      </div>

      {thongBao ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {thongBao}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {tacVu.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Chưa có tác vụ hẹn lịch nào. Hãy tạo và xếp lịch bài viết tại mục Xưởng nội dung.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {tacVu.map((job) => (
              <div key={job.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {CHANNEL_SPECS[job.channel].label} ·{' '}
                    <span className="font-normal text-slate-600">
                      {job.authMode === 'sandbox' ? 'Chế độ chạy thử' : 'Chế độ chạy thật'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Mã bài: {job.postId.slice(0, 8)} · Thời gian dự kiến:{' '}
                    {new Date(job.scheduledAt).toLocaleString('vi-VN')}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                    {NHAN_TRANG_THAI[job.status]}
                  </span>
                  {job.status === 'QUEUED' || job.status === 'RETRYING' ? (
                    <button
                      type="button"
                      onClick={() => void huyTacVu(job.id)}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      Hủy
                    </button>
                  ) : null}
                  {job.status === 'CANCELLED' || job.status === 'FAILED' ? (
                    <button
                      type="button"
                      onClick={() => void thuLaiTacVu(job.id)}
                      className="rounded-lg border border-indigo-200 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                    >
                      Thử lại
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ManHinhLichDang() {
  return (
    <KhungUngDung
      tieuDe="Lịch đăng bài"
      moTa="Quản lý hàng đợi xuất bản tự động, hủy hoặc thử lại tác vụ theo từng kênh."
    >
      {(phien) => (phien ? <NoiDungLichDang phien={phien} /> : null)}
    </KhungUngDung>
  );
}
