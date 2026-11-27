'use client';

import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  Radio,
  RotateCcw,
  X,
} from 'lucide-react';
import type { CalendarPostJob, ChannelJobResult, PublishLogStep } from '@/types/saas';
import { CHANNEL_META } from '@/utils/channelRules';
import { ChannelIcon } from '@/components/ui/common/ChannelBadge';

interface LogsDrawerProps {
  job: CalendarPostJob | null;
  canRetry: boolean;
  onClose: () => void;
  onRetryFailedOnly: (jobId: string) => void;
  onRetrySingleJob?: (jobId: string) => Promise<void> | void;
  onCancelSingleJob?: (jobId: string) => Promise<void> | void;
}

const STEP_LABELS: Record<PublishLogStep['step'], string> = {
  queued: 'Xếp hàng đợi',
  media_processed: 'Xử lý hình ảnh & video',
  policy_checked: 'Kiểm tra chính sách',
  adapter_dispatched: 'Gửi tới kênh',
  published: 'Đã xuất bản',
  failed: 'Gặp lỗi',
};

const JOB_STATUS_LABELS: Record<ChannelJobResult['status'], string> = {
  PENDING: 'Đang chờ',
  PUBLISHING: 'Đang đăng',
  PUBLISHED: 'Hoàn tất',
  FAILED: 'Thất bại',
};

export const LogsDrawer: React.FC<LogsDrawerProps> = ({
  job,
  canRetry,
  onClose,
  onRetryFailedOnly,
  onRetrySingleJob,
  onCancelSingleJob,
}) => {
  if (!job) return null;

  const failedChannels = job.channelResults.filter((r) => r.status === 'FAILED');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-2xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logs-drawer-title"
    >
      <div className="fixed inset-0" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l border-slate-200">
        {/* Đầu ngăn kéo */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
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
                <span>{job.mode === 'SANDBOX' ? 'Chế độ Thử nghiệm' : 'Chạy Thực tế'}</span>
              </span>
              <span className="text-[11px] font-mono text-slate-500 truncate">
                {job.idempotencyKey}
              </span>
            </div>
            <h3
              id="logs-drawer-title"
              className="mt-1.5 text-sm sm:text-base font-bold text-slate-900 line-clamp-2"
            >
              {job.title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Mã cửa hàng: <code>{job.workspaceId}</code> · {job.scheduledAtUtc7} (Giờ Việt Nam)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn kéo nhật ký"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thân ngăn kéo */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Tổng hợp trạng thái từng kênh */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Trạng thái từng kênh ({job.channelResults.length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {job.channelResults.map((cr) => (
                <div
                  key={cr.channel}
                  className={`rounded-xl border p-2.5 text-xs ${
                    cr.status === 'PUBLISHED'
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : cr.status === 'FAILED'
                        ? 'border-rose-200 bg-rose-50/60'
                        : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                      <ChannelIcon channel={cr.channel} className="w-3.5 h-3.5" />
                      {CHANNEL_META[cr.channel].shortLabel}
                    </span>
                    <span className="text-[10px] font-bold">
                      {JOB_STATUS_LABELS[cr.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 truncate">
                    {cr.errorMessage ?? cr.externalPostId ?? cr.updatedAt}
                  </p>
                  {canRetry && cr.jobId && (cr.status === 'FAILED' || cr.status === 'PENDING') && (
                    <div className="mt-2 flex items-center gap-1.5">
                      {cr.status === 'FAILED' && onRetrySingleJob && (
                        <button
                          type="button"
                          onClick={() => void onRetrySingleJob(cr.jobId!)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Thử lại kênh này</span>
                        </button>
                      )}
                      {cr.status === 'PENDING' && onCancelSingleJob && (
                        <button
                          type="button"
                          onClick={() => void onCancelSingleJob(cr.jobId!)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <span>Hủy chờ</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Dòng thời gian thực thi */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Dòng thời gian thực thi
            </h4>
            <ol className="relative border-l border-slate-200 ml-2.5 space-y-4">
              {job.logs.map((step) => (
                <li key={step.id} className="ml-4">
                  <span
                    className={`absolute -left-2 mt-1 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white ${
                      step.status === 'success'
                        ? 'bg-emerald-500 text-white'
                        : step.status === 'error'
                          ? 'bg-rose-500 text-white'
                          : step.status === 'warning'
                            ? 'bg-amber-500 text-white'
                            : 'bg-indigo-500 text-white'
                    }`}
                  >
                    {step.status === 'success' ? (
                      <CheckCircle2 className="w-2.5 h-2.5" />
                    ) : step.status === 'error' ? (
                      <AlertOctagon className="w-2.5 h-2.5" />
                    ) : step.status === 'warning' ? (
                      <AlertTriangle className="w-2.5 h-2.5" />
                    ) : (
                      <Clock className="w-2.5 h-2.5" />
                    )}
                  </span>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-slate-900">
                        {STEP_LABELS[step.step]} ·{' '}
                        {step.channel === 'system'
                          ? 'Hệ thống'
                          : CHANNEL_META[step.channel].shortLabel}
                      </span>
                      <span className="tabular-nums text-slate-500">
                        {step.timestamp}
                        {typeof step.durationMs === 'number' ? ` · ${step.durationMs} mili-giây` : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{step.message}</p>
                    {step.detail && (
                      <p className="text-[11px] text-slate-600 break-words">
                        {step.detail}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Chân ngăn kéo */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5 bg-slate-50">
          <span className="text-[11px] text-slate-500">
            Bảo vệ chống đăng trùng: kênh đã hoàn tất sẽ không đăng lại.
          </span>
          <div className="flex items-center gap-2">
            {failedChannels.length > 0 && canRetry && (
              <button
                type="button"
                onClick={() => onRetryFailedOnly(job.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Thử lại chỉ các kênh lỗi ({failedChannels.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
