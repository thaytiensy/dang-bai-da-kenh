'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FilePlus2,
  FileText,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChannelId,
  ChannelValidationResult,
  ChannelVariant,
  ContentFrameworkId,
  MediaAsset,
  PolicyMode,
  ToneId,
  Workspace,
} from '@/types/saas';
import type { AbHookOption, MasterPost } from '@/types/omni';
import type { CampaignRecord, ProductRecord } from '@/core/types/backend';
import type { QuickPostPackOutput } from '@/core/export/quick-post-pack';
import type { ProductToStudioDraft } from '@/components/ui/products/ProductsCampaignsView';
import {
  applyAllSafeReplacements,
  applySingleReplacement,
  scanPolicyViolations,
} from '@/utils/policyGuard';
import {
  TONE_LABELS,
  generateSixChannelVariants,
  validateChannelVariant,
} from '@/utils/channelRules';
import {
  buildQuickPostPack,
  downloadQuickPostPack,
} from '@/utils/quickPostPack';
import { StudioEditorPane } from './StudioEditorPane';
import { LivePreviewPane } from './LivePreviewPane';

const ALL_CHANNELS: ChannelId[] = [
  'facebook',
  'tiktok',
  'youtube',
  'instagram',
  'threads',
  'zalo',
];

export interface StudioDraftPayload {
  postId: string | null;
  title: string;
  sourceContent: string;
  cta: string;
  tone: ToneId;
  policyMode: PolicyMode;
  contentFramework?: ContentFrameworkId;
  productId?: string | null;
  campaignId?: string | null;
  media: MediaAsset | null;
  mediaItems?: MediaAsset[];
  variants: Record<ChannelId, ChannelVariant>;
}

export interface StudioExternalCommand {
  id: number;
  type: 'optimize_ai' | 'focus_media' | 'open_quick_pack' | 'select_channel_preview';
  channel?: ChannelId;
}

