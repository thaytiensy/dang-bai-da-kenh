'use client';

import React, { useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  FlaskConical,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  ShieldAlert,
  Sparkles,
  Upload,
  Wand2,
  Globe,
  Link as LinkIcon,
  ExternalLink,
  Check,
  X,
} from 'lucide-react';
import type {
  ChannelId,
  ChannelValidationResult,
  ChannelVariant,
  CropMode,
  MediaAsset,
  PolicyMode,
  PolicyViolation,
  ToneId,
  Workspace,
} from '@/types/saas';
import { GOLDEN_HOURS_UTC7, MEDIA_PRESETS, PLAN_SPECS } from '@/data/mockSaasData';
import { CHANNEL_META, CROP_MODE_LABELS, TONE_LABELS } from '@/utils/channelRules';
import { PLAN_LABELS } from '@/utils/labels';

interface StudioEditorPaneProps {
  workspace: Workspace;
  masterTitle: string;
  masterContent: string;
  cta: string;
  policyMode: PolicyMode;
  tone: ToneId;
  media: MediaAsset | null;
  activeChannel: ChannelId;
  variants: Record<ChannelId, ChannelVariant>;
  masterViolations: PolicyViolation[];
  validations: Record<ChannelId, ChannelValidationResult>;
  hasAnyBlocking: boolean;
  aiGenerating: boolean;
  publishing: boolean;
  mediaUploading?: boolean;
  onChangeMasterTitle: (v: string) => void;
  onChangeMasterContent: (v: string) => void;
  onChangeCta: (v: string) => void;
  onChangePolicyMode: (mode: PolicyMode) => void;
  onChangeTone: (tone: ToneId) => void;
  onSelectMedia: (media: MediaAsset | null) => void;
  onUploadLocalFile?: (file: File) => void;
  onUpdateMediaSettings: (patch: Partial<MediaAsset>) => void;
  onUpdateVariant: (channel: ChannelId, patch: Partial<ChannelVariant>) => void;
  onGenerateAiVariants: () => void;
  onFixSingleViolation: (term: string, replacement: string) => void;
  onFixAllViolations: () => void;
  onDownloadQuickPack: () => void;
  onScheduleGoldenHour: (dateStr: string, timeStr: string) => void;
  onPublishSandboxNow: () => void;
}

