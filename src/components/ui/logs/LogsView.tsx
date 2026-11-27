'use client';

import React, { useMemo, useState } from 'react';
import {
  FileText,
  FlaskConical,
  PenLine,
  Radio,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { CalendarPostJob, Workspace } from '@/types/saas';

interface LogsViewProps {
  workspace: Workspace;
  jobs: CalendarPostJob[];
  onOpenLogs: (jobId: string) => void;
  onRetryFailedOnly: (jobId: string) => void;
  onEditPostInStudio?: (postId: string) => void;
}

export const LogsView: React.FC<LogsViewProps> = ({
  workspace,
  jobs,
  onOpenLogs,
  onRetryFailedOnly,
  onEditPostInStudio,
}) => {
  const [query, setQuery] = useState('');
  const [onlyErrors, setOnlyErrors] = useState(false);

  const filtered = useMemo(
    () =>
      jobs
        .filter((j) => j.workspaceId === workspace.id)
        .filter((j) =>
          onlyErrors
            ? j.status === 'PARTIAL_FAILED' || j.status === 'FAILED'
            : true
        )
        .filter((j) =>
          !query.trim()
            ? true
            : j.title.toLowerCase().includes(query.toLowerCase()) ||
              j.idempotencyKey.toLowerCase().includes(query.toLowerCase())
        ),
    [jobs, workspace.id, onlyErrors, query]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Nhật Ký Đăng Bài Theo Dòng Thời Gian
          </h3>
          <p className="text-xs text-slate-500">
            Theo dõi từng bước xử lý ảnh, Bộ lọc chính sách, kết nối từng kênh và khóa chống đăng trùng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tiêu đề hoặc mã chống trùng..."
              className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyErrors}
              onChange={(e) => setOnlyErrors(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Chỉ hiện bài có lỗi</span>
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          Không tìm thấy bản ghi nhật ký phù hợp trong cửa hàng {workspace.name}.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((job) => {
            const okCount = job.channelResults.filter(
              (r) => r.status === 'PUBLISHED'
            ).length;
            const failCount = job.channelResults.filter(
              (r) => r.status === 'FAILED'
            ).length;

            return (
              <div
                key={job.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-indigo-200 transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        job.mode === 'SANDBOX'
                          ? 'border-amber-300 bg-amber-50 text-amber-800'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {job.mode === 'SANDBOX' ? (
                        <FlaskConical className="w-3 h-3" />
                      ) : (
                        <Radio className="w-3 h-3" />
                      )}
                      <span>{job.mode === 'SANDBOX' ? 'Thử nghiệm' : 'Thực tế'}</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {job.idempotencyKey}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      · {job.scheduledAtUtc7} (Giờ Việt Nam)
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {job.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {job.logs.length} bước xử lý ·{' '}
                    <span className="text-emerald-700 font-semibold">{okCount} thành công</span>
                    {failCount > 0 && (
                      <>
                        {' · '}
                        <span className="text-rose-600 font-semibold">{failCount} lỗi</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {failCount > 0 && workspace.role !== 'VIEWER' && (
                    <button
                      type="button"
                      onClick={() => onRetryFailedOnly(job.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Thử lại chỉ các kênh lỗi</span>
                    </button>
                  )}
                  {onEditPostInStudio && (
                    <button
                      type="button"
                      onClick={() => onEditPostInStudio(job.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                    >
                      <PenLine className="w-3.5 h-3.5" />
                      <span>Mở trong Xưởng</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenLogs(job.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Mở dòng thời gian</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
