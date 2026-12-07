'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import type {
  AppSection,
  CalendarPostJob,
  ChannelConnection,
  ChannelId as UiChannelId,
  ChannelJobResult,
  EnvironmentMode,
  PlanTier,
  PublishLogStep,
  UserAccount,
  Workspace as UiWorkspace,
  WorkspaceMember as UiWorkspaceMember,
  WorkspaceRole,
} from '@/types/saas';
import type {
  ConnectedAccount,
  MasterPost,
  PublishJob,
  PublishLog,
  UsageQuota,
  User as ApiUser,
  Workspace as ApiWorkspace,
  WorkspaceMember as ApiWorkspaceMember,
} from '@/types/omni';
import type { CampaignRecord, ProductRecord } from '@/core/types/backend';
import type { QuickPostPackOutput } from '@/core/export/quick-post-pack';
import { PLAN_SPECS } from '@/lib/constants/saas-specs';
import { CHANNEL_META } from '@/utils/channelRules';
import { PLAN_LABELS, ROLE_LABELS } from '@/utils/labels';
import { SECTION_TO_ROUTE } from '@/utils/routes';
import { AppShell } from '@/components/ui/layout/AppShell';
import {
  ContentStudioView,
  type StudioDraftPayload,
  type StudioExternalCommand,
} from '@/components/ui/studio/ContentStudioView';
import {
  ProductsCampaignsView,
  type ProductToStudioDraft,
} from '@/components/ui/products/ProductsCampaignsView';
import { AnalyticsView } from '@/components/ui/analytics/AnalyticsView';
import { CalendarView } from '@/components/ui/calendar/CalendarView';
import { ChannelsView } from '@/components/ui/channels/ChannelsView';
import { LogsView } from '@/components/ui/logs/LogsView';
import type {
  SceneActivityEvent,
  SceneEventType,
  WorldActionCommand,
} from '@/components/three/worldConfig';
import { LogsDrawer } from '@/components/ui/logs/LogsDrawer';
import {
  TeamBillingView,
  type PlanChangeOptions,
  type PlanChangeResult,
} from '@/components/ui/billing/TeamBillingView';

const ALL_CHANNELS: UiChannelId[] = [
  'facebook',
  'tiktok',
  'youtube',
  'instagram',
  'threads',
  'zalo',
];

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface WorkspaceRuntimeShellProps {
  section: AppSection;
}

function getInitials(fullName: string): string {
  return (
    fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'ND'
  );
}

function formatUtc7DateTime(iso: string | null | undefined): { dateTime: string; dayLabel: string } {
  if (!iso) {
    return { dateTime: 'Chưa hẹn lịch', dayLabel: 'Bản nháp' };
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { dateTime: iso, dayLabel: iso };
  }
  const dateStr = d.toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeStr = d.toLocaleTimeString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return {
    dateTime: `${dateStr} ${timeStr}`,
    dayLabel: dateStr,
  };
}

function formatTimeUtc7(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour12: false,
  });
}

const LOG_META_LABELS: Record<string, string> = {
  externalPostId: 'Mã bài kênh ngoài',
  externalUrl: 'Đường dẫn bài đăng',
  sandbox: 'Chế độ thử nghiệm',
  idempotencyKey: 'Mã chống trùng',
  scheduledAt: 'Giờ hẹn đăng',
  staggerOffsetMinutes: 'Giãn cách gửi',
  nextRetryAt: 'Thử lại lúc',
  retryAfterSeconds: 'Chờ theo giới hạn kênh',
  backoffMs: 'Thời gian chờ',
  attempts: 'Số lần đã thử',
  maxAttempts: 'Số lần tối đa',
  retryable: 'Có thể thử lại',
  previousErrorCode: 'Mã lỗi trước',
  postMode: 'Kiểu đăng',
  isPhotoMode: 'Định dạng bài ảnh',
  inboxDraftReady: 'Nháp hộp thư sẵn sàng',
};

function formatVietnameseLogValue(key: string, value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (key === 'staggerOffsetMinutes' && typeof value === 'number') return `${value} phút`;
  if (key === 'retryAfterSeconds' && typeof value === 'number') return `${value} giây`;
  if (key === 'backoffMs' && typeof value === 'number') return `${Math.round(value / 1000)} giây`;
  if (key === 'postMode') {
    return value === 'MEDIA_UPLOAD' ? 'Lưu nháp hộp thư TikTok' : 'Đăng trực tiếp';
  }
  if ((key === 'scheduledAt' || key === 'nextRetryAt') && typeof value === 'string') {
    return formatUtc7DateTime(value).dateTime;
  }
  return String(value);
}

function formatVietnameseLogMetadata(metadata?: Record<string, unknown>): string | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined;
  const parts: string[] = [];

  const collect = (obj: Record<string, unknown>) => {
    for (const [key, val] of Object.entries(obj)) {
      if (val === null || val === undefined || key === 'durationMs' || key === 'error') continue;
      if (key === 'metadata' && typeof val === 'object' && !Array.isArray(val)) {
        collect(val as Record<string, unknown>);
        continue;
      }
      if (typeof val === 'object') continue;
      const label = LOG_META_LABELS[key] ?? key;
      parts.push(`${label}: ${formatVietnameseLogValue(key, val)}`);
    }
  };

  collect(metadata);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function mapLogStep(event: string, level: PublishLog['level']): PublishLogStep['step'] {
  const e = event.toUpperCase();
  if (level === 'error' || e.includes('FAIL')) return 'failed';
  if (e.includes('PUBLISH') || e.includes('SUCCEED') || e.includes('DONE')) return 'published';
  if (e.includes('DISPATCH') || e.includes('ADAPTER')) return 'adapter_dispatched';
  if (e.includes('POLICY')) return 'policy_checked';
  if (e.includes('MEDIA')) return 'media_processed';
  return 'queued';
}

