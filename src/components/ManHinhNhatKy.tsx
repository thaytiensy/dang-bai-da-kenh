'use client';

import { useCallback, useEffect, useState } from 'react';
import KhungUngDung, { type ThongTinPhien } from '@/components/KhungUngDung';
import { CHANNEL_SPECS } from '@/lib/constants/plans';
import type { PublishJob, PublishLog } from '@/types/omni';

function NoiDungNhatKy({ phien }: { phien: ThongTinPhien }) {
  const [tacVu, setTacVu] = useState<PublishJob[]>([]);
  const [tacVuChon, setTacVuChon] = useState<PublishJob | null>(null);
  const [nhatKy, setNhatKy] = useState<PublishLog[]>([]);

  const taiTacVu = useCallback(async () => {
    const res = await fetch('/api/v1/jobs', {
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
      cache: 'no-store',
    });
    const json = await res.json();
    if (json.ok && json.data?.jobs) {
      const jobs = json.data.jobs as PublishJob[];
      setTacVu(jobs);
      if (jobs.length > 0) {
        setTacVuChon((hienTai) => jobs.find((j) => j.id === hienTai?.id) ?? jobs[0]);
      }
    }
  }, [phien.activeWorkspace.id]);

  useEffect(() => {
    void taiTacVu();
  }, [taiTacVu]);

  useEffect(() => {
    if (!tacVuChon) {
      setNhatKy([]);
      return;
    }
    void (async () => {
      const res = await fetch(`/api/v1/jobs/${tacVuChon.id}/logs`, {
        headers: { 'x-workspace-id': phien.activeWorkspace.id },
        cache: 'no-store',
      });
      const json = await res.json();
      if (json.ok && json.data?.logs) {
        setNhatKy(json.data.logs as PublishLog[]);
      }
    })();
  }, [tacVuChon, phien.activeWorkspace.id]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
        <h2 className="text-base font-semibold text-slate-900">Tác vụ gần đây ({tacVu.length})</h2>
        <div className="mt-3 divide-y divide-slate-100">
          {tacVu.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Chưa có nhật ký hoạt động nào.</p>
          ) : (
            tacVu.map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => setTacVuChon(job)}
                className={`w-full py-3 text-left transition ${
                  tacVuChon?.id === job.id ? 'rounded-xl bg-indigo-50 px-3' : 'px-1 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">
                  {CHANNEL_SPECS[job.channel].label} · {job.id.slice(0, 8)}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Cập nhật: {new Date(job.updatedAt).toLocaleString('vi-VN')}
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <h2 className="text-base font-semibold text-slate-900">Chi tiết nhật ký xử lý</h2>
        {tacVuChon ? (
          <div className="mt-4 space-y-3">
            {nhatKy.map((dong) => (
              <div
                key={dong.id}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    {dong.level === 'error'
                      ? 'Lỗi'
                      : dong.level === 'warn'
                        ? 'Cảnh báo'
                        : 'Thông tin'}
                  </span>
                  <span>{new Date(dong.createdAt).toLocaleString('vi-VN')}</span>
                </div>
                <p className="mt-1 text-slate-800">{dong.message}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            Chọn một tác vụ bên trái để xem chi tiết nhật ký.
          </p>
        )}
      </section>
    </div>
  );
}

export default function ManHinhNhatKy() {
  return (
    <KhungUngDung
      tieuDe="Nhật ký xuất bản"
      moTa="Tra cứu lịch sử chạy tác vụ, thông báo kết quả và chi tiết xử lý của từng kênh."
    >
      {(phien) => (phien ? <NoiDungNhatKy phien={phien} /> : null)}
    </KhungUngDung>
  );
}