interface ContentStudioViewProps {
  workspace: Workspace;
  posts?: MasterPost[];
  products?: ProductRecord[];
  campaigns?: CampaignRecord[];
  pendingProductDraft?: ProductToStudioDraft | null;
  onClearPendingProductDraft?: () => void;
  activePost?: MasterPost | null;
  selectedPostId?: string | null;
  externalCommand?: StudioExternalCommand | null;
  onSelectPost?: (postId: string | null) => void;
  onDeletePost?: (postId: string) => Promise<void> | void;
  onOptimizeWithAi: (
    payload: StudioDraftPayload
  ) => Promise<{ post: MasterPost } | null>;
  onUploadMedia: (
    file: File,
    cropMode: MediaAsset['cropMode']
  ) => Promise<{ assetId: string; publicUrl: string } | null>;
  onAttachMediaToPost?: (
    payload: StudioDraftPayload,
    media: MediaAsset,
    allMediaItems?: MediaAsset[]
  ) => Promise<string | null>;
  onSchedulePost: (
    payload: StudioDraftPayload,
    dateStr: string,
    timeStr: string
  ) => Promise<boolean>;
  onPublishNow: (payload: StudioDraftPayload) => Promise<boolean>;
  onFetchQuickPack: (
    payload: StudioDraftPayload
  ) => Promise<QuickPostPackOutput | null>;
  onToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const POST_STATUS_LABELS: Record<MasterPost['status'], string> = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  SCHEDULED: 'Đã lên lịch',
  PUBLISHING: 'Đang đăng',
  PUBLISHED: 'Hoàn tất',
  PARTIAL_FAILED: 'Lỗi một phần',
  FAILED: 'Lỗi toàn bộ',
};

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function mapOmniVariantsToUi(
  post: MasterPost,
  workspace: Workspace,
  fallbackBase: Record<ChannelId, ChannelVariant>
): Record<ChannelId, ChannelVariant> {
  const next = { ...fallbackBase };
  for (const ch of ALL_CHANNELS) {
    const serverVar = post.variants[ch];
    if (serverVar) {
      next[ch] = {
        ...fallbackBase[ch],
        enabled: serverVar.enabled,
        title: serverVar.title ?? fallbackBase[ch].title,
        content: serverVar.caption,
        firstComment: serverVar.firstComment ?? fallbackBase[ch].firstComment,
        hashtags: serverVar.hashtags.length ? serverVar.hashtags : fallbackBase[ch].hashtags,
        threadsParts: serverVar.threadParts ?? fallbackBase[ch].threadsParts,
      };
    } else {
      next[ch] = {
        ...fallbackBase[ch],
        enabled: false,
      };
    }
  }
  return next;
}

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({
  workspace,
  posts = [],
  products = [],
  campaigns = [],
  pendingProductDraft = null,
  onClearPendingProductDraft,
  activePost,
  selectedPostId,
  externalCommand = null,
  onSelectPost,
  onDeletePost,
  onOptimizeWithAi,
  onUploadMedia,
  onAttachMediaToPost,
  onSchedulePost,
  onPublishNow,
  onFetchQuickPack,
  onToast,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const lastHandledCmdIdRef = useRef<number>(0);
  const defaultTitle =
    activePost?.title ||
    `${workspace.brandProfile.tiktokShopProductTitle} — Dịu nhẹ chuẩn hằng ngày`;
  const defaultBody =
    activePost?.sourceContent ||
    `Trải nghiệm thực tế dòng sản phẩm ${workspace.brandProfile.tiktokShopProductTitle} với kết cấu thấm nhanh, hỗ trợ cải thiện độ ẩm và cảm giác dễ chịu suốt ngày dài.\n\nPhù hợp cho người mới bắt đầu chu trình chăm sóc tối giản. Cam kết chính hãng từ ${workspace.brandProfile.shopName}.`;
  const defaultCta =
    'Nhấn vào giỏ hàng bên dưới để chọn phân loại và áp mã ưu đãi hôm nay.';

  const [editingPostId, setEditingPostId] = useState<string | null>(activePost?.id && activePost.id !== '#' && !activePost.id.startsWith('mock') ? activePost.id : null);
  const [masterTitle, setMasterTitle] = useState(defaultTitle);
  const [masterContent, setMasterContent] = useState(defaultBody);
  const [cta, setCta] = useState(defaultCta);
  const [policyMode, setPolicyMode] = useState<PolicyMode>(
    activePost?.policyMode ?? 'strict_ecommerce'
  );
  const [tone, setTone] = useState<ToneId>(activePost?.tone ?? 'soft_sell');
  const [contentFramework, setContentFramework] = useState<ContentFrameworkId>(
    activePost?.contentFramework ?? 'social_promo'
  );
  const [abHooks, setAbHooks] = useState<AbHookOption[]>(activePost?.abHooks ?? []);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    activePost?.productId ?? null
  );
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    activePost?.campaignId ?? null
  );
  const [mediaItems, setMediaItems] = useState<MediaAsset[]>([]);
  const [media, setMedia] = useState<MediaAsset | null>(null);
  const [activeChannel, setActiveChannel] = useState<ChannelId>('tiktok');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [quickPackModalOpen, setQuickPackModalOpen] = useState(false);
  const [quickPackLoading, setQuickPackLoading] = useState(false);
  const [serverQuickPack, setServerQuickPack] = useState<QuickPostPackOutput | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const [variants, setVariants] = useState<Record<ChannelId, ChannelVariant>>(() => {
    const base = generateSixChannelVariants({
      masterTitle: defaultTitle,
      masterContent: defaultBody,
      cta: defaultCta,
      tone: activePost?.tone ?? 'soft_sell',
      policyMode: activePost?.policyMode ?? 'strict_ecommerce',
      brand: workspace.brandProfile,
    });
    return activePost ? mapOmniVariantsToUi(activePost, workspace, base) : base;
  });

  useEffect(() => {
    const nextTitle =
      activePost?.title ||
      `${workspace.brandProfile.tiktokShopProductTitle} — Dịu nhẹ chuẩn hằng ngày`;
    const nextBody =
      activePost?.sourceContent ||
      `Trải nghiệm thực tế dòng sản phẩm ${workspace.brandProfile.tiktokShopProductTitle} với kết cấu gọn nhẹ, hỗ trợ cải thiện trải nghiệm hằng ngày.\n\nPhù hợp cho khách hàng của ${workspace.brandProfile.shopName}.`;
    const nextTone = activePost?.tone ?? 'soft_sell';
    const nextPolicy = activePost?.policyMode ?? 'strict_ecommerce';

    setEditingPostId(activePost?.id && activePost.id !== '#' && !activePost.id.startsWith('mock') ? activePost.id : null);
    setMasterTitle(nextTitle);
    setMasterContent(nextBody);
    setCta(defaultCta);
    setTone(nextTone);
    setPolicyMode(nextPolicy);
    setContentFramework(activePost?.contentFramework ?? 'social_promo');
    setAbHooks(activePost?.abHooks ?? []);
    setSelectedProductId(activePost?.productId ?? null);
    setSelectedCampaignId(activePost?.campaignId ?? null);

    const base = generateSixChannelVariants({
      masterTitle: nextTitle,
      masterContent: nextBody,
      cta: defaultCta,
      tone: nextTone,
      policyMode: nextPolicy,
      brand: workspace.brandProfile,
    });
    setVariants(activePost ? mapOmniVariantsToUi(activePost, workspace, base) : base);
    if (activePost?.mediaUrls?.length) {
      const hydratedItems: MediaAsset[] = activePost.mediaUrls.map((savedUrl, idx) => {
        const savedId = activePost.mediaAssetIds?.[idx] || `tep-${activePost.id.slice(0, 8)}-${idx}`;
        const isVid = /\.(mp4|mov|webm)(\?|$)/i.test(savedUrl);
        return {
          id: savedId,
          name: savedUrl.split('/').pop()?.split('?')[0] || `Tệp ${idx + 1}`,
          kind: isVid ? 'video' : 'image',
          url: savedUrl,
          previewUrl: savedUrl,
          width: 1080,
          height: 1920,
          durationSec: isVid ? 35 : undefined,
          aspectLabel: '9:16',
          cropMode: 'smart_focus',
          manualFocusX: 50,
          manualFocusY: 50,
          coverApplied: true,
          watermarkApplied: true,
        };
      });
      setMediaItems(hydratedItems);
      setMedia(hydratedItems[0] ?? null);
    } else {
      setMediaItems([]);
      setMedia(null);
    }
  }, [workspace.id, activePost?.id, selectedPostId]);

  useEffect(() => {
    if (!pendingProductDraft) return;
    setEditingPostId(null);
    setSelectedProductId(pendingProductDraft.productId);
    setSelectedCampaignId(pendingProductDraft.campaignId ?? null);
    setContentFramework(pendingProductDraft.frameworkId);
    setMasterTitle(pendingProductDraft.title);
    setMasterContent(pendingProductDraft.sourceContent);
    setCta(pendingProductDraft.cta);
    const items: MediaAsset[] = (pendingProductDraft.imageUrls ?? []).map((url, idx) => ({
      id: `sp-img-${idx}-${Date.now()}`,
      name: url.split('/').pop()?.split('?')[0] || `Anh-SP-${idx + 1}.jpg`,
      kind: 'image',
      url,
      previewUrl: url,
      width: 1080,
      height: 1080,
      aspectLabel: '1:1',
      cropMode: 'smart_focus',
      manualFocusX: 50,
      manualFocusY: 50,
      coverApplied: true,
      watermarkApplied: true,
    }));
    setMediaItems(items);
    setMedia(items[0] ?? null);
    onClearPendingProductDraft?.();
  }, [pendingProductDraft, onClearPendingProductDraft]);

  useEffect(() => {
    if (!externalCommand || externalCommand.id === lastHandledCmdIdRef.current) {
      return;
    }
    lastHandledCmdIdRef.current = externalCommand.id;

    if (externalCommand.type === 'select_channel_preview' && externalCommand.channel) {
      setActiveChannel(externalCommand.channel);
      return;
    }
    if (externalCommand.type === 'focus_media') {
      const target = document.getElementById('media-safe-zone-section');
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (externalCommand.type === 'open_quick_pack') {
      void handleOpenQuickPack();
      return;
    }
    if (externalCommand.type === 'optimize_ai') {
      void handleGenerateAiVariants();
    }
  });

  const masterViolations = useMemo(
    () => scanPolicyViolations(`${masterTitle}\n${masterContent}\n${cta}`, policyMode),
    [masterTitle, masterContent, cta, policyMode]
  );

  const validations = useMemo(() => {
    const result = {} as Record<ChannelId, ChannelValidationResult>;
    for (const ch of ALL_CHANNELS) {
      result[ch] = validateChannelVariant(variants[ch], media, policyMode);
    }
    return result;
  }, [variants, media, policyMode]);

  const hasAnyBlocking = useMemo(
    () =>
      masterViolations.some((v) => v.severity === 'blocking') ||
      ALL_CHANNELS.some(
        (ch) => variants[ch].enabled && validations[ch].severity === 'blocking'
      ),
    [masterViolations, variants, validations]
  );

  const currentPayload = (): StudioDraftPayload => ({
    postId: editingPostId,
    title: masterTitle,
    sourceContent: masterContent,
    cta,
    tone,
    policyMode,
    contentFramework,
    productId: selectedProductId,
    campaignId: selectedCampaignId,
    media,
    mediaItems,
    variants,
  });

  const handleSelectMediaWithPresign = (nextMedia: MediaAsset | null) => {
    setMedia(nextMedia);
    if (nextMedia === null) {
      setMediaItems([]);
    } else if (!mediaItems.some((m) => m.id === nextMedia.id)) {
      setMediaItems((prev) => [...prev, nextMedia]);
    }
  };

  const handleRemoveMediaAt = (index: number) => {
    setMediaItems((prev) => {
      const next = prev.filter((_, i) => i !== index);
      setMedia(next[0] ?? null);
      return next;
    });
  };

  const handleMoveMedia = (index: number, direction: -1 | 1) => {
    setMediaItems((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved!);
      setMedia(copy[0] ?? null);
      return copy;
    });
  };

  const handleUploadLocalFiles = async (fileList: FileList) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    const cropMode = media?.cropMode ?? 'smart_focus';
    setMediaUploading(true);
    try {
      const uploadedItems: MediaAsset[] = [];
      for (const file of files) {
        const isVideo = file.type.startsWith('video/');
        const uploaded = await onUploadMedia(file, cropMode);
        if (!uploaded) continue;
        uploadedItems.push({
          id: uploaded.assetId,
          name: file.name,
          kind: isVideo ? 'video' : 'image',
          url: uploaded.publicUrl,
          previewUrl: uploaded.publicUrl,
          width: 1080,
          height: 1920,
          durationSec: isVideo ? 35 : undefined,
          aspectLabel: '9:16',
          cropMode,
          manualFocusX: 50,
          manualFocusY: 50,
          coverApplied: true,
          watermarkApplied: true,
        });
      }
      if (uploadedItems.length === 0) return;
      const combined = [...mediaItems, ...uploadedItems];
      setMediaItems(combined);
      setMedia(combined[0] ?? uploadedItems[0]!);
      if (onAttachMediaToPost) {
        const persistedPostId = await onAttachMediaToPost(
          { ...currentPayload(), media: combined[0]!, mediaItems: combined },
          combined[0]!,
          combined
        );
        if (persistedPostId) {
          setEditingPostId(persistedPostId);
        }
      }
      onToast(
        `Đã tải lên ${uploadedItems.length} tệp lên Vercel Blob (${combined.length} tệp trong album bài viết).`,
        'success'
      );
    } finally {
      setMediaUploading(false);
    }
  };

  const handleUploadLocalFile = async (file: File) => {
    const isVideo = file.type.startsWith('video/');
    const cropMode = media?.cropMode ?? 'smart_focus';

    setMediaUploading(true);
    try {
      const uploaded = await onUploadMedia(file, cropMode);
      if (!uploaded) {
        return;
      }
      const nextMedia: MediaAsset = {
        id: uploaded.assetId,
        name: file.name,
        kind: isVideo ? 'video' : 'image',
        url: uploaded.publicUrl,
        previewUrl: uploaded.publicUrl,
        width: 1080,
        height: 1920,
        durationSec: isVideo ? 35 : undefined,
        aspectLabel: '9:16',
        cropMode,
        manualFocusX: 50,
        manualFocusY: 50,
        coverApplied: true,
        watermarkApplied: true,
      };
      const combined = [...mediaItems, nextMedia];
      setMediaItems(combined);
      setMedia(nextMedia);
      if (onAttachMediaToPost) {
        const persistedPostId = await onAttachMediaToPost(
          { ...currentPayload(), media: nextMedia, mediaItems: combined },
          nextMedia,
          combined
        );
        if (persistedPostId) {
          setEditingPostId(persistedPostId);
        }
      }
      onToast(
        `Đã tải lên "${file.name}" lên Vercel Blob và tự động gắn vào bản nháp.`,
        'success'
      );
    } finally {
      setMediaUploading(false);
    }
  };

  const handleSelectProductFromDropdown = (productId: string | null) => {
    setSelectedProductId(productId);
    if (!productId) return;
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const priceLabel = prod.salePriceVnd
      ? `${new Intl.NumberFormat('vi-VN').format(prod.salePriceVnd)}đ`
      : prod.priceVnd > 0
        ? `${new Intl.NumberFormat('vi-VN').format(prod.priceVnd)}đ`
        : '';
    setMasterTitle(
      priceLabel ? `${prod.name} (${priceLabel})` : prod.name
    );
    const bodyParts = [
      prod.uspPoints.length > 0 ? prod.uspPoints.map((u) => `• ${u}`).join('\n') : '',
      prod.reviewInsights.pros.length > 0
        ? `Ưu điểm thực tế: ${prod.reviewInsights.pros.join('; ')}`
        : '',
      prod.reviewInsights.cons.length > 0
        ? `Lưu ý: ${prod.reviewInsights.cons.join('; ')}`
        : '',
      prod.targetAudience ? `Phù hợp với: ${prod.targetAudience}` : '',
    ].filter(Boolean);
    if (bodyParts.length > 0) {
      setMasterContent(bodyParts.join('\n\n'));
    }
    if (prod.imageUrls.length > 0 && mediaItems.length === 0) {
      const items: MediaAsset[] = prod.imageUrls.map((url, idx) => ({
        id: `sp-${prod.id.slice(0, 6)}-${idx}`,
        name: `Anh-SP-${idx + 1}.jpg`,
        kind: 'image',
        url,
        previewUrl: url,
        width: 1080,
        height: 1080,
        aspectLabel: '1:1',
        cropMode: 'smart_focus',
        manualFocusX: 50,
        manualFocusY: 50,
        coverApplied: true,
        watermarkApplied: true,
      }));
      setMediaItems(items);
      setMedia(items[0] ?? null);
    }
    onToast(`Đã nạp thông số & góc review của "${prod.name}".`, 'info');
  };

  const handleCreateQuickUtm = async (destUrl: string, channel: ChannelId) => {
    const camp = campaigns.find((c) => c.id === selectedCampaignId);
    const res = await fetch('/api/v1/short-links', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-id': workspace.id,
      },
      credentials: 'include',
      body: JSON.stringify({
        title: masterTitle.slice(0, 80) || 'Link bài viết đa kênh',
        destinationUrl: destUrl,
        channel,
        campaignId: selectedCampaignId,
        productId: selectedProductId,
        postId: editingPostId,
        utmSource: channel,
        utmMedium: 'social',
        utmCampaign: camp?.utmCampaign || 'da-kenh',
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      onToast(json?.error?.message || 'Không thể tạo Link UTM.', 'error');
      return;
    }
    const shortUrl = `${window.location.origin}/lien-ket/${json.data.shortLink.code}`;
    setCta((prev) => (prev.includes(shortUrl) ? prev : `${prev.trim()} ${shortUrl}`.trim()));
    handleUpdateVariant(channel, {
      firstComment: `Xem chi tiết tại đây: ${shortUrl}`,
    });
    onToast(`Đã tạo & gắn Link UTM (${shortUrl}) vào CTA & Bình luận đầu tiên.`, 'success');
  };

  const handleGenerateAiVariants = async () => {
    setAiGenerating(true);
    try {
      const res = await onOptimizeWithAi(currentPayload());
      if (res?.post) {
        setEditingPostId(res.post.id);
        setAbHooks(res.post.abHooks ?? []);
        const mapped = mapOmniVariantsToUi(res.post, workspace, variants);
        setVariants(mapped);
        onToast(
          `AI 3 lớp đã tối ưu nội dung & sinh 3 Hook A/B/C theo giọng văn "${TONE_LABELS[tone].name}".`,
          'success'
        );
      } else {
        const next = generateSixChannelVariants({
          masterTitle,
          masterContent,
          cta,
          tone,
          policyMode,
          brand: workspace.brandProfile,
          existing: variants,
        });
        setVariants(next);
      }
    } finally {
      setAiGenerating(false);
    }
  };

  const handleFixSingleViolation = (term: string, replacement: string) => {
    setMasterTitle((t) => applySingleReplacement(t, term, replacement));
    setMasterContent((c) => applySingleReplacement(c, term, replacement));
    setCta((c) => applySingleReplacement(c, term, replacement));
    setVariants((prev) => {
      const next = { ...prev };
      for (const ch of ALL_CHANNELS) {
        next[ch] = {
          ...prev[ch],
          title: applySingleReplacement(prev[ch].title, term, replacement),
          content: applySingleReplacement(prev[ch].content, term, replacement),
          firstComment: applySingleReplacement(prev[ch].firstComment, term, replacement),
        };
      }
      return next;
    });
    onToast(`Đã thay "${term}" → "${replacement}" an toàn.`, 'success');
  };

  const handleFixAllViolations = () => {
    setMasterTitle((t) => applyAllSafeReplacements(t, masterViolations));
    setMasterContent((c) => applyAllSafeReplacements(c, masterViolations));
    setCta((c) => applyAllSafeReplacements(c, masterViolations));
    setVariants((prev) => {
      const next = { ...prev };
      for (const ch of ALL_CHANNELS) {
        const chViolations = scanPolicyViolations(
          `${prev[ch].title}\n${prev[ch].content}\n${prev[ch].firstComment}`,
          policyMode
        );
        next[ch] = {
          ...prev[ch],
          title: applyAllSafeReplacements(prev[ch].title, chViolations),
          content: applyAllSafeReplacements(prev[ch].content, chViolations),
          firstComment: applyAllSafeReplacements(prev[ch].firstComment, chViolations),
        };
      }
      return next;
    });
    onToast('Đã làm sạch toàn bộ từ khóa vi phạm trên Nội dung Gốc và 6 kênh.', 'success');
  };

  const handleUpdateMediaSettings = (patch: Partial<MediaAsset>) => {
    setMedia((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleUpdateVariant = (
    channel: ChannelId,
    patch: Partial<ChannelVariant>
  ) => {
    setVariants((prev) => ({
      ...prev,
      [channel]: { ...prev[channel], ...patch },
    }));
  };

  const handleScheduleGoldenHour = async (dateStr: string, timeStr: string) => {
    setPublishing(true);
    try {
      await onSchedulePost(currentPayload(), dateStr, timeStr);
    } finally {
      setPublishing(false);
    }
  };

  const handlePublishSandboxNow = async () => {
    setPublishing(true);
    try {
      await onPublishNow(currentPayload());
    } finally {
      setPublishing(false);
    }
  };

  const handleOpenQuickPack = async () => {
    setQuickPackModalOpen(true);
    setQuickPackLoading(true);
    try {
      const pack = await onFetchQuickPack(currentPayload());
      setServerQuickPack(pack);
    } finally {
      setQuickPackLoading(false);
    }
  };

  const quickPackItems = useMemo(
    () => buildQuickPostPack(workspace, variants, media),
    [workspace, variants, media]
  );

  return (
    <>
      {/* Thanh chuyển nhanh Bài viết / Soạn bài mới */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <span className="text-[11px] font-bold text-slate-600 shrink-0">
            Bài đang xử lý ({posts.length}):
          </span>
          <select
            aria-label="Chọn bài viết để chỉnh sửa"
            value={editingPostId ?? '__NEW__'}
            onChange={(e) => {
              setConfirmDeleteId(null);
              const v = e.target.value;
              onSelectPost?.(v === '__NEW__' ? null : v);
            }}
            className="min-w-[200px] max-w-md flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="__NEW__">+ Tạo bài viết nháp mới</option>
            {posts.map((p) => (
              <option key={p.id} value={p.id}>
                [{POST_STATUS_LABELS[p.status]}] {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {workspace.role !== 'VIEWER' && (
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteId(null);
                onSelectPost?.(null);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Soạn bài mới</span>
            </button>
          )}
          {editingPostId && workspace.role !== 'VIEWER' && onDeletePost && (
            confirmDeleteId === editingPostId ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const targetId = editingPostId;
                    setConfirmDeleteId(null);
                    void onDeletePost(targetId);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                >
                  <span>Xác nhận xóa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(editingPostId)}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa bài</span>
              </button>
            )
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-6">
          <StudioEditorPane
            workspace={workspace}
            masterTitle={masterTitle}
            masterContent={masterContent}
            cta={cta}
            policyMode={policyMode}
            tone={tone}
            contentFramework={contentFramework}
            abHooks={abHooks}
            products={products}
            campaigns={campaigns}
            selectedProductId={selectedProductId}
            selectedCampaignId={selectedCampaignId}
            media={media}
            mediaItems={mediaItems}
            activeChannel={activeChannel}
            variants={variants}
            masterViolations={masterViolations}
            validations={validations}
            hasAnyBlocking={hasAnyBlocking}
            aiGenerating={aiGenerating}
            publishing={publishing}
            mediaUploading={mediaUploading}
            onChangeMasterTitle={setMasterTitle}
            onChangeMasterContent={setMasterContent}
            onChangeCta={setCta}
            onChangePolicyMode={setPolicyMode}
            onChangeTone={setTone}
            onChangeFramework={setContentFramework}
            onSelectProduct={handleSelectProductFromDropdown}
            onSelectCampaign={setSelectedCampaignId}
            onSelectMedia={handleSelectMediaWithPresign}
            onRemoveMediaAt={handleRemoveMediaAt}
            onMoveMedia={handleMoveMedia}
            onUploadLocalFiles={(files) => void handleUploadLocalFiles(files)}
            onUploadLocalFile={(file) => void handleUploadLocalFile(file)}
            onUpdateMediaSettings={handleUpdateMediaSettings}
            onUpdateVariant={handleUpdateVariant}
            onGenerateAiVariants={() => void handleGenerateAiVariants()}
            onFixSingleViolation={handleFixSingleViolation}
            onFixAllViolations={handleFixAllViolations}
            onCreateQuickUtm={handleCreateQuickUtm}
            onDownloadQuickPack={() => void handleOpenQuickPack()}
            onScheduleGoldenHour={(d, t) => void handleScheduleGoldenHour(d, t)}
            onPublishSandboxNow={() => void handlePublishSandboxNow()}
          />
        </div>

        <div className="xl:col-span-6">
          <LivePreviewPane
            workspace={workspace}
            activeChannel={activeChannel}
            variants={variants}
            validations={validations}
            media={media}
            mediaItems={mediaItems}
            hasAnyBlocking={hasAnyBlocking}
            onSelectChannel={setActiveChannel}
          />
        </div>
      </div>

      {/* Hộp thoại Gói Đăng Nhanh */}
      {quickPackModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-pack-title"
        >
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 id="quick-pack-title" className="text-sm sm:text-base font-bold text-slate-900">
                  Gói Đăng Nhanh — Kênh đăng thủ công & Bộ Xuất Đa Định Dạng
                </h3>
                <p className="text-xs text-slate-500">
                  Dành cho Nhóm Facebook, Trang Facebook Cá nhân, Zalo Cá nhân và dự phòng TikTok Shop
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickPackModalOpen(false)}
                aria-label="Đóng hộp thoại"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {quickPackLoading && (
                <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tạo Gói Đăng Nhanh chuẩn Markdown & JSON từ hệ thống...</span>
                </div>
              )}
              {quickPackItems.map((item, idx) => (
                <div
                  key={item.target}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{item.target}</p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(
                          `${item.title}\n\n${item.caption}${item.firstComment ? `\n\n[Bình luận đầu tiên]\n${item.firstComment}` : ''}`
                        );
                        setCopiedIdx(idx);
                        window.setTimeout(() => setCopiedIdx(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Sao chép bài</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-indigo-700 font-medium">{item.mediaNote}</p>
                  <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700 font-sans">
                    {item.caption}
                  </pre>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setQuickPackModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Đóng
              </button>
              {serverQuickPack && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFileDownload(
                        serverQuickPack.jsonFileName,
                        serverQuickPack.json,
                        'application/json;charset=utf-8'
                      );
                      onToast('Đã tải xuống goi-dang-nhanh.json.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileCode2 className="w-4 h-4 text-indigo-600" />
                    <span>Tải JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFileDownload(
                        serverQuickPack.markdownFileName,
                        serverQuickPack.markdown,
                        'text/markdown;charset=utf-8'
                      );
                      onToast('Đã tải xuống goi-dang-nhanh.md.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <span>Tải Markdown (.md)</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  downloadQuickPostPack(workspace, variants, media);
                  onToast('Đã tải xuống tệp Gói Đăng Nhanh (.txt).', 'success');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Tải Gói Đăng Nhanh (.txt)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