function mapUiWorkspace(
  ws: ApiWorkspace,
  role: WorkspaceRole,
  quota: UsageQuota | null,
  accounts: ConnectedAccount[],
  members: ApiWorkspaceMember[]
): UiWorkspace {
  const bm = ws.brandMetadata ?? {};
  const channelMap = new Map<UiChannelId, ConnectedAccount>();
  for (const acc of accounts) {
    if (!channelMap.has(acc.channel)) {
      channelMap.set(acc.channel, acc);
    }
  }

  const channels: ChannelConnection[] = ALL_CHANNELS.map((ch) => {
    const acc = channelMap.get(ch);
    const meta = CHANNEL_META[ch];
    if (!acc) {
      return {
        id: `kenh-${ws.id}-${ch}`,
        workspaceId: ws.id,
        channel: ch,
        displayName: `${ws.brandName} · ${meta.shortLabel}`,
        handle: bm.handle ?? `@${ws.slug.slice(0, 18)}`,
        status: 'DISCONNECTED',
        mode: ws.environmentMode ?? 'SANDBOX',
        accountType: meta.label,
      };
    }
    return {
      id: acc.id,
      workspaceId: ws.id,
      channel: ch,
      displayName: acc.accountName,
      handle: acc.accountHandle || bm.handle || `@${ws.slug}`,
      status:
        acc.status === 'expired'
          ? 'TOKEN_EXPIRING'
          : acc.authMode === 'sandbox'
            ? 'SANDBOX'
            : 'CONNECTED',
      mode: acc.authMode === 'live' ? 'LIVE' : 'SANDBOX',
      accountType: meta.label,
      followersLabel: acc.authMode === 'sandbox' ? 'Kênh Thử nghiệm' : 'Kết nối Thực tế',
      tokenExpiresAt: acc.tokenExpiresAt
        ? new Date(acc.tokenExpiresAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
        : undefined,
      lastSyncedAt: 'Vừa đồng bộ',
    };
  });

  const uiMembers: UiWorkspaceMember[] = members.map((m) => ({
    id: m.id,
    userId: m.userId,
    name: m.fullName || m.email || 'Thành viên',
    email: m.email || '',
    role: m.role,
    joinedAt: m.joinedAt.slice(0, 10),
    status: 'ACTIVE',
  }));

  return {
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    plan: ws.planTier,
    role,
    environmentMode: ws.environmentMode ?? 'SANDBOX',
    brandProfile: {
      shopName: ws.brandName || ws.name,
      handle: bm.handle ?? `@${ws.slug.slice(0, 20)}`,
      niche: bm.niche ?? 'Thương mại điện tử và đa kênh',
      websiteOrShopUrl: bm.websiteOrShopUrl,
      watermarkText: bm.watermarkText ?? `@${ws.slug.slice(0, 20)}`,
      watermarkPosition: bm.watermarkPosition ?? 'bottom-right',
      coverThemeColor: bm.coverThemeColor ?? '#4f46e5',
      defaultHashtags: bm.defaultHashtags ?? ['#DangBaiDaKenh'],
      forbiddenTerms: bm.forbiddenTerms ?? [],
      tiktokShopProductTitle:
        bm.tiktokShopProductTitle ?? `Sản phẩm nổi bật ${ws.brandName || ws.name}`,
      tiktokShopPriceVnd: bm.tiktokShopPriceVnd ?? 249000,
    },
    usage: {
      channelsUsed: quota?.channelsConnected ?? accounts.length,
      postsThisMonth: quota?.postsScheduledThisMonth ?? 0,
      aiGenerationsThisMonth: quota?.aiGenerationsThisMonth ?? 0,
      membersCount: quota?.membersCount ?? Math.max(1, members.length),
    },
    members: uiMembers,
    channels,
  };
}

function buildCalendarPostJobs(
  workspace: UiWorkspace,
  posts: MasterPost[],
  jobs: PublishJob[],
  logs: PublishLog[]
): CalendarPostJob[] {
  const jobsByPost = new Map<string, PublishJob[]>();
  for (const job of jobs) {
    const arr = jobsByPost.get(job.postId) ?? [];
    arr.push(job);
    jobsByPost.set(job.postId, arr);
  }

  const logsByPost = new Map<string, PublishLog[]>();
  for (const log of logs) {
    const arr = logsByPost.get(log.postId) ?? [];
    arr.push(log);
    logsByPost.set(log.postId, arr);
  }

  const results: CalendarPostJob[] = [];

  for (const post of posts) {
    const postJobs = jobsByPost.get(post.id) ?? [];
    const postLogs = (logsByPost.get(post.id) ?? []).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );

    // Show scheduled/published/in-review/failed posts (and drafts that already have jobs)
    if (post.status === 'DRAFT' && postJobs.length === 0) continue;

    const channelResults: ChannelJobResult[] =
      postJobs.length > 0
        ? postJobs.map((j) => ({
            jobId: j.id,
            channel: j.channel,
            status:
              j.status === 'SUCCEEDED'
                ? 'PUBLISHED'
                : j.status === 'FAILED'
                  ? 'FAILED'
                  : j.status === 'RUNNING' || j.status === 'RETRYING'
                    ? 'PUBLISHING'
                    : 'PENDING',
            mode: j.authMode === 'live' ? 'LIVE' : 'SANDBOX',
            externalPostId: j.externalPostId ?? undefined,
            externalUrl: j.externalPostUrl ?? undefined,
            errorCode: j.errorCode ?? undefined,
            errorMessage: j.errorMessage ?? undefined,
            updatedAt: formatTimeUtc7(j.completedAt ?? j.updatedAt),
          }))
        : (Object.keys(post.variants) as UiChannelId[])
            .filter((ch) => post.variants[ch]?.enabled)
            .map((ch) => ({
              channel: ch,
              status: 'PENDING',
              mode: workspace.environmentMode,
              updatedAt: post.status === 'IN_REVIEW' ? 'Chờ duyệt' : 'Đang chờ',
            }));

    const { dateTime, dayLabel } = formatUtc7DateTime(
      post.scheduledAt ?? postJobs[0]?.scheduledAt ?? post.updatedAt
    );

    const mappedLogs: PublishLogStep[] = postLogs.map((l) => {
      const rawDuration = l.metadata?.durationMs;
      return {
        id: l.id,
        step: mapLogStep(l.step, l.level),
        channel: l.channel,
        status: l.level === 'error' ? 'error' : l.level === 'warn' ? 'warning' : 'success',
        timestamp: formatTimeUtc7(l.createdAt),
        durationMs: typeof rawDuration === 'number' ? rawDuration : undefined,
        message: l.message,
        detail: formatVietnameseLogMetadata(l.metadata),
      };
    });

    const hasLive = channelResults.some((r) => r.mode === 'LIVE');
    const idemp = postJobs[0]?.idempotencyKey ?? `bai-${post.id.slice(0, 12)}`;

    results.push({
      id: post.id,
      workspaceId: post.workspaceId,
      idempotencyKey: idemp,
      title: post.title,
      masterExcerpt: post.sourceContent.slice(0, 110),
      scheduledAtUtc7: dateTime,
      dayLabel,
      status: post.status,
      mode: hasLive ? 'LIVE' : workspace.environmentMode,
      policyMode: post.policyMode,
      tone: post.tone,
      channelResults,
      logs: mappedLogs,
      createdBy: workspace.members[0]?.name ?? 'Người vận hành',
    });
  }

  return results;
}

