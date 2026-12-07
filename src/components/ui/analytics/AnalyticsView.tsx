'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  MousePointerClick,
  RefreshCw,
  Send,
  ThumbsUp,
} from 'lucide-react';
import type { PostAnalyticsRecord, ShortLinkRecord } from '@/core/types/backend';
import type { ChannelId, Workspace } from '@/types/saas';
import { CHANNEL_META } from '@/utils/channelRules';

interface AnalyticsOverview {
  summary: {
    totalPosts: number;
    publishedJobs: number;
    failedJobs: number;
    totalShortLinkClicks: number;
    totalLandingViews: number;
    totalLandingCtaClicks: number;
    totalViews: number;
    totalEngagement: number;
  };
  byChannel: Array<{
    channel: ChannelId;
    publishedJobs: number;
    failedJobs: number;
    shortLinkClicks: number;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    hasLiveAccount: boolean;
  }>;
  shortLinks: ShortLinkRecord[];
  postMetrics: Array<{
    postId: string;
    title: string;
    status: string;
    publishedAt: string | null;
    channels: PostAnalyticsRecord[];
    shortLinkClicks: number;
  }>;
}

interface AnalyticsViewProps {
  workspace: Workspace;
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ workspace, onToast }) => {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/analytics', {
        headers: { 'x-workspace-id': workspace.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (json?.ok) {
        setData(json.data as AnalyticsOverview);
      }
    } catch {
      onToast('Không thể tải báo cáo hiệu quả.', 'error');
    } finally {
      setLoading(false);
    }
  }, [workspace.id, onToast]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleSyncLive = async () => {
    setSyncing(true);
    setSyncNotice(null);
    try {
      const res = await fetch('/api/v1/analytics', {
        method: 'POST',
        headers: { 'x-workspace-id': workspace.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        onToast(json?.error?.message || 'Không thể đồng bộ chỉ số từ kênh.', 'error');
        return;
      }
      const { syncResult, ...overview } = json.data;
      setData(overview as AnalyticsOverview);
      if (syncResult?.skippedReason) {
        setSyncNotice(syncResult.skippedReason);
        onToast(syncResult.skippedReason, 'info');
      } else {
        setSyncNotice(`Đã đồng bộ ${syncResult?.syncedCount ?? 0} bản ghi chỉ số thực tế.`);
        onToast(`Đã đồng bộ ${syncResult?.syncedCount ?? 0} bản ghi từ kênh OAuth.`, 'success');
      }
    } finally {
      setSyncing(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
        <span>Đang tổng hợp số liệu hiệu quả chiến dịch...</span>
      </div>
    );
  }

  const summary = data?.summary ?? {
    totalPosts: 0,
    publishedJobs: 0,
    failedJobs: 0,
    totalShortLinkClicks: 0,
    totalLandingViews: 0,
    totalLandingCtaClicks: 0,
    totalViews: 0,
    totalEngagement: 0,
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Hiệu Quả Bài Đăng & Chuyển Đổi UTM
          </h3>
          <p className="text-xs text-slate-500">
            Tổng hợp số liệu thật từ Neon Postgres: lượt bấm Link UTM, Trang đích và chỉ số đồng bộ qua OAuth Thực tế.
          </p>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleSyncLive()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          <span>Đồng bộ chỉ số OAuth Thực tế</span>
        </button>
      </div>

      {syncNotice && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-900 flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600" />
          <span>{syncNotice}</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lượt đăng thành công</span>
            <Send className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.publishedJobs}
          </p>
          <p className="text-[11px] text-slate-500">
            {summary.totalPosts} bài · {summary.failedJobs} lỗi
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lượt bấm Link UTM</span>
            <MousePointerClick className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {summary.totalShortLinkClicks}
          </p>
          <p className="text-[11px] text-slate-500">
            {data?.shortLinks.length ?? 0} link theo dõi
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Trang Đích & CTA</span>
            <Eye className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.totalLandingViews}
          </p>
          <p className="text-[11px] text-slate-500">
            {summary.totalLandingCtaClicks} lượt bấm nút mua
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tương tác OAuth thật</span>
            <ThumbsUp className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.totalEngagement}
          </p>
          <p className="text-[11px] text-slate-500">
            {summary.totalViews} lượt xem từ kênh thực tế
          </p>
        </div>
      </div>

      {/* Bảng theo kênh */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <span>Hiệu suất theo từng Kênh</span>
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-4 font-semibold">Kênh</th>
                <th className="py-2.5 px-3 font-semibold">Trạng thái OAuth</th>
                <th className="py-2.5 px-3 font-semibold text-right">Đã đăng</th>
                <th className="py-2.5 px-3 font-semibold text-right">Click UTM</th>
                <th className="py-2.5 px-3 font-semibold text-right">Lượt xem</th>
                <th className="py-2.5 px-4 font-semibold text-right">Thích / BL / Chia sẻ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.byChannel ?? []).map((row) => (
                <tr key={row.channel} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-bold text-slate-900">
                    {CHANNEL_META[row.channel].label}
                  </td>
                  <td className="py-2.5 px-3">
                    {row.hasLiveAccount ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" />
                        OAuth Thực tế
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        Chưa nối Thực tế
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                    {row.publishedJobs}
                    {row.failedJobs > 0 && (
                      <span className="text-rose-600 ml-1">({row.failedJobs} lỗi)</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-bold text-emerald-700">
                    {row.shortLinkClicks}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{row.views}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-slate-600">
                    {row.likes} / {row.comments} / {row.shares}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Chi tiết từng bài đăng */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-slate-100">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
            Theo dõi theo từng Bài Đăng ({data?.postMetrics.length ?? 0})
          </h4>
        </div>
        {(data?.postMetrics.length ?? 0) === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Chưa có bài đăng nào trong không gian làm việc này.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data!.postMetrics.map((pm) => {
              const totalViews = pm.channels.reduce((s, c) => s + c.views, 0);
              const totalLikes = pm.channels.reduce((s, c) => s + c.likes, 0);
              const totalComments = pm.channels.reduce((s, c) => s + c.comments, 0);
              return (
                <div
                  key={pm.postId}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{pm.title}</p>
                    <p className="text-[11px] text-slate-500">
                      Trạng thái: <strong>{pm.status}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-600 tabular-nums shrink-0">
                    <span className="rounded-lg bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                      {pm.shortLinkClicks} click UTM
                    </span>
                    <span>{totalViews} xem</span>
                    <span>{totalLikes} thích</span>
                    <span>{totalComments} bình luận</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
