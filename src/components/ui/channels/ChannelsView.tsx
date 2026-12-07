'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code,
  Copy,
  ExternalLink,
  FlaskConical,
  Globe,
  KeyRound,
  Lock,
  PlugZap,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Trash2,
  Unplug,
  Webhook,
  X,
} from 'lucide-react';
import type { ChannelId, Workspace } from '@/types/saas';
import { PLAN_SPECS } from '@/lib/constants/saas-specs';
import { CHANNEL_META } from '@/utils/channelRules';
import { PLAN_LABELS, ROLE_LABELS } from '@/utils/labels';
import { ChannelIcon } from '@/components/ui/common/ChannelBadge';
import type { CustomDestination, WebhookAuthType, WebhookPayloadFormat } from '@/core/types/backend';

interface ChannelsViewProps {
  workspace: Workspace;
  onOneClickSandboxAll: () => Promise<void> | void;
  onConnectChannel: (channel: ChannelId, mode: 'SANDBOX' | 'LIVE') => Promise<void> | void;
  onDisconnectChannel: (channel: ChannelId) => Promise<void> | void;
  onRefreshSync?: () => Promise<void> | void;
  onSaveBrandKit?: (patch: {
    brandName: string;
    niche: string;
    websiteOrShopUrl: string;
    watermarkText: string;
    defaultHashtags: string[];
    forbiddenTerms: string[];
  }) => Promise<void>;
  onGoToBilling: () => void;
}