export const WorkspaceRuntimeShell: React.FC<WorkspaceRuntimeShellProps> = ({ section }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [apiWorkspaces, setApiWorkspaces] = useState<ApiWorkspace[]>([]);
  const [activeWorkspaceApi, setActiveWorkspaceApi] = useState<ApiWorkspace | null>(null);
  const [activeRole, setActiveRole] = useState<WorkspaceRole>('OWNER');
  const [quota, setQuota] = useState<UsageQuota | null>(null);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [members, setMembers] = useState<ApiWorkspaceMember[]>([]);
  const [sceneEvent, setSceneEvent] = useState<SceneActivityEvent | null>(null);

  const emitSceneEvent = useCallback((type: SceneEventType, label: string, channel?: UiChannelId) => {
    setSceneEvent({
      id: Date.now(),
      type,
      label,
      channel,
      timestamp: Date.now(),
    });
  }, []);
  const [posts, setPosts] = useState<MasterPost[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [pendingProductDraft, setPendingProductDraft] =
    useState<ProductToStudioDraft | null>(null);
  const [jobs, setJobs] = useState<PublishJob[]>([]);
  const [logs, setLogs] = useState<PublishLog[]>([]);
  const [drawerJobId, setDrawerJobId] = useState<string | null>(null);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [selectedPostId, setSelectedPostId] = useState<string | null | undefined>(undefined);
  const [studioCommand, setStudioCommand] = useState<StudioExternalCommand | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'info') => {
      const id = Date.now();
      setToast({ id, message, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4500);
    },
    []
  );

  const loadWorkspaceBundle = useCallback(
    async (wsIdOverride?: string) => {
      const headers: Record<string, string> = {};
      if (wsIdOverride) headers['x-workspace-id'] = wsIdOverride;

      const meRes = await fetch('/api/v1/auth/me', {
        headers,
        credentials: 'include',
        cache: 'no-store',
      });
      if (meRes.status === 401) {
        router.replace('/dang-nhap');
        return;
      }
      const meJson = await meRes.json();
      if (!meRes.ok || !meJson?.ok) {
        throw new Error(meJson?.error?.message || 'Không thể tải thông tin phiên làm việc.');
      }

      const apiUser = meJson.data.user as ApiUser;
      const ws = meJson.data.activeWorkspace as ApiWorkspace;
      const membership = meJson.data.membership as ApiWorkspaceMember;
      const nextQuota = meJson.data.quota as UsageQuota;
      const wsList = (meJson.data.workspaces as ApiWorkspace[]) ?? [ws];

      const wsHeaders = { 'x-workspace-id': ws.id };
      const [accRes, memRes, postsRes, jobsRes, logsRes, prodRes, campRes] = await Promise.all([
        fetch('/api/v1/accounts', { headers: wsHeaders, credentials: 'include', cache: 'no-store' }),
        fetch(`/api/v1/workspaces/${ws.id}/members`, {
          headers: wsHeaders,
          credentials: 'include',
          cache: 'no-store',
        }),
        fetch('/api/v1/posts', { headers: wsHeaders, credentials: 'include', cache: 'no-store' }),
        fetch('/api/v1/jobs', { headers: wsHeaders, credentials: 'include', cache: 'no-store' }),
        fetch('/api/v1/logs', { headers: wsHeaders, credentials: 'include', cache: 'no-store' }),
        fetch('/api/v1/products', { headers: wsHeaders, credentials: 'include', cache: 'no-store' }),
        fetch('/api/v1/campaigns', { headers: wsHeaders, credentials: 'include', cache: 'no-store' }),
      ]);

      const [accJson, memJson, postsJson, jobsJson, logsJson, prodJson, campJson] =
        await Promise.all([
          accRes.json(),
          memRes.json(),
          postsRes.json(),
          jobsRes.json(),
          logsRes.json(),
          prodRes.json(),
          campRes.json(),
        ]);

      setUser({
        id: apiUser.id,
        name: apiUser.fullName,
        email: apiUser.email,
        avatarInitials: getInitials(apiUser.fullName),
        isDemo: Boolean(apiUser.isDemo),
      });
      setApiWorkspaces(wsList);
      setActiveWorkspaceApi(ws);
      setActiveRole(membership.role);
      setQuota(nextQuota);
      setAccounts((accJson?.data?.accounts as ConnectedAccount[]) ?? []);
      setMembers((memJson?.data?.members as ApiWorkspaceMember[]) ?? []);
      setPosts((postsJson?.data?.posts as MasterPost[]) ?? []);
      setJobs((jobsJson?.data?.jobs as PublishJob[]) ?? []);
      setLogs((logsJson?.data?.logs as PublishLog[]) ?? []);
      setProducts((prodJson?.data?.products as ProductRecord[]) ?? []);
      setCampaigns((campJson?.data?.campaigns as CampaignRecord[]) ?? []);
    },
    [router]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await loadWorkspaceBundle();
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Lỗi tải dữ liệu cửa hàng.',
            'error'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspaceBundle, showToast]);

  const activeWorkspace = useMemo<UiWorkspace | null>(() => {
    if (!activeWorkspaceApi) return null;
    return mapUiWorkspace(activeWorkspaceApi, activeRole, quota, accounts, members);
  }, [activeWorkspaceApi, activeRole, quota, accounts, members]);

  const uiWorkspaces = useMemo<UiWorkspace[]>(() => {
    if (!activeWorkspaceApi) return [];
    return apiWorkspaces.map((w) =>
      w.id === activeWorkspaceApi.id && activeWorkspace
        ? activeWorkspace
        : mapUiWorkspace(w, w.role ?? 'VIEWER', null, [], [])
    );
  }, [apiWorkspaces, activeWorkspaceApi, activeWorkspace]);

  const calendarJobs = useMemo<CalendarPostJob[]>(() => {
    if (!activeWorkspace) return [];
    return buildCalendarPostJobs(activeWorkspace, posts, jobs, logs);
  }, [activeWorkspace, posts, jobs, logs]);

  const activeStudioPost = useMemo<MasterPost | null>(() => {
    if (selectedPostId === null) return null;
    if (typeof selectedPostId === 'string') {
      return posts.find((p) => p.id === selectedPostId) ?? posts[0] ?? null;
    }
    return posts[0] ?? null;
  }, [posts, selectedPostId]);

  useEffect(() => {
    if (section !== 'studio') return;
    try {
      const rawDraft = window.sessionStorage.getItem('dang_bai_pending_product_draft_v1');
      if (rawDraft) {
        window.sessionStorage.removeItem('dang_bai_pending_product_draft_v1');
        setPendingProductDraft(JSON.parse(rawDraft) as ProductToStudioDraft);
      }
      const raw = window.sessionStorage.getItem('dang_bai_pending_studio_intent_v3');
      if (!raw) return;
      window.sessionStorage.removeItem('dang_bai_pending_studio_intent_v3');
      const parsed = JSON.parse(raw) as {
        selectedPostId?: string | null;
        command?: StudioExternalCommand | null;
      };
      if ('selectedPostId' in parsed) {
        setSelectedPostId(parsed.selectedPostId);
      }
      if (parsed.command) {
        setStudioCommand({ ...parsed.command, id: Date.now() });
      }
    } catch {
      // Bỏ qua nếu sessionStorage lỗi
    }
  }, [section]);

  const drawerJob = useMemo(
    () => calendarJobs.find((j) => j.id === drawerJobId) ?? null,
    [calendarJobs, drawerJobId]
  );

  // Persist Studio draft (create or patch) cleanly before AI / Schedule / Publish / QuickPack
  const ensurePostPersisted = useCallback(
    async (payload: StudioDraftPayload): Promise<MasterPost> => {
      if (!activeWorkspaceApi) throw new Error('Chưa có không gian làm việc.');
      const wsId = activeWorkspaceApi.id;
      const enabledChannels = ALL_CHANNELS.filter((ch) => payload.variants[ch].enabled);
      const channels = enabledChannels.length ? enabledChannels : (['facebook', 'tiktok'] as UiChannelId[]);

      const mediaList = payload.mediaItems?.length
        ? payload.mediaItems
        : payload.media
          ? [payload.media]
          : [];
      const safeMediaUrls = mediaList
        .map((m) => m.url)
        .filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u)));
      const mediaAssetIds = mediaList.map((m) => m.id).filter(Boolean);

      const isExistingServerPost = Boolean(
        payload.postId &&
          payload.postId !== '#' &&
          !payload.postId.startsWith('mock') &&
          posts.some((p) => p.id === payload.postId)
      );

      if (!isExistingServerPost) {
        const createRes = await fetch('/api/v1/posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-workspace-id': wsId },
          credentials: 'include',
          body: JSON.stringify({
            title: payload.title.trim() || 'Bài đăng đa kênh mới',
            sourceContent: `${payload.sourceContent.trim()}\n\n${payload.cta.trim()}`.trim(),
            productId: payload.productId ?? null,
            campaignId: payload.campaignId ?? null,
            contentFramework: payload.contentFramework ?? 'social_promo',
            tone: payload.tone,
            policyMode: payload.policyMode,
            mediaAssetIds,
            mediaUrls: safeMediaUrls,
            channels,
            timezone: 'Asia/Ho_Chi_Minh',
          }),
        });
        const createJson = await createRes.json();
        if (!createRes.ok || !createJson?.ok) {
          throw new Error(createJson?.error?.message || 'Không thể lưu bài viết.');
        }
        const createdPost = createJson.data.post as MasterPost;
        setPosts((prev) => [createdPost, ...prev.filter((p) => p.id !== createdPost.id)]);
        setSelectedPostId(createdPost.id);
        return createdPost;
      }

      const variantPatches: Record<string, unknown> = {};
      for (const ch of ALL_CHANNELS) {
        const v = payload.variants[ch];
        variantPatches[ch] = {
          enabled: v.enabled,
          title: v.title,
          caption: v.content,
          hashtags: v.hashtags,
          firstComment: v.firstComment,
          mediaCropMode:
            payload.media?.cropMode === 'manual'
              ? 'manual_crop'
              : payload.media?.cropMode ?? 'smart_focus',
        };
      }

      const patchRes = await fetch(`/api/v1/posts/${payload.postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-workspace-id': wsId },
        credentials: 'include',
        body: JSON.stringify({
          title: payload.title.trim() || 'Bài đăng đa kênh mới',
          sourceContent: payload.sourceContent.trim(),
          tone: payload.tone,
          policyMode: payload.policyMode,
          mediaAssetIds,
          mediaUrls: safeMediaUrls,
          variants: variantPatches,
        }),
      });
      const patchJson = await patchRes.json();
      if (!patchRes.ok || !patchJson?.ok) {
        throw new Error(patchJson?.error?.message || 'Không thể cập nhật bài viết.');
      }
      const updatedPost = patchJson.data.post as MasterPost;
      setPosts((prev) => [updatedPost, ...prev.filter((p) => p.id !== updatedPost.id)]);
      return updatedPost;
    },
    [activeWorkspaceApi, posts]
  );

  const handleSelectWorkspace = async (workspaceId: string) => {
    try {
      const res = await fetch('/api/v1/workspaces/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ workspaceId }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể chuyển cửa hàng.', 'error');
        return;
      }
      await loadWorkspaceBundle(workspaceId);
      emitSceneEvent('switch_workspace', `Chuyển cửa hàng ${json.data.activeWorkspace.name}`);
      showToast(`Đã chuyển sang cửa hàng "${json.data.activeWorkspace.name}".`, 'info');
    } catch {
      showToast('Lỗi khi chuyển không gian làm việc.', 'error');
    }
  };

  const handleCreateWorkspace = async (name: string) => {
    try {
      const res = await fetch('/api/v1/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, brandName: name }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể tạo cửa hàng mới.', 'error');
        return;
      }
      await loadWorkspaceBundle(json.data.workspace.id);
      showToast(`Đã tạo cửa hàng mới: ${name} (tách biệt dữ liệu hoàn toàn).`, 'success');
    } catch {
      showToast('Lỗi kết nối khi tạo cửa hàng mới.', 'error');
    }
  };

  const handleToggleEnvironmentMode = async (mode: EnvironmentMode) => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch(`/api/v1/workspaces/${activeWorkspaceApi.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({ environmentMode: mode }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể đổi chế độ vận hành.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      showToast(
        mode === 'LIVE'
          ? 'Đã chuyển sang chế độ Chạy Thực tế.'
          : 'Đã chuyển về chế độ Thử nghiệm an toàn.',
        'info'
      );
    } catch {
      showToast('Lỗi kết nối khi đổi chế độ.', 'error');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    router.push('/dang-nhap');
    router.refresh();
  };

  const handleConnectChannel = async (channel: UiChannelId, mode: 'SANDBOX' | 'LIVE') => {
    if (!activeWorkspaceApi) return;
    const meta = CHANNEL_META[channel];
    try {
      if (mode === 'LIVE') {
        const res = await fetch(`/api/v1/accounts/oauth/${channel}/start?mode=live`, {
          method: 'GET',
          headers: { 'x-workspace-id': activeWorkspaceApi.id },
          credentials: 'include',
        });
        const json = await res.json();
        if (!res.ok || !json?.ok || !json?.data?.authorizationUrl) {
          showToast(
            json?.error?.message || `Kênh ${meta.shortLabel} chưa cấu hình OAuth Thực tế.`,
            'error'
          );
          return;
        }
        window.location.href = String(json.data.authorizationUrl);
        return;
      }

      const res = await fetch('/api/v1/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          channel,
          authMode: 'sandbox',
          accountName: `${activeWorkspaceApi.brandName} · ${meta.shortLabel} (Thử nghiệm)`,
          accountHandle: `@${activeWorkspaceApi.slug.slice(0, 16)}_${channel}`,
          replaceExistingChannel: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || `Không thể kết nối kênh ${meta.shortLabel}.`, 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('connect_channel', `Bật kênh ${meta.shortLabel}`, channel);
      showToast(`Đã kết nối ${meta.label} (Chế độ Thử nghiệm).`, 'success');
    } catch {
      showToast(`Lỗi kết nối kênh ${meta.shortLabel}.`, 'error');
    }
  };

  const handleDisconnectChannel = async (channel: UiChannelId) => {
    if (!activeWorkspaceApi) return;
    const found = accounts.find((a) => a.channel === channel);
    if (!found) return;
    try {
      const res = await fetch(`/api/v1/accounts?accountId=${encodeURIComponent(found.id)}`, {
        method: 'DELETE',
        headers: { 'x-workspace-id': activeWorkspaceApi.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể ngắt kết nối kênh.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('disconnect_channel', `Ngắt kênh ${CHANNEL_META[channel].shortLabel}`, channel);
      showToast(`Đã ngắt kết nối kênh ${CHANNEL_META[channel].shortLabel}.`, 'info');
    } catch {
      showToast('Lỗi khi ngắt kết nối kênh.', 'error');
    }
  };

  const handleOneClickSandboxAll = async () => {
    if (!activeWorkspace) return;
    const planSpec = PLAN_SPECS[activeWorkspace.plan];
    const maxCh = planSpec.maxChannels ?? ALL_CHANNELS.length;
    const disconnected = activeWorkspace.channels.filter((c) => c.status === 'DISCONNECTED');
    const currentConnected = activeWorkspace.channels.length - disconnected.length;
    const slotsAvailable = Math.max(0, maxCh - currentConnected);

    if (slotsAvailable === 0) {
      showToast(
        `Gói ${PLAN_LABELS[activeWorkspace.plan]} đã đủ ${maxCh} kênh kết nối.`,
        'info'
      );
      return;
    }

    let created = 0;
    for (const chConn of disconnected.slice(0, slotsAvailable)) {
      const meta = CHANNEL_META[chConn.channel];
      const res = await fetch('/api/v1/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          channel: chConn.channel,
          authMode: 'sandbox',
          accountName: `${activeWorkspace.name} · ${meta.shortLabel} (Thử nghiệm)`,
          accountHandle: `@${activeWorkspace.slug.slice(0, 15)}_${chConn.channel}`,
        }),
      });
      if (res.ok) created += 1;
    }

    await loadWorkspaceBundle(activeWorkspace.id);
    emitSceneEvent('connect_channel', `Bật ${created} kênh Thử nghiệm`);
    showToast(
      `Đã tạo ${created} kết nối Thử nghiệm cho ${activeWorkspace.name}.`,
      'success'
    );
  };

  const handleChangePlan = async (
    planTier: PlanTier,
    options?: PlanChangeOptions
  ): Promise<PlanChangeResult> => {
    if (!activeWorkspaceApi) {
      return { ok: false, message: 'Chưa chọn cửa hàng.' };
    }
    try {
      const res = await fetch('/api/v1/billing/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          planTier,
          action: options?.action,
          billingCycle: options?.billingCycle,
          orderCode: options?.orderCode,
          activationCode: options?.activationCode,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        const errMsg = json?.error?.message || 'Không thể nâng cấp gói cước.';
        showToast(errMsg, 'error');
        return { ok: false, message: errMsg };
      }
      if (json.data?.paymentRequired && json.data?.order) {
        return {
          ok: true,
          message: json.data.message,
          order: json.data.order,
        };
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('upgrade_plan', `Chuyển gói ${PLAN_LABELS[planTier]}`);
      showToast(
        `Đã chuyển cửa hàng "${activeWorkspaceApi.name}" sang gói ${PLAN_LABELS[planTier]}.`,
        'success'
      );
      return { ok: true };
    } catch {
      const errMsg = 'Lỗi khi cập nhật gói cước.';
      showToast(errMsg, 'error');
      return { ok: false, message: errMsg };
    }
  };

  const handleInviteMember = async (email: string, role: WorkspaceRole) => {
    if (!activeWorkspaceApi || role === 'OWNER') return;
    try {
      const res = await fetch(`/api/v1/workspaces/${activeWorkspaceApi.id}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({ email, role }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể mời thành viên.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      showToast(`Đã thêm ${email} với vai trò ${ROLE_LABELS[role]}.`, 'success');
    } catch {
      showToast('Lỗi khi mời thành viên.', 'error');
    }
  };

  const handleChangeMemberRole = async (memberId: string, role: WorkspaceRole) => {
    if (!activeWorkspaceApi || role === 'OWNER') return;
    try {
      const res = await fetch(`/api/v1/workspaces/${activeWorkspaceApi.id}/members`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({ memberId, role }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể đổi vai trò.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      showToast(`Đã cập nhật vai trò thành ${ROLE_LABELS[role]}.`, 'success');
    } catch {
      showToast('Lỗi khi đổi vai trò thành viên.', 'error');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${activeWorkspaceApi.id}/members?memberId=${encodeURIComponent(memberId)}`,
        {
          method: 'DELETE',
          headers: { 'x-workspace-id': activeWorkspaceApi.id },
          credentials: 'include',
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể gỡ thành viên.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      showToast('Đã gỡ thành viên khỏi cửa hàng.', 'info');
    } catch {
      showToast('Lỗi khi gỡ thành viên.', 'error');
    }
  };

  const handleRetryFailedOnly = async (postId: string) => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch(`/api/v1/posts/${postId}/retry-failed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({ runImmediately: true }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể thử lại các kênh lỗi.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('retry_failed', 'Thử lại kênh bị lỗi');
      showToast(
        'Đã thử lại chỉ các kênh bị lỗi (chống đăng trùng).',
        'success'
      );
    } catch {
      showToast('Lỗi kết nối khi thử lại kênh.', 'error');
    }
  };

  const handleApproveJob = async (postId: string) => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch(`/api/v1/posts/${postId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({ status: 'APPROVED' }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể duyệt bài đăng.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('approve_post', 'Phê duyệt bài đăng');
      showToast('Đã phê duyệt bài đăng để sẵn sàng lên lịch.', 'success');
    } catch {
      showToast('Lỗi kết nối khi duyệt bài.', 'error');
    }
  };

  const handleRunDueQueue = async () => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch('/api/v1/jobs/run-due', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể chạy hàng đợi đến hạn.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      const data = json.data as {
        processed: number;
        succeeded: number;
        failed: number;
        retried: number;
      };
      emitSceneEvent('run_due_queue', 'Chạy hàng đợi đến hạn');
      if (data.processed === 0) {
        showToast('Hiện chưa có bài hẹn lịch nào tới hạn chạy.', 'info');
      } else {
        showToast(
          `Đã xử lý ${data.processed} tác vụ đến hạn (${data.succeeded} thành công, ${data.failed} lỗi, ${data.retried} hẹn thử lại).`,
          data.failed > 0 ? 'info' : 'success'
        );
      }
    } catch {
      showToast('Lỗi kết nối khi chạy hàng đợi đến hạn.', 'error');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch(`/api/v1/posts/${postId}`, {
        method: 'DELETE',
        headers: { 'x-workspace-id': activeWorkspaceApi.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể xóa bài viết.', 'error');
        return;
      }
      if (selectedPostId === postId) {
        setSelectedPostId(undefined);
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      showToast('Đã xóa bài viết khỏi cửa hàng.', 'info');
    } catch {
      showToast('Lỗi kết nối khi xóa bài viết.', 'error');
    }
  };

  const handleRetrySingleJob = async (jobId: string) => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch(`/api/v1/jobs/${jobId}/retry`, {
        method: 'POST',
        headers: { 'x-workspace-id': activeWorkspaceApi.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể thử lại kênh này.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('retry_failed', 'Thử lại kênh lỗi đơn lẻ');
      showToast('Đã đưa tác vụ kênh lỗi vào hàng đợi chạy lại.', 'success');
    } catch {
      showToast('Lỗi kết nối khi thử lại kênh.', 'error');
    }
  };

  const handleCancelSingleJob = async (jobId: string) => {
    if (!activeWorkspaceApi) return;
    try {
      const res = await fetch(`/api/v1/jobs/${jobId}/cancel`, {
        method: 'POST',
        headers: { 'x-workspace-id': activeWorkspaceApi.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể hủy tác vụ đang chờ.', 'error');
        return;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      showToast('Đã hủy tác vụ chờ đăng trên kênh đã chọn.', 'info');
    } catch {
      showToast('Lỗi kết nối khi hủy tác vụ.', 'error');
    }
  };

  const handleRefreshSync = async () => {
    if (!activeWorkspaceApi) return;
    try {
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      showToast('Đã đồng bộ lại trạng thái 6 kênh của cửa hàng.', 'success');
    } catch {
      showToast('Không thể làm mới trạng thái đồng bộ.', 'error');
    }
  };

  const navigateToStudioIntent = (intent: {
    selectedPostId?: string | null;
    command?: StudioExternalCommand | null;
  }) => {
    if (section === 'studio') {
      if ('selectedPostId' in intent) {
        setSelectedPostId(intent.selectedPostId);
      }
      if (intent.command) {
        setStudioCommand({ ...intent.command, id: Date.now() });
      }
      return;
    }
    try {
      window.sessionStorage.setItem(
        'dang_bai_pending_studio_intent_v3',
        JSON.stringify(intent)
      );
    } catch {
      // Bỏ qua nếu sessionStorage bị khóa
    }
    router.push(SECTION_TO_ROUTE.studio);
  };

  const handleWorldAction = (command: WorldActionCommand) => {
    switch (command.type) {
      case 'new_post':
        navigateToStudioIntent({ selectedPostId: null });
        showToast('Đang mở Xưởng Nội Dung với bản nháp trống mới.', 'info');
        return;
      case 'optimize_ai':
        navigateToStudioIntent({
          command: { id: Date.now(), type: 'optimize_ai' },
        });
        return;
      case 'focus_media':
        navigateToStudioIntent({
          command: { id: Date.now(), type: 'focus_media' },
        });
        return;
      case 'open_quick_pack':
        navigateToStudioIntent({
          command: { id: Date.now(), type: 'open_quick_pack' },
        });
        return;
      case 'select_channel_preview':
        navigateToStudioIntent({
          command: {
            id: Date.now(),
            type: 'select_channel_preview',
            channel: command.channel,
          },
        });
        return;
      case 'approve_next_post': {
        const pending = posts.find((p) => p.status === 'IN_REVIEW');
        if (!pending) {
          showToast('Hiện không có bài viết nào đang chờ duyệt.', 'info');
          return;
        }
        void handleApproveJob(pending.id);
        return;
      }
      case 'run_due_queue':
        void handleRunDueQueue();
        return;
      case 'retry_failed_top': {
        const failedPost = posts.find(
          (p) => p.status === 'PARTIAL_FAILED' || p.status === 'FAILED'
        );
        if (!failedPost) {
          showToast('Không có bài nào gặp lỗi cần thử lại.', 'info');
          return;
        }
        void handleRetryFailedOnly(failedPost.id);
        return;
      }
      case 'one_click_sandbox':
        void handleOneClickSandboxAll();
        return;
      case 'connect_channel_sandbox':
        if (command.channel) {
          void handleConnectChannel(command.channel, 'SANDBOX');
        }
        return;
      case 'connect_channel_live':
        if (command.channel) {
          void handleConnectChannel(command.channel, 'LIVE');
        }
        return;
      case 'disconnect_channel':
        if (command.channel) {
          void handleDisconnectChannel(command.channel);
        }
        return;
      case 'toggle_env_mode':
        if (activeWorkspace) {
          void handleToggleEnvironmentMode(
            activeWorkspace.environmentMode === 'SANDBOX' ? 'LIVE' : 'SANDBOX'
          );
        }
        return;
      case 'open_section':
        if (command.section) {
          router.push(SECTION_TO_ROUTE[command.section]);
        }
        return;
    }
  };

  const handleOptimizeWithAi = async (
    payload: StudioDraftPayload
  ): Promise<{ post: MasterPost } | null> => {
    if (!activeWorkspaceApi) return null;
    try {
      const saved = await ensurePostPersisted(payload);
      const enabledChannels = ALL_CHANNELS.filter((ch) => payload.variants[ch].enabled);
      const res = await fetch(`/api/v1/posts/${saved.id}/optimize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          channels: enabledChannels.length ? enabledChannels : ALL_CHANNELS,
          tone: payload.tone,
          policyMode: payload.policyMode,
          contentFramework: payload.contentFramework ?? 'social_promo',
          productId: payload.productId ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể tối ưu nội dung AI.', 'error');
        return null;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('optimize_ai', 'Tối ưu AI 3 lớp cho 6 kênh');
      return { post: json.data.post as MasterPost };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tối ưu AI 3 lớp.', 'error');
      return null;
    }
  };

  const handleUploadMedia = async (
    file: File,
    cropMode: NonNullable<StudioDraftPayload['media']>['cropMode']
  ): Promise<{ assetId: string; publicUrl: string } | null> => {
    if (!activeWorkspaceApi) return null;
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('cropMode', cropMode === 'manual' ? 'manual_crop' : cropMode);

      const res = await fetch('/api/v1/media/upload', {
        method: 'POST',
        headers: {
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể tải tệp phương tiện lên Vercel Blob.', 'error');
        return null;
      }
      emitSceneEvent('media_upload', `Tải tệp ${file.name}`);
      return {
        assetId: json.data.assetId as string,
        publicUrl: json.data.publicUrl as string,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Lỗi kết nối khi tải tệp phương tiện.';
      showToast(msg, 'error');
      return null;
    }
  };

  const handleAttachMediaToPost = async (
    payload: StudioDraftPayload,
    uploadedMedia: NonNullable<StudioDraftPayload['media']>,
    allMediaItems?: NonNullable<StudioDraftPayload['media']>[]
  ): Promise<string | null> => {
    if (!activeWorkspaceApi) return null;
    const wsId = activeWorkspaceApi.id;
    const list = allMediaItems?.length ? allMediaItems : [uploadedMedia];
    const safeUrls = list
      .map((m) => m.url)
      .filter((u) => /^https?:\/\//i.test(u));
    const assetIds = list.map((m) => m.id).filter(Boolean);
    if (safeUrls.length === 0) return payload.postId;

    try {
      const isExistingServerPost = Boolean(
        payload.postId &&
          payload.postId !== '#' &&
          !payload.postId.startsWith('mock') &&
          posts.some((p) => p.id === payload.postId)
      );

      if (!isExistingServerPost) {
        const created = await ensurePostPersisted({
          ...payload,
          title: payload.title.trim() || uploadedMedia.name || 'Bài đăng đa kênh mới',
          sourceContent:
            payload.sourceContent.trim() || 'Nội dung đang soạn thảo kèm tệp phương tiện.',
          media: uploadedMedia,
          mediaItems: list,
        });
        return created.id;
      }

      const patchRes = await fetch(`/api/v1/posts/${payload.postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-workspace-id': wsId },
        credentials: 'include',
        body: JSON.stringify({
          mediaAssetIds: assetIds,
          mediaUrls: safeUrls,
        }),
      });
      const patchJson = await patchRes.json();
      if (patchRes.ok && patchJson?.ok && patchJson.data?.post) {
        const updatedPost = patchJson.data.post as MasterPost;
        setPosts((prev) => [updatedPost, ...prev.filter((p) => p.id !== updatedPost.id)]);
        return updatedPost.id;
      }
      return payload.postId;
    } catch {
      return payload.postId;
    }
  };

  const handleSchedulePost = async (
    payload: StudioDraftPayload,
    dateStr: string,
    timeStr: string
  ): Promise<boolean> => {
    if (!activeWorkspaceApi) return false;
    try {
      const saved = await ensurePostPersisted(payload);
      const enabledChannels = ALL_CHANNELS.filter((ch) => payload.variants[ch].enabled);
      const scheduledAt = new Date(`${dateStr}T${timeStr}:00+07:00`).toISOString();
      const res = await fetch(`/api/v1/posts/${saved.id}/schedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          channels: enabledChannels.length ? enabledChannels : ['facebook', 'tiktok'],
          scheduledAt,
          publishNow: false,
          alignToGoldenHour: false,
          idempotencyKey: `lich-${saved.id.slice(0, 8)}-${dateStr}-${timeStr.replace(':', '')}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể lên lịch bài đăng.', 'error');
        return false;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('schedule_post', `Hẹn lịch ${timeStr} (${dateStr})`);
      const postStatus = json.data.post?.status;
      showToast(
        postStatus === 'IN_REVIEW'
          ? `Đã gửi bài vào hàng chờ duyệt (${timeStr} giờ Việt Nam).`
          : `Đã lên lịch khung giờ vàng ${timeStr} giờ Việt Nam (${dateStr}).`,
        'success'
      );
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lên lịch đăng bài.', 'error');
      return false;
    }
  };

  const handlePublishNow = async (payload: StudioDraftPayload): Promise<boolean> => {
    if (!activeWorkspaceApi) return false;
    try {
      const saved = await ensurePostPersisted(payload);
      const enabledChannels = ALL_CHANNELS.filter((ch) => payload.variants[ch].enabled);
      const res = await fetch(`/api/v1/posts/${saved.id}/publish-now`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': activeWorkspaceApi.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          channels: enabledChannels.length ? enabledChannels : ['facebook', 'tiktok'],
          publishNow: true,
          idempotencyKey: `dang-ngay-${saved.id.slice(0, 8)}-${Date.now()}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể xuất bản bài đăng.', 'error');
        return false;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      emitSceneEvent('publish_now', 'Xuất bản đa kênh tức thì');
      const postRes = json.data.post as MasterPost | undefined;
      if (postRes?.status === 'PARTIAL_FAILED') {
        setDrawerJobId(postRes.id);
        showToast(
          'Có kênh gặp lỗi — mở Nhật Ký để bấm "Thử lại chỉ các kênh lỗi".',
          'info'
        );
      } else {
        showToast(
          `Đã xuất bản (${activeWorkspace?.environmentMode === 'SANDBOX' ? 'Chế độ Thử nghiệm' : 'Thực tế'}) thành công vào Nhật Ký Đăng.`,
          'success'
        );
      }
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xuất bản bài đăng.', 'error');
      return false;
    }
  };

  const handleFetchQuickPack = async (
    payload: StudioDraftPayload
  ): Promise<QuickPostPackOutput | null> => {
    if (!activeWorkspaceApi) return null;
    try {
      const saved = await ensurePostPersisted(payload);
      const res = await fetch(`/api/v1/posts/${saved.id}/quick-pack`, {
        headers: { 'x-workspace-id': activeWorkspaceApi.id },
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showToast(json?.error?.message || 'Không thể tạo Gói Đăng Nhanh.', 'error');
        return null;
      }
      await loadWorkspaceBundle(activeWorkspaceApi.id);
      return json.data.pack as QuickPostPackOutput;
    } catch {
      showToast('Lỗi khi xuất Gói Đăng Nhanh.', 'error');
      return null;
    }
  };

  const handleSaveBrandKit = async (patch: {
    brandName: string;
    niche: string;
    websiteOrShopUrl: string;
    watermarkText: string;
    defaultHashtags: string[];
    forbiddenTerms: string[];
  }) => {
    if (!activeWorkspaceApi) return;
    const res = await fetch(`/api/v1/workspaces/${activeWorkspaceApi.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-id': activeWorkspaceApi.id,
      },
      credentials: 'include',
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      showToast(json?.error?.message || 'Không thể lưu Hồ sơ Thương hiệu.', 'error');
      return;
    }
    await loadWorkspaceBundle(activeWorkspaceApi.id);
    showToast('Đã lưu Hồ sơ Thương hiệu & Từ cấm riêng.', 'success');
  };

  if (loading || !user || !activeWorkspace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-lg">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span className="text-sm font-semibold">Đang tải không gian làm việc...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell
        user={user}
        workspaces={uiWorkspaces}
        activeWorkspace={activeWorkspace}
        activeSection={section}
        calendarJobs={calendarJobs}
        sceneEvent={sceneEvent}
        selectedCharId={selectedCharId}
        onSelectCharId={setSelectedCharId}
        onSelectSection={(sec) => router.push(SECTION_TO_ROUTE[sec])}
        onSelectWorkspace={(wsId) => {
          setSelectedPostId(undefined);
          setSelectedCharId(null);
          void handleSelectWorkspace(wsId);
        }}
        onCreateWorkspace={(name) => void handleCreateWorkspace(name)}
        onToggleEnvironmentMode={(mode) => void handleToggleEnvironmentMode(mode)}
        onLogout={() => void handleLogout()}
      >
        {section === 'studio' && (
          <ContentStudioView
            workspace={activeWorkspace}
            posts={posts}
            products={products}
            campaigns={campaigns}
            pendingProductDraft={pendingProductDraft}
            onClearPendingProductDraft={() => setPendingProductDraft(null)}
            activePost={activeStudioPost}
            selectedPostId={selectedPostId}
            externalCommand={studioCommand}
            onSelectPost={(postId) => setSelectedPostId(postId)}
            onDeletePost={(postId) => void handleDeletePost(postId)}
            onOptimizeWithAi={handleOptimizeWithAi}
            onUploadMedia={handleUploadMedia}
            onAttachMediaToPost={handleAttachMediaToPost}
            onSchedulePost={handleSchedulePost}
            onPublishNow={handlePublishNow}
            onFetchQuickPack={handleFetchQuickPack}
            onToast={showToast}
          />
        )}

        {section === 'products' && (
          <ProductsCampaignsView
            workspace={activeWorkspace}
            onUseProductInStudio={(draft) => {
              try {
                window.sessionStorage.setItem(
                  'dang_bai_pending_product_draft_v1',
                  JSON.stringify(draft)
                );
              } catch {
                // Bỏ qua
              }
              setPendingProductDraft(draft);
              router.push(SECTION_TO_ROUTE.studio);
            }}
            onToast={showToast}
          />
        )}

        {section === 'analytics' && (
          <AnalyticsView
            workspace={activeWorkspace}
            onToast={showToast}
          />
        )}

        {section === 'calendar' && (
          <CalendarView
            workspace={activeWorkspace}
            jobs={calendarJobs}
            onRetryFailedOnly={(jobId) => void handleRetryFailedOnly(jobId)}
            onApproveJob={(jobId) => void handleApproveJob(jobId)}
            onOpenLogs={(jobId) => setDrawerJobId(jobId)}
            onGoToStudio={() => router.push(SECTION_TO_ROUTE.studio)}
            onRunDueQueue={handleRunDueQueue}
            onEditPostInStudio={(postId) =>
              navigateToStudioIntent({ selectedPostId: postId })
            }
            onDeletePost={(postId) => void handleDeletePost(postId)}
          />
        )}

        {section === 'channels' && (
          <ChannelsView
            workspace={activeWorkspace}
            onOneClickSandboxAll={handleOneClickSandboxAll}
            onConnectChannel={handleConnectChannel}
            onDisconnectChannel={handleDisconnectChannel}
            onRefreshSync={handleRefreshSync}
            onSaveBrandKit={handleSaveBrandKit}
            onGoToBilling={() => router.push(SECTION_TO_ROUTE.billing)}
          />
        )}

        {section === 'logs' && (
          <LogsView
            workspace={activeWorkspace}
            jobs={calendarJobs}
            onOpenLogs={(jobId) => setDrawerJobId(jobId)}
            onRetryFailedOnly={(jobId) => void handleRetryFailedOnly(jobId)}
            onEditPostInStudio={(postId) =>
              navigateToStudioIntent({ selectedPostId: postId })
            }
          />
        )}

        {section === 'billing' && (
          <TeamBillingView
            workspace={activeWorkspace}
            onChangePlan={handleChangePlan}
            onInviteMember={(email, role) => void handleInviteMember(email, role)}
            onChangeMemberRole={(memberId, role) => void handleChangeMemberRole(memberId, role)}
            onRemoveMember={(memberId) => void handleRemoveMember(memberId)}
          />
        )}
      </AppShell>

      <LogsDrawer
        job={drawerJob}
        canRetry={activeWorkspace.role !== 'VIEWER'}
        onClose={() => setDrawerJobId(null)}
        onRetryFailedOnly={(jobId) => void handleRetryFailedOnly(jobId)}
        onRetrySingleJob={handleRetrySingleJob}
        onCancelSingleJob={handleCancelSingleJob}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 right-4 z-50 max-w-sm rounded-2xl border border-slate-200 bg-slate-900 text-white px-4 py-3 shadow-2xl flex items-start gap-2.5"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          )}
          <p className="text-xs leading-relaxed flex-1">{toast.message}</p>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
