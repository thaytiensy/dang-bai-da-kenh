'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  Lock,
  PlugZap,
  Radio,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import type { ChannelId, Workspace } from '@/types/saas';
import { PLAN_SPECS } from '@/data/mockSaasData';
import { CHANNEL_META } from '@/utils/channelRules';
import { PLAN_LABELS, ROLE_LABELS } from '@/utils/labels';
import { ChannelIcon } from '@/components/ui/common/ChannelBadge';

interface ChannelsViewProps {
  workspace: Workspace;
  onOneClickSandboxAll: () => Promise<void> | void;
  onConnectChannel: (channel: ChannelId, mode: 'SANDBOX' | 'LIVE') => Promise<void> | void;
  onDisconnectChannel: (channel: ChannelId) => Promise<void> | void;
  onRefreshSync?: () => Promise<void> | void;
  onGoToBilling: () => void;
}

export const ChannelsView: React.FC<ChannelsViewProps> = ({
  workspace,
  onOneClickSandboxAll,
  onConnectChannel,
  onDisconnectChannel,
  onRefreshSync,
  onGoToBilling,
}) => {
  const [connectingChannel, setConnectingChannel] = useState<ChannelId | null>(null);
  const [bulkConnecting, setBulkConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const planSpec = PLAN_SPECS[workspace.plan];

  const connectedCount = workspace.channels.filter(
    (c) => c.status !== 'DISCONNECTED'
  ).length;
  const liveCount = workspace.channels.filter((c) => c.status === 'CONNECTED').length;
  const sandboxCount = workspace.channels.filter((c) => c.status === 'SANDBOX').length;
  const expiringCount = workspace.channels.filter((c) => c.status === 'TOKEN_EXPIRING').length;
  const disconnectedCount = workspace.channels.filter(
    (c) => c.status === 'DISCONNECTED'
  ).length;
  const maxChannels = planSpec.maxChannels;
  const atLimit = maxChannels !== null && connectedCount >= maxChannels;
  const canManage =
    workspace.role === 'OWNER' || workspace.role === 'ADMIN';

  const handleRefreshSync = async () => {
    if (!onRefreshSync) return;
    setSyncing(true);
    try {
      await onRefreshSync();
    } finally {
      setSyncing(false);
    }
  };
  const handleConnect = async (channel: ChannelId, mode: 'SANDBOX' | 'LIVE') => {
    setConnectingChannel(channel);
    try {
      await onConnectChannel(channel, mode);
    } finally {
      setConnectingChannel(null);
    }
  };

  const handleDisconnect = async (channel: ChannelId) => {
    setConnectingChannel(channel);
    try {
      await onDisconnectChannel(channel);
    } finally {
      setConnectingChannel(null);
    }
  };

  const handleBulkSandbox = async () => {
    setBulkConnecting(true);
    try {
      await onOneClickSandboxAll();
    } finally {
      setBulkConnecting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Đầu trang + Nút tạo kết nối Thử nghiệm 1 chạm */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Kết Nối 6 Kênh Theo Cửa Hàng ({connectedCount}/{maxChannels === null ? 'Không giới hạn' : maxChannels})
            </h3>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              Gói {PLAN_LABELS[workspace.plan]}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Mỗi kênh lưu khóa kết nối mã hóa riêng cho <strong className="text-slate-700">{workspace.name}</strong> — không trộn dữ liệu giữa các cửa hàng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefreshSync && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleRefreshSync()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Đang đồng bộ...' : 'Làm mới đồng bộ'}</span>
            </button>
          )}
          {atLimit && (
            <button
              type="button"
              onClick={onGoToBilling}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              <span>Chạm trần {maxChannels} kênh · Nâng cấp</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={!canManage || bulkConnecting}
            onClick={() => void handleBulkSandbox()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <FlaskConical className="w-4 h-4" />
            <span>{bulkConnecting ? 'Đang tạo kết nối...' : 'Tạo kết nối Thử nghiệm 1 chạm'}</span>
          </button>
        </div>
      </div>

      {/* Thanh tổng quan đồng bộ 6 kênh Đợt 1 & Đợt 2 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-emerald-700">Kênh Thực tế</p>
          <p className="text-lg font-bold text-emerald-900 tabular-nums">{liveCount}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-amber-700">Kênh Thử nghiệm</p>
          <p className="text-lg font-bold text-amber-900 tabular-nums">{sandboxCount}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-rose-700">Sắp hết hạn</p>
          <p className="text-lg font-bold text-rose-900 tabular-nums">{expiringCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-[11px] font-semibold text-slate-500">Chưa kết nối</p>
          <p className="text-lg font-bold text-slate-800 tabular-nums">{disconnectedCount}</p>
        </div>
      </div>

      {/* Thông báo giới hạn phân quyền */}
      {!canManage && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs text-slate-700">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          <span>
            Vai trò <strong>{ROLE_LABELS[workspace.role]}</strong> chỉ được xem trạng thái kết nối. Chỉ <strong>Chủ sở hữu</strong> hoặc <strong>Quản trị viên</strong> mới được thêm hoặc ngắt kênh.
          </span>
        </div>
      )}

      {/* 6 thẻ kênh */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {workspace.channels.map((conn) => {
          const meta = CHANNEL_META[conn.channel];
          const isConnected = conn.status !== 'DISCONNECTED';
          const isLoading = connectingChannel === conn.channel;
          const blockedByQuota = !isConnected && atLimit;

          return (
            <article
              key={conn.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${meta.badgeBgClass}`}
                    >
                      <ChannelIcon channel={conn.channel} className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {meta.label}
                      </h4>
                      <p className="text-[11px] text-slate-500">{meta.wave}</p>
                    </div>
                  </div>

                  {conn.status === 'CONNECTED' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <Radio className="w-3 h-3" />
                      Thực tế
                    </span>
                  )}
                  {conn.status === 'SANDBOX' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      <FlaskConical className="w-3 h-3" />
                      Thử nghiệm
                    </span>
                  )}
                  {conn.status === 'TOKEN_EXPIRING' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      <AlertTriangle className="w-3 h-3" />
                      Sắp hết hạn
                    </span>
                  )}
                  {conn.status === 'DISCONNECTED' && (
                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                      Chưa kết nối
                    </span>
                  )}
                </div>

                {isConnected ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 space-y-1">
                    <p className="text-xs font-bold text-slate-900">
                      {conn.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {conn.handle} · {conn.followersLabel}
                    </p>
                    <div className="flex items-center gap-1.5 pt-1 text-[10px] text-emerald-700 font-medium">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>
                        Đồng bộ: {conn.lastSyncedAt ?? 'Vừa xong'} · Hạn khóa:{' '}
                        {conn.tokenExpiresAt ?? 'Dùng thử không giới hạn'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-500">
                    {meta.mediaRequirement}
                  </div>
                )}
              </div>

              {/* Thao tác kết nối */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                {isConnected ? (
                  <>
                    {conn.status === 'SANDBOX' ? (
                      <button
                        type="button"
                        disabled={!canManage || isLoading}
                        onClick={() => void handleConnect(conn.channel, 'LIVE')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Kết nối Thực tế</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canManage || isLoading}
                        onClick={() => void handleConnect(conn.channel, 'LIVE')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Làm mới khóa</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!canManage || isLoading}
                      onClick={() => void handleDisconnect(conn.channel)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Unplug className="w-3.5 h-3.5" />
                      <span>Ngắt</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!canManage || blockedByQuota || isLoading}
                      onClick={() => void handleConnect(conn.channel, 'SANDBOX')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-45 cursor-pointer"
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>Bật Thử nghiệm</span>
                    </button>
                    <button
                      type="button"
                      disabled={!canManage || blockedByQuota || isLoading}
                      onClick={() => void handleConnect(conn.channel, 'LIVE')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
                    >
                      <PlugZap className="w-3.5 h-3.5" />
                      <span>Kết nối Thực tế</span>
                    </button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Ghi chú bảo mật */}
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          <strong>Chế độ tách biệt đa cửa hàng:</strong> Kênh Facebook, TikTok và Zalo của cửa hàng này hoàn toàn độc lập với các cửa hàng khác trong tài khoản của bạn.
        </span>
      </div>
    </div>
  );
};