export const ChannelsView: React.FC<ChannelsViewProps> = ({
  workspace,
  onOneClickSandboxAll,
  onConnectChannel,
  onDisconnectChannel,
  onRefreshSync,
  onSaveBrandKit,
  onGoToBilling,
}) => {
  const [activeTab, setActiveTab] = useState<'social' | 'brand' | 'advanced'>('social');
  const [advancedSubTab, setAdvancedSubTab] = useState<'destinations' | 'inbound'>('destinations');
  const [bkBrandName, setBkBrandName] = useState(workspace.brandProfile.shopName || workspace.name);
  const [bkNiche, setBkNiche] = useState(workspace.brandProfile.niche || '');
  const [bkWebsite, setBkWebsite] = useState(workspace.brandProfile.websiteOrShopUrl || '');
  const [bkWatermark, setBkWatermark] = useState(workspace.brandProfile.watermarkText || '');
  const [bkHashtags, setBkHashtags] = useState((workspace.brandProfile.defaultHashtags ?? []).join(', '));
  const [bkForbidden, setBkForbidden] = useState((workspace.brandProfile.forbiddenTerms ?? []).join(', '));
  const [savingBrandKit, setSavingBrandKit] = useState(false);
  const [brandSavedMsg, setBrandSavedMsg] = useState<string | null>(null);
  const [connectingChannel, setConnectingChannel] = useState<ChannelId | null>(null);
  const [bulkConnecting, setBulkConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Danh sách các website/app tùy biến kết nối ra ngoài (tải thật từ API/PostgreSQL)
  const [destinations, setDestinations] = useState<CustomDestination[]>([]);
  const [loadingDestinations, setLoadingDestinations] = useState(false);
  const [destinationsError, setDestinationsError] = useState<string | null>(null);
  const [savingDestination, setSavingDestination] = useState(false);
  const [workspaceApiKey, setWorkspaceApiKey] = useState<string>('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [testingDestId, setTestingDestId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; ok: boolean; message: string } | null>(null);

  // Form tạo kết nối website/app mới
  const [newDestName, setNewDestName] = useState('');
  const [newDestUrl, setNewDestUrl] = useState('');
  const [newDestMethod, setNewDestMethod] = useState<'POST' | 'PUT'>('POST');
  const [newDestFormat, setNewDestFormat] = useState<WebhookPayloadFormat>('standard_json');
  const [newDestAuthType, setNewDestAuthType] = useState<WebhookAuthType>('none');
  const [newDestAuthHeader, setNewDestAuthHeader] = useState('');
  const [newDestAuthSecret, setNewDestAuthSecret] = useState('');

  // Trạng thái sao chép URL Inbound Webhook
  const [copiedInbound, setCopiedInbound] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const planSpec = PLAN_SPECS[workspace.plan];
  const connectedCount = workspace.channels.filter((c) => c.status !== 'DISCONNECTED').length;
  const liveCount = workspace.channels.filter((c) => c.status === 'CONNECTED').length;
  const sandboxCount = workspace.channels.filter((c) => c.status === 'SANDBOX').length;
  const expiringCount = workspace.channels.filter((c) => c.status === 'TOKEN_EXPIRING').length;
  const disconnectedCount = workspace.channels.filter((c) => c.status === 'DISCONNECTED').length;
  const maxChannels = planSpec.maxChannels;
  const atLimit = maxChannels !== null && connectedCount >= maxChannels;
  const canManage = workspace.role === 'OWNER' || workspace.role === 'ADMIN';

  const inboundWebhookUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/api/v1/webhook-inbound?workspace_id=${workspace.id}`
    : `https://dangbaidakenh.vn/api/v1/webhook-inbound?workspace_id=${workspace.id}`;

  const loadDestinations = useCallback(async () => {
    setLoadingDestinations(true);
    setDestinationsError(null);
    try {
      const res = await fetch('/api/v1/destinations', {
        headers: { 'x-workspace-id': workspace.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setDestinationsError(json?.error?.message || 'Không thể tải danh sách đích đến Webhook.');
        return;
      }
      setDestinations((json.data.destinations ?? []) as CustomDestination[]);
      if (typeof json.data.inboundApiKey === 'string') {
        setWorkspaceApiKey(json.data.inboundApiKey);
      }
    } catch {
      setDestinationsError('Lỗi kết nối khi tải danh sách đích đến Webhook.');
    } finally {
      setLoadingDestinations(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    void loadDestinations();
  }, [loadDestinations]);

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

  const handleAddDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDestName.trim() || !newDestUrl.trim()) return;
    setSavingDestination(true);
    setDestinationsError(null);
    try {
      const res = await fetch('/api/v1/destinations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': workspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          name: newDestName.trim(),
          targetUrl: newDestUrl.trim(),
          httpMethod: newDestMethod,
          authType: newDestAuthType,
          authHeader: newDestAuthHeader.trim() || undefined,
          authSecret: newDestAuthSecret.trim() || undefined,
          payloadFormat: newDestFormat,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok || !json?.data?.destination) {
        setDestinationsError(json?.error?.message || 'Không thể lưu đích đến Webhook.');
        return;
      }
      const created = json.data.destination as CustomDestination;
      setDestinations((prev) => [created, ...prev]);
      setShowAddModal(false);
      setNewDestName('');
      setNewDestUrl('');
      setNewDestAuthSecret('');
      setNewDestAuthHeader('');
    } catch {
      setDestinationsError('Lỗi kết nối khi lưu đích đến Webhook.');
    } finally {
      setSavingDestination(false);
    }
  };

  const handleDeleteDestination = async (id: string) => {
    setDestinationsError(null);
    try {
      const res = await fetch(`/api/v1/destinations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-workspace-id': workspace.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setDestinationsError(json?.error?.message || 'Không thể xóa đích đến Webhook.');
        return;
      }
      setDestinations((prev) => prev.filter((d) => d.id !== id));
    } catch {
      setDestinationsError('Lỗi kết nối khi xóa đích đến Webhook.');
    }
  };

  const handlePingTest = async (dest: CustomDestination) => {
    setTestingDestId(dest.id);
    setTestResult(null);
    try {
      const res = await fetch(`/api/v1/destinations/${encodeURIComponent(dest.id)}/test`, {
        method: 'POST',
        headers: { 'x-workspace-id': workspace.id },
        credentials: 'include',
      });
      const json = await res.json();
      const result = json?.data?.testResult as
        | { ok: boolean; httpStatus: number; latencyMs?: number; message: string }
        | undefined;
      if (!res.ok || !json?.ok || !result) {
        setTestResult({
          id: dest.id,
          ok: false,
          message: json?.error?.message || 'Kiểm tra kết nối thất bại.',
        });
        return;
      }
      setTestResult({
        id: dest.id,
        ok: result.ok,
        message: result.message,
      });
      setDestinations((prev) =>
        prev.map((d) =>
          d.id === dest.id
            ? {
                ...d,
                lastTestedAt: new Date().toISOString(),
                lastStatus: result.httpStatus,
                lastError: result.ok ? null : result.message,
              }
            : d
        )
      );
    } catch {
      setTestResult({
        id: dest.id,
        ok: false,
        message: 'Không thể kết nối tới máy chủ để kiểm tra Webhook.',
      });
    } finally {
      setTestingDestId(null);
    }
  };

  const copyToClipboard = (text: string, type: 'inbound' | 'key') => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      if (type === 'inbound') {
        setCopiedInbound(true);
        setTimeout(() => setCopiedInbound(false), 2000);
      } else {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 2000);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Thanh điều hướng 3 khối kết nối */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('social')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === 'social'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span>6 Mạng Xã Hội Chính</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                activeTab === 'social' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {connectedCount}/6
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('brand')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === 'brand'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Hồ Sơ Thương Hiệu</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('advanced')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === 'advanced'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Code className="w-4 h-4" />
            <span>Nâng cao (API / Webhook)</span>
          </button>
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
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {workspace.name} · Gói {PLAN_LABELS[workspace.plan]}
          </span>
        </div>
      </div>

      {/* Thanh tổng quan đồng bộ 6 kênh */}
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

      {/* TAB 1: 6 KÊNH MẠNG XÃ HỘI CHÍNH */}
      {activeTab === 'social' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Kênh Mạng Xã Hội Trực Tiếp ({connectedCount}/{maxChannels === null ? 'Không giới hạn' : maxChannels})
              </h4>
              <p className="text-xs text-slate-500">
                Hỗ trợ đăng tải trực tiếp theo chuẩn kỹ thuật từng nền tảng, có gắn watermark và kiểm tra vùng an toàn.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <FlaskConical className="w-4 h-4" />
                <span>{bulkConnecting ? 'Đang tạo kết nối...' : 'Bật Thử Nghiệm 6 Kênh 1 Chạm'}</span>
              </button>
            </div>
          </div>

          {!canManage && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs text-slate-700">
              <Lock className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                Vai trò <strong>{ROLE_LABELS[workspace.role]}</strong> chỉ được xem. Chỉ <strong>Chủ sở hữu</strong> hoặc <strong>Quản trị viên</strong> mới được thêm/ngắt kênh.
              </span>
            </div>
          )}

          {/* 6 Thẻ Kênh */}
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
                          <h4 className="text-sm font-bold text-slate-900">{meta.label}</h4>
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
                        <p className="text-xs font-bold text-slate-900">{conn.displayName}</p>
                        <p className="text-[11px] text-slate-500">
                          {conn.handle} · {conn.followersLabel}
                        </p>
                        <div className="flex items-center gap-1.5 pt-1 text-[10px] text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            Đồng bộ: {conn.lastSyncedAt ?? 'Vừa xong'} · Khóa:{' '}
                            {conn.tokenExpiresAt ?? 'Dùng thử an toàn'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-500">
                        {meta.mediaRequirement}
                      </div>
                    )}
                  </div>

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
                            <span>Nâng lên Thực tế</span>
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
        </div>
      )}

      {/* TAB 2: HỒ SƠ THƯƠNG HIỆU (BRAND KIT) */}
      {activeTab === 'brand' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!onSaveBrandKit) return;
            setSavingBrandKit(true);
            setBrandSavedMsg(null);
            try {
              await onSaveBrandKit({
                brandName: bkBrandName.trim() || workspace.name,
                niche: bkNiche.trim(),
                websiteOrShopUrl: bkWebsite.trim(),
                watermarkText: bkWatermark.trim(),
                defaultHashtags: bkHashtags
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                forbiddenTerms: bkForbidden
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              });
              setBrandSavedMsg('Đã lưu Hồ sơ Thương hiệu xuống Neon Postgres.');
            } finally {
              setSavingBrandKit(false);
            }
          }}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4"
        >
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Bộ Nhận Diện Thương Hiệu & Từ Cấm Riêng ({workspace.name})
            </h4>
            <p className="text-xs text-slate-500">
              AI tự động dùng tên thương hiệu, hashtag mặc định và danh sách từ cấm này mỗi khi tối ưu bài viết.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-slate-700 space-y-1">
              <span>Tên thương hiệu / Cửa hàng</span>
              <input
                type="text"
                disabled={!canManage}
                value={bkBrandName}
                onChange={(e) => setBkBrandName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 space-y-1">
              <span>Ngành hàng / Lĩnh vực</span>
              <input
                type="text"
                disabled={!canManage}
                value={bkNiche}
                onChange={(e) => setBkNiche(e.target.value)}
                placeholder="VD: Mỹ phẩm thiên nhiên, Gia dụng thông minh..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 space-y-1">
              <span>Website / Gian hàng chính</span>
              <input
                type="url"
                disabled={!canManage}
                value={bkWebsite}
                onChange={(e) => setBkWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 space-y-1">
              <span>Chữ đóng dấu bản quyền (Watermark)</span>
              <input
                type="text"
                disabled={!canManage}
                value={bkWatermark}
                onChange={(e) => setBkWatermark(e.target.value)}
                placeholder="@thuonghieu"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-slate-700 space-y-1">
              <span>Hashtag mặc định (cách nhau dấu phẩy)</span>
              <input
                type="text"
                disabled={!canManage}
                value={bkHashtags}
                onChange={(e) => setBkHashtags(e.target.value)}
                placeholder="#TenShop, #ReviewThucTe"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 space-y-1">
              <span>Từ khóa cấm riêng của shop (cách nhau dấu phẩy)</span>
              <input
                type="text"
                disabled={!canManage}
                value={bkForbidden}
                onChange={(e) => setBkForbidden(e.target.value)}
                placeholder="VD: tên đối thủ, từ nhạy cảm nội bộ..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
          </div>

          {brandSavedMsg && (
            <p className="text-xs font-semibold text-emerald-700">{brandSavedMsg}</p>
          )}

          {canManage && (
            <button
              type="submit"
              disabled={savingBrandKit}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <span>{savingBrandKit ? 'Đang lưu...' : 'Lưu Hồ Sơ Thương Hiệu'}</span>
            </button>
          )}
        </form>
      )}

      {/* TAB 3: TÍCH HỢP NÂNG CAO (API / WEBHOOK) */}
      {activeTab === 'advanced' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAdvancedSubTab('destinations')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                advancedSubTab === 'destinations'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Đích đến Webhook ({destinations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAdvancedSubTab('inbound')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                advancedSubTab === 'inbound'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Webhook className="w-3.5 h-3.5" />
              <span>Cổng Tiếp Nhận Inbound API</span>
            </button>
          </div>

          {advancedSubTab === 'destinations' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Cổng Xuất Bài Viết Tùy Biến (Universal Webhook & REST APIs)
              </h4>
              <p className="text-xs text-slate-500">
                Cho phép đồng bộ nội dung tự động tới <strong>bất kỳ trang web, blog (WordPress, Shopify, Ghost, Webflow)</strong> hoặc ứng dụng (Telegram, Discord, Slack, Zapier, Make, App nội bộ) có trên internet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Kết Nối Web / App Mới</span>
            </button>
          </div>

          {/* Danh sách các website/app tùy biến đã kết nối */}
          {destinationsError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{destinationsError}</span>
            </div>
          )}

          {loadingDestinations && destinations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Đang tải danh sách đích đến Webhook từ cơ sở dữ liệu...
            </div>
          ) : destinations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                Chưa có đích đến Webhook nào được lưu
              </p>
              <p className="text-xs text-slate-500">
                Bấm &quot;+ Kết Nối Web / App Mới&quot; để thêm WordPress, Telegram, Discord, Slack hoặc API nội bộ của bạn.
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {destinations.map((dest) => {
              const isTesting = testingDestId === dest.id;
              const result = testResult?.id === dest.id ? testResult : null;

              return (
                <div
                  key={dest.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700">
                          <Globe className="w-5 h-5" />
                        </div>
                        <div>
                          <h5 className="text-sm font-bold text-slate-900">{dest.name}</h5>
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 uppercase">
                            {dest.payloadFormat} · {dest.httpMethod}
                          </span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <Activity className="w-3 h-3" />
                        Sẵn sàng
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-2.5 text-xs space-y-1">
                      <p className="text-[11px] font-mono text-slate-700 truncate" title={dest.targetUrl}>
                        <strong>URL:</strong> {dest.targetUrl}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                        <span>Xác thực: <strong>{dest.authType.toUpperCase()}</strong></span>
                        <span>· Kiểm tra: <strong>{dest.lastTestedAt ?? 'Chưa thử'}</strong></span>
                        {dest.lastStatus && (
                          <span className="text-emerald-700 font-bold">· Mã HTTP: {dest.lastStatus}</span>
                        )}
                      </div>
                    </div>

                    {result && (
                      <div
                        className={`rounded-xl px-3 py-2 text-xs flex items-center gap-2 ${
                          result.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {result.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                        <span>{result.message}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isTesting}
                      onClick={() => void handlePingTest(dest)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                    >
                      <Activity className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin text-indigo-600' : ''}`} />
                      <span>{isTesting ? 'Đang kiểm tra...' : 'Kiểm Tra Kết Nối (Ping)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDestination(dest.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      title="Xóa đích đến"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          </div>
          )}

          {/* TAB 3B: CỔNG TIẾP NHẬN NỘI DUNG TỰ ĐỘNG (INBOUND WEBHOOK API) */}
          {advancedSubTab === 'inbound' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
                  <Webhook className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-slate-900">
                    Cổng Tiếp Nhận Nội Dung Tự Động (Inbound Webhook Endpoint)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Gửi yêu cầu HTTP POST từ <strong>Google Form, Typeform, Shopify, Zapier, Make, n8n</strong> hoặc bất kỳ CRM nào để tự động sinh 6 bài viết đa kênh.
                  </p>
                </div>
              </div>
            </div>

            {/* URL Endpoint của Cửa Hàng */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Đường dẫn nhận Webhook dành riêng cho cửa hàng ({workspace.name}):
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={inboundWebhookUrl}
                  className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-800 select-all"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(inboundWebhookUrl, 'inbound')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  {copiedInbound ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedInbound ? 'Đã chép' : 'Sao chép URL'}</span>
                </button>
              </div>
            </div>

            {/* Khóa API của Workspace */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Khóa xác thực API (X-API-Key):
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={workspaceApiKey}
                  className="w-full max-w-md rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-800 select-all"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(workspaceApiKey, 'key')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey ? 'Đã chép' : 'Sao chép khóa'}</span>
                </button>
              </div>
            </div>

            {/* Mẫu code gọi nhanh cURL & JavaScript */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Code className="w-4 h-4 text-indigo-600" />
                <span>Ví dụ lệnh cURL gọi từ máy chủ hoặc Zapier / Make:</span>
              </h5>
              <div className="rounded-xl bg-slate-950 p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
                <pre>{`curl -X POST "${inboundWebhookUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${workspaceApiKey}" \\
  -d '{
    "title": "Ra mắt Bộ Sưu Tập Mùa Đông Mới",
    "content": "Ưu đãi giảm 20% duy nhất hôm nay cho các đơn hàng đầu tiên. Chất liệu nỉ bông ấm áp...",
    "mediaUrls": ["https://cdn.example.com/bo-suu-tap.jpg"],
    "action": "draft",
    "tone": "soft_sell"
  }'`}</pre>
              </div>
            </div>
          </div>
        </div>
          )}
        </div>
      )}

      {/* Modal Thêm Kết Nối Website / App Mới */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-indigo-600" />
                <h4 className="text-base font-bold text-slate-900">
                  Kết Nối Website Hoặc Ứng Dụng Mới
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddDestination} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên website hoặc ứng dụng
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Blog WordPress Công Ty, Bot Telegram VIP..."
                  value={newDestName}
                  onChange={(e) => setNewDestName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Đường dẫn Webhook / API URL (bất kỳ trên internet)
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://my-website.com/api/webhook hoặc /wp-json/wp/v2/posts"
                  value={newDestUrl}
                  onChange={(e) => setNewDestUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chuẩn định dạng Payload
                  </label>
                  <select
                    value={newDestFormat}
                    onChange={(e) => setNewDestFormat(e.target.value as WebhookPayloadFormat)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="standard_json">Chuẩn REST API (JSON)</option>
                    <option value="wordpress_rest">WordPress REST API</option>
                    <option value="telegram_format">Telegram Bot (HTML)</option>
                    <option value="discord_format">Discord Webhook</option>
                    <option value="slack_format">Slack Webhook</option>
                    <option value="zapier_make">Zapier / Make / n8n</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phương thức HTTP
                  </label>
                  <select
                    value={newDestMethod}
                    onChange={(e) => setNewDestMethod(e.target.value as 'POST' | 'PUT')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="POST">POST (Khuyên dùng)</option>
                    <option value="PUT">PUT</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phương thức xác thực
                  </label>
                  <select
                    value={newDestAuthType}
                    onChange={(e) => setNewDestAuthType(e.target.value as WebhookAuthType)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="none">Không cần mật khẩu</option>
                    <option value="bearer">Bearer Token</option>
                    <option value="api_key">Khóa API (Header tùy biến)</option>
                    <option value="basic_auth">Basic Auth (user:pass)</option>
                    <option value="hmac_sha256">Chữ ký số HMAC-SHA256</option>
                  </select>
                </div>

                {newDestAuthType !== 'none' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mật khẩu / Token bí mật
                    </label>
                    <input
                      type="password"
                      placeholder="Token hoặc khóa bí mật..."
                      value={newDestAuthSecret}
                      onChange={(e) => setNewDestAuthSecret(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingDestination}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{savingDestination ? 'Đang lưu...' : 'Lưu Và Kết Nối'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ghi chú bảo mật */}
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          <strong>Khả năng kết nối mở rộng:</strong> Ứng dụng hỗ trợ kết nối 2 chiều với mọi trang web, blog, CRM và hệ thống mạng xã hội trên toàn internet với cơ chế bảo vệ SSRF tuyệt đối.
        </span>
      </div>
    </div>
  );
};
