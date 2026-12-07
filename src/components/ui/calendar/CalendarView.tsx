'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSearch,
  FlaskConical,
  LayoutGrid,
  List,
  PenLine,
  Play,
  Plus,
  Radio,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  CalendarPostJob,
  ChannelId,
  PostStatus,
  Workspace,
} from '@/types/saas';
import { CHANNEL_META } from '@/utils/channelRules';
import { ChannelIcon } from '@/components/ui/common/ChannelBadge';

interface CalendarViewProps {
  workspace: Workspace;
  jobs: CalendarPostJob[];
  onRetryFailedOnly: (jobId: string) => void;
  onApproveJob: (jobId: string) => void;
  onOpenLogs: (jobId: string) => void;
  onGoToStudio: () => void;
  onRunDueQueue?: () => Promise<void> | void;
  onEditPostInStudio?: (postId: string) => void;
  onDeletePost?: (postId: string) => Promise<void> | void;
}

const ALL_CHANNELS: ChannelId[] = [
  'facebook',
  'tiktok',
  'youtube',
  'instagram',
  'threads',
  'zalo',
];

const STATUS_BADGE: Record<PostStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Bản nháp', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  IN_REVIEW: { label: 'Chờ duyệt', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  APPROVED: { label: 'Đã duyệt', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  SCHEDULED: { label: 'Đã lên lịch', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  PUBLISHING: { label: 'Đang đăng', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  PUBLISHED: { label: 'Hoàn tất', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PARTIAL_FAILED: { label: 'Lỗi một phần', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  FAILED: { label: 'Lỗi toàn bộ', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  workspace,
  jobs,
  onRetryFailedOnly,
  onApproveJob,
  onOpenLogs,
  onGoToStudio,
  onRunDueQueue,
  onEditPostInStudio,
  onDeletePost,
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'matrix' | 'list'>('month');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PostStatus>('ALL');
  const [runningQueue, setRunningQueue] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const monthDays = useMemo(() => {
    const first = new Date(calendarMonth.year, calendarMonth.month, 1);
    const totalDays = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const cells: Array<{ dateStr: string; dayNum: number } | null> = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      const mm = String(calendarMonth.month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateStr: `${calendarMonth.year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  const handleRunQueue = async () => {
    if (!onRunDueQueue) return;
    setRunningQueue(true);
    try {
      await onRunDueQueue();
    } finally {
      setRunningQueue(false);
    }
  };
  const workspaceJobs = useMemo(
    () =>
      jobs
        .filter((j) => j.workspaceId === workspace.id)
        .filter((j) => (statusFilter === 'ALL' ? true : j.status === statusFilter)),
    [jobs, workspace.id, statusFilter]
  );

  const canAct = workspace.role !== 'VIEWER';
  const canApprove =
    workspace.role === 'OWNER' || workspace.role === 'ADMIN';

  return (
    <div className="space-y-4">
      {/* Thanh công cụ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Lịch Đăng Bài & Hàng Đợi Đa Kênh ({workspaceJobs.length} bài)
          </h3>
          <p className="text-xs text-slate-500">
            Tách biệt theo cửa hàng <strong className="text-indigo-700">{workspace.name}</strong> · Múi giờ Việt Nam · Thử lại chống đăng trùng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAct && onRunDueQueue && (
            <button
              type="button"
              disabled={runningQueue}
              onClick={() => void handleRunQueue()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-55 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningQueue ? 'Đang chạy hàng đợi...' : 'Chạy hàng đợi đến hạn'}</span>
            </button>
          )}
          <select
            aria-label="Lọc trạng thái bài đăng"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PostStatus)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="SCHEDULED">Đã lên lịch</option>
            <option value="IN_REVIEW">Chờ duyệt</option>
            <option value="PUBLISHED">Hoàn tất</option>
            <option value="PARTIAL_FAILED">Lỗi một phần</option>
            <option value="FAILED">Lỗi toàn bộ</option>
          </select>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Lịch Tháng</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Ma trận Kênh</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Danh sách</span>
            </button>
          </div>
        </div>
      </div>

      {/* Trạng thái trống */}
      {workspaceJobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <CalendarDays className="mx-auto w-9 h-9 text-slate-300" />
          <div>
            <p className="text-sm font-bold text-slate-900">
              Chưa có bài đăng nào khớp bộ lọc
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Hãy vào Xưởng Nội Dung để soạn bài, kiểm tra Bộ lọc chính sách và lên lịch Khung Giờ Vàng.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStudio}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Mở Xưởng Nội Dung
          </button>
        </div>
      ) : viewMode === 'month' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900">
              Tháng {calendarMonth.month + 1} / {calendarMonth.year}
            </h4>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth((prev) =>
                    prev.month === 0
                      ? { year: prev.year - 1, month: 11 }
                      : { year: prev.year, month: prev.month - 1 }
                  )
                }
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 cursor-pointer"
                aria-label="Tháng trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth((prev) =>
                    prev.month === 11
                      ? { year: prev.year + 1, month: 0 }
                      : { year: prev.year, month: prev.month + 1 }
                  )
                }
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 cursor-pointer"
                aria-label="Tháng sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-500">
            {['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthDays.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="min-h-[86px] rounded-xl bg-slate-50/50" />;
              }
              const dayJobs = workspaceJobs.filter((j) =>
                j.scheduledAtUtc7.startsWith(cell.dateStr)
              );
              return (
                <div
                  key={cell.dateStr}
                  className="min-h-[86px] rounded-xl border border-slate-200 bg-white p-1.5 flex flex-col justify-between gap-1 hover:border-indigo-300 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">{cell.dayNum}</span>
                    {canAct && (
                      <button
                        type="button"
                        onClick={onGoToStudio}
                        title={`Tạo bài cho ngày ${cell.dateStr}`}
                        className="rounded p-0.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayJobs.slice(0, 3).map((j) => {
                      const st = STATUS_BADGE[j.status];
                      const hhmm = j.scheduledAtUtc7.slice(11, 16);
                      return (
                        <button
                          key={j.id}
                          type="button"
                          onClick={() => onOpenLogs(j.id)}
                          className={`w-full text-left rounded-md border px-1.5 py-0.5 text-[10px] font-semibold truncate cursor-pointer ${st.cls}`}
                          title={`${hhmm} · ${j.title}`}
                        >
                          {hhmm} {j.title}
                        </button>
                      );
                    })}
                    {dayJobs.length > 3 && (
                      <p className="text-[10px] text-slate-500 text-center">
                        +{dayJobs.length - 3} bài
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'matrix' ? (
        /* Bảng ma trận Bài × Kênh */
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Bài đăng và Giờ đăng</th>
                  <th className="px-3 py-3">Chế độ</th>
                  {ALL_CHANNELS.map((ch) => (
                    <th key={ch} className="px-2.5 py-3 text-center">
                      <div className="inline-flex items-center gap-1 text-slate-700">
                        <ChannelIcon channel={ch} className="w-3.5 h-3.5" />
                        <span>{CHANNEL_META[ch].shortLabel}</span>
                      </div>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {workspaceJobs.map((job) => {
                  const hasFailed = job.channelResults.some(
                    (r) => r.status === 'FAILED'
                  );
                  const badge = STATUS_BADGE[job.status];

                  return (
                    <tr key={job.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3 max-w-[270px]">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                            {job.scheduledAtUtc7}
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 line-clamp-1">
                          {job.title}
                        </p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {job.masterExcerpt}
                        </p>
                      </td>

                      <td className="px-3 py-3">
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
                      </td>

                      {ALL_CHANNELS.map((ch) => {
                        const res = job.channelResults.find(
                          (r) => r.channel === ch
                        );
                        if (!res) {
                          return (
                            <td key={ch} className="px-2.5 py-3 text-center text-slate-300">
                              —
                            </td>
                          );
                        }
                        return (
                          <td key={ch} className="px-2.5 py-3 text-center">
                            {res.status === 'PUBLISHED' && (
                              <span
                                title={`${res.externalPostId ?? 'Thành công'} · ${res.updatedAt}`}
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Đạt
                              </span>
                            )}
                            {res.status === 'FAILED' && (
                              <span
                                title={res.errorMessage}
                                className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700"
                              >
                                <AlertOctagon className="w-3 h-3" />
                                Lỗi
                              </span>
                            )}
                            {(res.status === 'PENDING' || res.status === 'PUBLISHING') && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                <Clock className="w-3 h-3" />
                                Chờ
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {job.status === 'IN_REVIEW' && canApprove && (
                            <button
                              type="button"
                              onClick={() => onApproveJob(job.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Duyệt bài</span>
                            </button>
                          )}

                          {hasFailed && canAct && (
                            <button
                              type="button"
                              onClick={() => onRetryFailedOnly(job.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Thử lại chỉ các kênh lỗi</span>
                            </button>
                          )}

                          {onEditPostInStudio && (
                            <button
                              type="button"
                              onClick={() => onEditPostInStudio(job.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                            >
                              <PenLine className="w-3.5 h-3.5" />
                              <span>Sửa</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onOpenLogs(job.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <FileSearch className="w-3.5 h-3.5" />
                            <span>Nhật ký</span>
                          </button>

                          {canAct && onDeletePost && job.status !== 'PUBLISHING' && (
                            confirmDeleteId === job.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  void onDeletePost(job.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                              >
                                <span>Xác nhận xóa</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(job.id)}
                                title="Xóa bài khỏi lịch"
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Dạng danh sách cho di động và xem gọn */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {workspaceJobs.map((job) => {
            const hasFailed = job.channelResults.some(
              (r) => r.status === 'FAILED'
            );
            const badge = STATUS_BADGE[job.status];
            return (
              <article
                key={job.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          job.mode === 'SANDBOX'
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {job.mode === 'SANDBOX' ? 'Thử nghiệm' : 'Thực tế'}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        {job.scheduledAtUtc7} (Giờ Việt Nam)
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{job.title}</h4>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {job.channelResults.map((cr) => (
                    <span
                      key={cr.channel}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                        cr.status === 'PUBLISHED'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : cr.status === 'FAILED'
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      <ChannelIcon channel={cr.channel} className="w-3 h-3" />
                      <span>{CHANNEL_META[cr.channel].shortLabel}</span>
                      <span>
                        ·{' '}
                        {cr.status === 'PUBLISHED'
                          ? 'Đạt'
                          : cr.status === 'FAILED'
                            ? 'Lỗi'
                            : 'Chờ'}
                      </span>
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  {job.status === 'IN_REVIEW' && canApprove && (
                    <button
                      type="button"
                      onClick={() => onApproveJob(job.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Duyệt bài</span>
                    </button>
                  )}
                  {hasFailed && canAct && (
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
                      <span>Sửa trong Xưởng</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenLogs(job.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>Xem dòng thời gian</span>
                  </button>
                  {canAct && onDeletePost && job.status !== 'PUBLISHING' && (
                    confirmDeleteId === job.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          void onDeletePost(job.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        <span>Xác nhận xóa</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(job.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