export const StudioEditorPane: React.FC<StudioEditorPaneProps> = ({
  workspace,
  masterTitle,
  masterContent,
  cta,
  policyMode,
  tone,
  media,
  activeChannel,
  variants,
  masterViolations,
  validations,
  hasAnyBlocking,
  aiGenerating,
  publishing,
  mediaUploading = false,
  onChangeMasterTitle,
  onChangeMasterContent,
  onChangeCta,
  onChangePolicyMode,
  onChangeTone,
  onSelectMedia,
  onUploadLocalFile,
  onUpdateMediaSettings,
  onUpdateVariant,
  onGenerateAiVariants,
  onFixSingleViolation,
  onFixAllViolations,
  onDownloadQuickPack,
  onScheduleGoldenHour,
  onPublishSandboxNow,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('2026-11-27');
  const [scheduleTime, setScheduleTime] = useState("19:30");
  const [showIngestModal, setShowIngestModal] = useState(false);
  const [ingestUrl, setIngestUrl] = useState("");
  const [ingesting, setIngesting] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<{
    title: string;
    description: string;
    suggestedCaption: string;
    siteName: string;
    ogImage: string | null;
    sourceUrl: string;
  } | null>(null);

  const handleFetchUrl = async () => {
    if (!ingestUrl.trim()) return;
    setIngesting(true);
    setIngestError(null);
    setExtractedData(null);
    try {
      const res = await fetch("/api/v1/ingest-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: ingestUrl.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setIngestError(json.error?.message || "Không thể trích xuất nội dung từ liên kết này.");
        return;
      }
      setExtractedData(json.data);
    } catch {
      setIngestError("Lỗi kết nối khi gửi yêu cầu trích xuất nội dung.");
    } finally {
      setIngesting(false);
    }
  };

  const handleApplyExtractedData = () => {
    if (!extractedData) return;
    onChangeMasterTitle(extractedData.title);
    onChangeMasterContent(extractedData.suggestedCaption);
    if (extractedData.ogImage) {
      onSelectMedia({
        id: `web-img-${Date.now()}`,
        name: `${extractedData.siteName || "web"}-anh.jpg`,
        kind: "image",
        url: extractedData.ogImage,
        previewUrl: extractedData.ogImage,
        width: 1200,
        height: 630,
        aspectLabel: "16:9",
        cropMode: "smart_focus",
        manualFocusX: 50,
        manualFocusY: 50,
        coverApplied: true,
        watermarkApplied: true,
      });
    }
    setShowIngestModal(false);
    setExtractedData(null);
    setIngestUrl("");
  };

  const planSpec = PLAN_SPECS[workspace.plan];
  const aiRemaining =
    planSpec.maxAiGenerationsPerMonth === null
      ? 'Không giới hạn'
      : Math.max(0, planSpec.maxAiGenerationsPerMonth - workspace.usage.aiGenerationsThisMonth);
  const aiExhausted =
    planSpec.maxAiGenerationsPerMonth !== null &&
    workspace.usage.aiGenerationsThisMonth >= planSpec.maxAiGenerationsPerMonth;
  const postQuotaExhausted =
    planSpec.maxScheduledPostsPerMonth !== null &&
    workspace.usage.postsThisMonth >= planSpec.maxScheduledPostsPerMonth;

  const isViewer = workspace.role === 'VIEWER';
  const scheduleLocked = isViewer || hasAnyBlocking || postQuotaExhausted || publishing;
  const activeVariant = variants[activeChannel];
  const activeMeta = CHANNEL_META[activeChannel];
  const activeValidation = validations[activeChannel];

  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (onUploadLocalFile) {
      onUploadLocalFile(file);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }
    const isVideo = file.type.startsWith('video/');
    const objectUrl = URL.createObjectURL(file);
    onSelectMedia({
      id: `tai-len-${Date.now()}`,
      name: file.name,
      kind: isVideo ? 'video' : 'image',
      url: objectUrl,
      previewUrl: objectUrl,
      width: 1080,
      height: 1920,
      durationSec: isVideo ? 35 : undefined,
      aspectLabel: '9:16',
      cropMode: 'smart_focus',
      manualFocusX: 50,
      manualFocusY: 50,
      coverApplied: true,
      watermarkApplied: true,
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. Nội dung Gốc & Bộ lọc chính sách / Giọng văn */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              1. Nội dung Gốc
            </h3>
            <p className="text-xs text-slate-500">
              Hồ sơ thương hiệu: <strong className="text-slate-700">{workspace.brandProfile.shopName}</strong> ({workspace.brandProfile.niche})
            </p>
          </div>

          {/* Chế độ Bộ lọc chính sách */}
          <div
            className="inline-flex rounded-xl bg-slate-100 p-1"
            role="group"
            aria-label="Chế độ Bộ lọc chính sách"
          >
            <button
              type="button"
              disabled={isViewer}
              onClick={() => onChangePolicyMode('strict_ecommerce')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                policyMode === 'strict_ecommerce'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Siết chặt bán hàng
            </button>
            <button
              type="button"
              disabled={isViewer}
              onClick={() => onChangePolicyMode('social_brand')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                policyMode === 'social_brand'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Thương hiệu tự nhiên
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="master-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Tiêu đề / Câu mở đầu chính (chuẩn 60–120 ký tự)
            </label>
            <input
              id="master-title"
              type="text"
              disabled={isViewer}
              value={masterTitle}
              onChange={(e) => onChangeMasterTitle(e.target.value)}
              placeholder="Ví dụ: Tinh chất cấp ẩm B5 Mộc Nhiên 30ml - Dịu nhẹ cho da nhạy cảm"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="master-body" className="block text-xs font-semibold text-slate-700 mb-1">
              Nội dung cốt lõi
            </label>
            <textarea
              id="master-body"
              rows={4}
              disabled={isViewer}
              value={masterContent}
              onChange={(e) => onChangeMasterContent(e.target.value)}
              placeholder="Nhập điểm nổi bật sản phẩm, trải nghiệm thật, công dụng hợp lệ..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 leading-relaxed"
            />
          </div>

          <div>
            <label htmlFor="master-cta" className="block text-xs font-semibold text-slate-700 mb-1">
              Lời kêu gọi hành động
            </label>
            <input
              id="master-cta"
              type="text"
              disabled={isViewer}
              value={cta}
              onChange={(e) => onChangeCta(e.target.value)}
              placeholder="Ví dụ: Nhấn vào giỏ hàng bên dưới để xem ưu đãi hôm nay"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>
        </div>

        {/* 5 Giọng văn thuần Việt */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-slate-700">
            Giọng văn viết bài tự động (5 phong cách)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(TONE_LABELS) as ToneId[]).map((t) => {
              const selected = tone === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={isViewer}
                  onClick={() => onChangeTone(t)}
                  title={TONE_LABELS[t].desc}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {TONE_LABELS[t].name}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500">{TONE_LABELS[tone].desc}</p>
        </div>

                {/* Nút Sinh 6 Biến Thể + Hạn mức còn lại */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <div className="text-xs text-slate-600">
            Lượt viết tự động còn lại:{" "}
            <strong className={`tabular-nums ${aiExhausted ? "text-rose-600" : "text-indigo-700"}`}>
              {aiRemaining}
            </strong>{" "}
            lượt trong tháng
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isViewer}
              onClick={() => setShowIngestModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
              title="Dán link bài viết hoặc sản phẩm từ bất kỳ website nào để trích xuất tự động"
            >
              <Globe className="w-3.5 h-3.5 text-indigo-600" />
              <span>Thu Thập Từ Link Web</span>
            </button>
            <button
              type="button"
              disabled={isViewer || aiGenerating || aiExhausted}
              onClick={onGenerateAiVariants}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
            >
              {aiGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{aiGenerating ? "Đang tạo 6 bản nội dung..." : "Tự Động Tạo 6 Biến Thể"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Bảng cảnh báo Bộ Lọc Chính Sách + Thay từ an toàn 1 chạm */}
      <section
        className={`rounded-2xl border p-4 space-y-3 ${
          masterViolations.length === 0
            ? 'border-emerald-200 bg-emerald-50/50'
            : masterViolations.some((v) => v.severity === 'blocking')
              ? 'border-rose-200 bg-rose-50/60'
              : 'border-amber-200 bg-amber-50/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {masterViolations.length === 0 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            )}
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">
              Bộ Lọc Chính Sách ({policyMode === 'strict_ecommerce' ? 'Siết chặt Thương mại điện tử / TikTok Shop' : 'Thương hiệu tự nhiên'})
            </h3>
          </div>

          {masterViolations.length > 0 && !isViewer && (
            <button
              type="button"
              onClick={onFixAllViolations}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Thay tất cả từ an toàn (1 chạm)</span>
            </button>
          )}
        </div>

        {masterViolations.length === 0 ? (
          <p className="text-xs text-emerald-800">
            Sạch từ khóa cấm: không phát hiện cam kết tuyệt đối, tuyên bố y tế quá mức, hàng nhái hay điều hướng giao dịch ngoài sàn.
          </p>
        ) : (
          <div className="space-y-2">
            {masterViolations.map((v) => (
              <div
                key={v.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-white/80 bg-white p-2.5 shadow-2xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        v.severity === 'blocking'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {v.severity === 'blocking' ? 'CHẶN ĐĂNG' : 'CẢNH BÁO'}
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      "{v.term}"
                    </span>
                    <span className="text-[11px] text-slate-500">
                      → gợi ý: <strong className="text-emerald-700">"{v.replacement}"</strong>
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">{v.reason}</p>
                </div>

                {!isViewer && (
                  <button
                    type="button"
                    onClick={() => onFixSingleViolation(v.term, v.replacement)}
                    className="shrink-0 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    Thay từ an toàn
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Hình ảnh, Video & Xử lý Lưới Vùng An Toàn */}
      <section
        id="media-safe-zone-section"
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4 scroll-mt-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              2. Hình Ảnh, Video & Lưới Vùng An Toàn
            </h3>
            <p className="text-xs text-slate-500">
              Chọn mẫu có sẵn hoặc tải ảnh/video từ máy để kiểm tra khung 9:16
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files)}
          />
          <button
            type="button"
            disabled={isViewer || mediaUploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            {mediaUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{mediaUploading ? 'Đang xử lý tệp...' : 'Tải tệp lên'}</span>
          </button>
        </div>

        {/* Bộ chọn mẫu có sẵn */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {MEDIA_PRESETS.map((preset) => {
            const selected = media?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isViewer}
                onClick={() => onSelectMedia({ ...preset })}
                className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition cursor-pointer ${
                  selected
                    ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <img
                  src={preset.url}
                  alt={preset.name}
                  className="h-11 w-9 shrink-0 rounded-lg object-cover border border-slate-200"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {preset.aspectLabel} · {preset.kind === 'video' ? 'Video' : 'Ảnh'}
                  </p>
                  <p className="truncate text-[10px] text-slate-500">{preset.name}</p>
                </div>
              </button>
            );
          })}
        </div>

        {media ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ImagePlus className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate text-xs font-semibold text-slate-900">
                  {media.name}
                </span>
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                  {media.aspectLabel}
                </span>
              </div>
              {!isViewer && (
                <button
                  type="button"
                  onClick={() => onSelectMedia(null)}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Gỡ tệp
                </button>
              )}
            </div>

            {/* Chế độ căn khung */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-700">
                Chế độ căn khung hình
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['smart_focus', 'pad_blur', 'manual'] as CropMode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    disabled={isViewer}
                    onClick={() => onUpdateMediaSettings({ cropMode: c })}
                    className={`rounded-lg border py-1.5 px-1 text-[11px] font-semibold transition cursor-pointer ${
                      media.cropMode === c
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {CROP_MODE_LABELS[c]}
                  </button>
                ))}
              </div>
            </div>

            {media.cropMode === 'manual' && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="text-[11px] font-medium text-slate-700">
                  Trục ngang ({media.manualFocusX}%)
                  <input
                    type="range"
                    min={0}
                    max={100}
                    disabled={isViewer}
                    value={media.manualFocusX}
                    onChange={(e) =>
                      onUpdateMediaSettings({ manualFocusX: Number(e.target.value) })
                    }
                    className="mt-1 w-full accent-indigo-600"
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-700">
                  Trục dọc ({media.manualFocusY}%)
                  <input
                    type="range"
                    min={0}
                    max={100}
                    disabled={isViewer}
                    value={media.manualFocusY}
                    onChange={(e) =>
                      onUpdateMediaSettings({ manualFocusY: Number(e.target.value) })
                    }
                    className="mt-1 w-full accent-indigo-600"
                  />
                </label>
              </div>
            )}

            {/* Ảnh bìa & Dấu bản quyền theo cửa hàng */}
            <div className="flex flex-wrap gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isViewer}
                  checked={media.coverApplied}
                  onChange={(e) =>
                    onUpdateMediaSettings({ coverApplied: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Áp ảnh bìa {workspace.brandProfile.shopName}</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isViewer}
                  checked={media.watermarkApplied}
                  onChange={(e) =>
                    onUpdateMediaSettings({ watermarkApplied: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  Đóng dấu bản quyền ({workspace.brandProfile.watermarkText})
                </span>
              </label>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
            Chưa chọn hình ảnh hoặc video — TikTok, Instagram và YouTube sẽ báo lỗi chặn nếu thiếu tệp đính kèm.
          </div>
        )}
      </section>

      {/* 4. Tinh chỉnh riêng cho kênh đang xem */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              3. Tinh chỉnh riêng kênh: {activeMeta.label}
            </h3>
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              disabled={isViewer}
              checked={activeVariant.enabled}
              onChange={(e) =>
                onUpdateVariant(activeChannel, { enabled: e.target.checked })
              }
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Bật đăng kênh này</span>
          </label>
        </div>

        {activeVariant.enabled && (
          <div className="space-y-2.5">
            {activeChannel === 'youtube' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-600">Định dạng YouTube:</span>
                {(['shorts', 'long_video'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={isViewer}
                    onClick={() => onUpdateVariant('youtube', { youtubeFormat: fmt })}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      activeVariant.youtubeFormat === fmt
                        ? 'border-red-500 bg-red-50 text-red-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {fmt === 'shorts' ? 'Video ngắn (≤ 180 giây)' : 'Video dài ngang 16:9'}
                  </button>
                ))}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="variant-content" className="text-xs font-semibold text-slate-700">
                  Mô tả riêng {activeMeta.shortLabel}
                </label>
                <span
                  className={`text-[11px] tabular-nums font-semibold ${
                    activeValidation.charCount > activeValidation.charLimit
                      ? 'text-rose-600'
                      : 'text-slate-500'
                  }`}
                >
                  {activeValidation.charCount}/{activeValidation.charLimit} ký tự
                </span>
              </div>
              <textarea
                id="variant-content"
                rows={3}
                disabled={isViewer}
                value={activeVariant.content}
                onChange={(e) =>
                  onUpdateVariant(activeChannel, { content: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {activeMeta.supportsFirstComment && (
              <div>
                <label htmlFor="variant-comment" className="block text-xs font-semibold text-slate-700 mb-1">
                  Bình luận đầu tiên / Bình luận ghim
                </label>
                <input
                  id="variant-comment"
                  type="text"
                  disabled={isViewer}
                  value={activeVariant.firstComment}
                  onChange={(e) =>
                    onUpdateVariant(activeChannel, { firstComment: e.target.value })
                  }
                  placeholder="Đường dẫn hoặc lời nhắc khéo ở bình luận đầu tiên..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. Thanh hành động: Tải Gói Đăng Nhanh, Lên lịch Khung Giờ Vàng, Đăng Thử Nghiệm */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        {hasAnyBlocking && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>
              <strong>Nút Lên lịch đang tạm khóa:</strong> còn kênh có lỗi chặn. Hãy xử lý từ khóa ở Bộ lọc chính sách hoặc bổ sung hình ảnh/video trước khi xuất bản.
            </span>
          </div>
        )}

        {postQuotaExhausted && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Cửa hàng đã chạm giới hạn bài đăng tháng của gói <strong>{PLAN_LABELS[workspace.plan]}</strong>. Hãy nâng cấp gói để tiếp tục lên lịch.
            </span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={onDownloadQuickPack}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>Tải Gói Đăng Nhanh</span>
          </button>

          <button
            type="button"
            disabled={scheduleLocked}
            onClick={() => setScheduleOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {scheduleLocked && hasAnyBlocking ? (
              <Lock className="w-4 h-4" />
            ) : (
              <CalendarClock className="w-4 h-4" />
            )}
            <span>
              {planSpec.approvalWorkflow && workspace.role === 'EDITOR'
                ? 'Gửi duyệt Khung Giờ Vàng'
                : 'Lên lịch Khung Giờ Vàng'}
            </span>
          </button>

          <button
            type="button"
            disabled={scheduleLocked}
            onClick={onPublishSandboxNow}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {publishing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FlaskConical className="w-4 h-4 text-amber-700" />
            )}
            <span>
              {workspace.environmentMode === 'SANDBOX'
                ? 'Đăng Thử Nghiệm Ngay'
                : 'Đăng Ngay (Thực tế)'}
            </span>
          </button>
        </div>

        {/* Bộ chọn Khung Giờ Vàng Việt Nam */}
        {scheduleOpen && !scheduleLocked && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-indigo-950">
                Chọn Khung Giờ Vàng Việt Nam
              </p>
              <input
                type="date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {GOLDEN_HOURS_UTC7.map((slot) => (
                <button
                  key={slot.time}
                  type="button"
                  onClick={() => setScheduleTime(slot.time)}
                  className={`rounded-xl border p-2 text-left transition cursor-pointer ${
                    scheduleTime === slot.time
                      ? 'border-indigo-600 bg-white ring-1 ring-indigo-600'
                      : 'border-indigo-100 bg-white/80 hover:bg-white'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{slot.label}</p>
                  <p className="text-[11px] text-slate-500">{slot.note}</p>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  onScheduleGoldenHour(scheduleDate, scheduleTime);
                  setScheduleOpen(false);
                }}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Xác nhận hẹn {scheduleTime} ({scheduleDate})
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
