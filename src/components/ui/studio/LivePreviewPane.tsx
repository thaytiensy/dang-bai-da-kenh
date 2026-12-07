'use client';

import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Grid3X3,
  Heart,
  MessageCircle,
  Monitor,
  Moon,
  Scan,
  Share2,
  ShoppingBag,
  Smartphone,
  Sun,
  ThumbsUp,
} from 'lucide-react';
import type {
  ChannelId,
  ChannelValidationResult,
  ChannelVariant,
  MediaAsset,
  Workspace,
} from '@/types/saas';
import { CHANNEL_META, splitThreadsContent } from '@/utils/channelRules';
import { ChannelIcon } from '@/components/ui/common/ChannelBadge';

interface LivePreviewPaneProps {
  workspace: Workspace;
  activeChannel: ChannelId;
  variants: Record<ChannelId, ChannelVariant>;
  validations: Record<ChannelId, ChannelValidationResult>;
  media: MediaAsset | null;
  mediaItems?: MediaAsset[];
  hasAnyBlocking: boolean;
  onSelectChannel: (ch: ChannelId) => void;
}

const CHANNEL_ORDER: ChannelId[] = [
  'facebook',
  'tiktok',
  'youtube',
  'instagram',
  'threads',
  'zalo',
];

function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export const LivePreviewPane: React.FC<LivePreviewPaneProps> = ({
  workspace,
  activeChannel,
  variants,
  validations,
  media,
  mediaItems = [],
  hasAnyBlocking,
  onSelectChannel,
}) => {
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [showTikTokShopBadge, setShowTikTokShopBadge] = useState(true);
  const [showTikTokProfileGrid, setShowTikTokProfileGrid] = useState(false);

  const variant = variants[activeChannel];
  const validation = validations[activeChannel];
  const meta = CHANNEL_META[activeChannel];
  const isDark = theme === 'dark';

  const mediaStyle: React.CSSProperties = media
    ? {
        objectFit: media.cropMode === 'pad_blur' ? 'contain' : 'cover',
        objectPosition:
          media.cropMode === 'manual'
            ? `${media.manualFocusX}% ${media.manualFocusY}%`
            : '50% 45%',
      }
    : {};

  const statusBadge = (() => {
    if (validation.severity === 'blocking') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
          <AlertOctagon className="w-3.5 h-3.5" />
          <span>Đỏ · Lỗi chặn (Khóa lên lịch)</span>
        </span>
      );
    }
    if (validation.severity === 'warning') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Vàng · Có cảnh báo</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Xanh · Sẵn sàng đăng</span>
      </span>
    );
  })();

  const renderSafeZone916 = () => {
    if (!showSafeZone) return null;
    return (
      <div className="pointer-events-none absolute inset-0 z-20">
        {/* Dải trên không an toàn */}
        <div
          className="absolute inset-x-0 top-0 bg-rose-500/25 border-b border-dashed border-rose-300 flex items-center justify-center"
          style={{ height: '11.46%' }}
        >
          <span className="rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-rose-200">
            Thanh trạng thái trên (220)
          </span>
        </div>
        {/* Dải dưới không an toàn */}
        <div
          className="absolute inset-x-0 bottom-0 bg-rose-500/25 border-t border-dashed border-rose-300 flex items-start justify-center pt-1.5"
          style={{ height: '27.08%' }}
        >
          <span className="rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-rose-200">
            Vùng mô tả và Giỏ hàng (520)
          </span>
        </div>
        {/* Dải phải nút tương tác */}
        <div
          className="absolute bg-amber-500/20 border-l border-dashed border-amber-300 flex items-center justify-center"
          style={{
            top: '11.46%',
            bottom: '27.08%',
            right: 0,
            width: '14.81%',
          }}
        >
          <span className="-rotate-90 whitespace-nowrap rounded bg-black/70 px-1 py-0.5 text-[8px] font-bold text-amber-200">
            Cột nút 160
          </span>
        </div>
        {/* Dải trái */}
        <div
          className="absolute bg-amber-500/20 border-r border-dashed border-amber-300"
          style={{
            top: '11.46%',
            bottom: '27.08%',
            left: 0,
            width: '5.56%',
          }}
        />
        {/* Khung Vùng An Toàn 860×1180 */}
        <div
          className="absolute border-2 border-dashed border-emerald-400 shadow-[inset_0_0_0_1px_rgba(16,185,129,0.4)] flex items-start justify-start p-1.5"
          style={{
            top: '11.46%',
            bottom: '27.08%',
            left: '5.56%',
            right: '14.81%',
          }}
        >
          <span className="rounded bg-emerald-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
            Vùng An Toàn 860×1180
          </span>
        </div>
      </div>
    );
  };

  const renderMediaGraphic = (aspectClass: string, overlay?: React.ReactNode) => (
    <div className={`relative w-full overflow-hidden bg-slate-900 ${aspectClass}`}>
      {media ? (
        <>
          {media.cropMode === 'pad_blur' && (
            <img
              src={media.previewUrl || media.url}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl opacity-60"
            />
          )}
          <img
            src={media.previewUrl || media.url}
            alt={media.name}
            style={mediaStyle}
            className="relative z-10 h-full w-full"
          />
          {media.watermarkApplied && (
            <div
              className={`pointer-events-none absolute z-15 rounded bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-2xs ${
                workspace.brandProfile.watermarkPosition === 'top-left'
                  ? 'top-3 left-3'
                  : workspace.brandProfile.watermarkPosition === 'top-right'
                    ? 'top-3 right-3'
                    : workspace.brandProfile.watermarkPosition === 'bottom-left'
                      ? 'bottom-3 left-3'
                      : 'bottom-3 right-3'
              }`}
            >
              {workspace.brandProfile.watermarkText}
            </div>
          )}
          {media.coverApplied && (
            <div className="pointer-events-none absolute top-3 left-3 z-15 rounded-md bg-indigo-600/90 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white shadow">
              Ảnh bìa {workspace.brandProfile.shopName}
            </div>
          )}
          {mediaItems.length > 1 && (
            <div className="pointer-events-none absolute top-3 right-3 z-25 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
              Album · {mediaItems.length} tệp
            </div>
          )}
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-xs text-slate-400">
          <span>Chưa có hình ảnh hoặc video đính kèm</span>
        </div>
      )}
      {overlay}
    </div>
  );

  const renderPreviewBody = () => {
    // 1. TIKTOK
    if (activeChannel === 'tiktok') {
      if (showTikTokProfileGrid) {
        return (
          <div
            className={`rounded-2xl border p-3 ${
              isDark
                ? 'border-slate-800 bg-zinc-950 text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-2.5 mb-3">
              <div>
                <p className="text-xs font-bold">{workspace.brandProfile.shopName}</p>
                <p className="text-[10px] opacity-60">
                  {workspace.brandProfile.handle} · Lưới trang cá nhân 3:4
                </p>
              </div>
              <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-500">
                Khung 3:4
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="relative aspect-[3/4] overflow-hidden rounded-md bg-slate-800"
                >
                  {media && idx === 0 ? (
                    <img
                      src={media.previewUrl || media.url}
                      alt="Ô đầu tiên trên trang cá nhân TikTok"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-700 text-[10px] text-slate-400">
                      Video số {idx + 1}
                    </div>
                  )}
                  {idx === 0 && (
                    <>
                      <span className="absolute top-1 left-1 rounded bg-rose-600 px-1 py-0.5 text-[8px] font-bold text-white">
                        MỚI
                      </span>
                      {showSafeZone && (
                        <div className="pointer-events-none absolute inset-1 border border-dashed border-emerald-400 flex items-end justify-center p-0.5">
                          <span className="rounded bg-black/75 px-1 text-[8px] text-emerald-300">
                            An toàn 3:4
                          </span>
                        </div>
                      )}
                    </>
                  )}
                  <span className="absolute bottom-1 left-1 text-[9px] font-semibold text-white drop-shadow">
                    ▷ {(12.4 - idx * 1.3).toFixed(1)} N
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[11px] opacity-70">
              Kiểm tra xem chữ tiêu đề trên ảnh bìa 9:16 có bị cắt mép khi TikTok tự cắt thành ô 3:4 trên trang cá nhân hay không.
            </p>
          </div>
        );
      }

      return (
        <div className="relative mx-auto w-full max-w-[300px] overflow-hidden rounded-[26px] border-4 border-slate-900 bg-black text-white shadow-xl">
          {renderMediaGraphic(
            'aspect-[9/16]',
            <>
              {renderSafeZone916()}
              {/* Thanh tab trên TikTok */}
              <div className="pointer-events-none absolute top-3 inset-x-0 z-10 flex justify-center gap-4 text-[11px] font-semibold text-white/80">
                <span>Đang theo dõi</span>
                <span className="text-white underline underline-offset-4">Dành cho bạn</span>
              </div>

              {/* Cột nút tương tác bên phải */}
              <div className="pointer-events-none absolute right-2.5 bottom-24 z-10 flex flex-col items-center gap-3 text-white">
                <div className="h-8 w-8 rounded-full border border-white bg-indigo-600 flex items-center justify-center text-[10px] font-bold">
                  {workspace.brandProfile.shopName.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex flex-col items-center text-[9px]">
                  <Heart className="w-5 h-5 fill-white" />
                  <span>14,2 N</span>
                </div>
                <div className="flex flex-col items-center text-[9px]">
                  <MessageCircle className="w-5 h-5" />
                  <span>382</span>
                </div>
                <div className="flex flex-col items-center text-[9px]">
                  <Bookmark className="w-5 h-5" />
                  <span>1,9 N</span>
                </div>
                <div className="flex flex-col items-center text-[9px]">
                  <Share2 className="w-5 h-5" />
                  <span>410</span>
                </div>
              </div>

              {/* Mô tả dưới + Giỏ hàng TikTok Shop */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-3 pt-8 pr-14 space-y-1.5">
                {showTikTokShopBadge && (
                  <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-black/75 border border-amber-400/50 px-2 py-1 backdrop-blur-xs">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-amber-400 text-slate-950">
                      <ShoppingBag className="w-2.5 h-2.5" />
                    </span>
                    <span className="truncate text-[10px] font-semibold text-amber-200">
                      {workspace.brandProfile.tiktokShopProductTitle} ·{' '}
                      <strong className="text-white">
                        {formatVnd(workspace.brandProfile.tiktokShopPriceVnd)}
                      </strong>
                    </span>
                  </div>
                )}
                <p className="text-xs font-bold">{workspace.brandProfile.handle}</p>
                <p className="line-clamp-3 text-[11px] leading-snug text-white/95 whitespace-pre-line">
                  {variant.content || 'Chưa có mô tả cho TikTok...'}
                </p>
              </div>
            </>
          )}
        </div>
      );
    }

    // 2. YOUTUBE
    if (activeChannel === 'youtube') {
      const isShorts = variant.youtubeFormat !== 'long_video';
      if (isShorts) {
        return (
          <div className="relative mx-auto w-full max-w-[300px] overflow-hidden rounded-[26px] border-4 border-slate-900 bg-black text-white shadow-xl">
            {renderMediaGraphic(
              'aspect-[9/16]',
              <>
                {renderSafeZone916()}
                <div className="pointer-events-none absolute right-2.5 bottom-20 z-10 flex flex-col items-center gap-3.5 text-[10px]">
                  <div className="flex flex-col items-center">
                    <ThumbsUp className="w-5 h-5" />
                    <span>2,1 N</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <MessageCircle className="w-5 h-5" />
                    <span>94</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Share2 className="w-5 h-5" />
                    <span>Chia sẻ</span>
                  </div>
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 to-transparent p-3 pr-14 space-y-1">
                  <p className="text-xs font-bold">{workspace.brandProfile.handle} · Đăng ký</p>
                  <p className="line-clamp-2 text-[11px] font-medium">
                    {variant.title || variant.content}
                  </p>
                </div>
              </>
            )}
          </div>
        );
      }

      return (
        <div
          className={`mx-auto rounded-2xl border overflow-hidden shadow-md ${
            device === 'mobile' ? 'max-w-[330px]' : 'max-w-full'
          } ${isDark ? 'border-zinc-800 bg-zinc-950 text-white' : 'border-slate-200 bg-white text-slate-900'}`}
        >
          {renderMediaGraphic(
            'aspect-video',
            <>
              <div className="pointer-events-none absolute bottom-2 right-2 z-10 rounded bg-black/85 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                03:15
              </div>
              {showSafeZone && (
                <div className="pointer-events-none absolute inset-0 z-20">
                  <div className="absolute bottom-1.5 right-1.5 h-8 w-24 rounded border-2 border-dashed border-rose-400 bg-rose-500/30 flex items-center justify-center">
                    <span className="text-[8px] font-bold text-white">Tránh giờ phát</span>
                  </div>
                  <div className="absolute inset-2 border border-dashed border-emerald-400/80 rounded" />
                </div>
              )}
            </>
          )}
          <div className="p-3 space-y-1.5">
            <p className="text-xs sm:text-sm font-bold leading-snug">
              {variant.title || 'Tiêu đề video YouTube'}
            </p>
            <p className="text-[11px] opacity-70">
              {workspace.brandProfile.shopName} · 1,8 nghìn lượt xem · vừa xong
            </p>
            {variant.firstComment && (
              <div
                className={`mt-2 rounded-lg p-2 text-[11px] ${
                  isDark ? 'bg-zinc-900 text-zinc-300' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <span className="font-bold">Bình luận ghim: </span>
                {variant.firstComment}
              </div>
            )}
          </div>
        </div>
      );
    }

    // 3. FACEBOOK
    if (activeChannel === 'facebook') {
      return (
        <div
          className={`mx-auto rounded-2xl border overflow-hidden shadow-md ${
            device === 'mobile' ? 'max-w-[330px]' : 'max-w-full'
          } ${isDark ? 'border-zinc-800 bg-zinc-900 text-zinc-100' : 'border-slate-200 bg-white text-slate-900'}`}
        >
          <div className="flex items-center gap-2.5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
              {workspace.brandProfile.shopName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-xs font-bold">{workspace.brandProfile.shopName}</p>
              <p className="text-[10px] opacity-60">Vừa xong · Công khai 🌐</p>
            </div>
          </div>
          <div className="px-3 pb-2.5 text-xs leading-relaxed whitespace-pre-line">
            {variant.content || 'Chưa có nội dung cho Facebook...'}
          </div>
          {renderMediaGraphic(
            media?.aspectLabel === '9:16' ? 'aspect-[4/5]' : 'aspect-video',
            showSafeZone ? (
              <div className="pointer-events-none absolute inset-0 z-20">
                <div className="absolute inset-x-0 bottom-0 h-[16%] border-t-2 border-dashed border-amber-400 bg-amber-500/25 flex items-center justify-center">
                  <span className="rounded bg-black/75 px-2 py-0.5 text-[9px] font-bold text-amber-200">
                    Vùng an toàn ảnh bìa Facebook (tránh cắt trên điện thoại)
                  </span>
                </div>
              </div>
            ) : undefined
          )}
          <div className="border-t border-current/10 px-3 py-2 flex items-center justify-around text-[11px] font-semibold opacity-75">
            <span>👍 Thích</span>
            <span>💬 Bình luận</span>
            <span>↗ Chia sẻ</span>
          </div>
          {variant.firstComment && (
            <div
              className={`border-t border-current/10 px-3 py-2 text-[11px] ${
                isDark ? 'bg-zinc-950/60' : 'bg-slate-50'
              }`}
            >
              <span className="font-bold">Bình luận đầu tiên: </span>
              {variant.firstComment}
            </div>
          )}
        </div>
      );
    }

    // 4. INSTAGRAM
    if (activeChannel === 'instagram') {
      return (
        <div
          className={`mx-auto rounded-2xl border overflow-hidden shadow-md ${
            device === 'mobile' ? 'max-w-[330px]' : 'max-w-[420px]'
          } ${isDark ? 'border-zinc-800 bg-black text-white' : 'border-slate-200 bg-white text-slate-900'}`}
        >
          <div className="flex items-center justify-between px-3 py-2.5">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 p-0.5">
                <div className="h-full w-full rounded-full bg-white dark:bg-black flex items-center justify-center text-[9px] font-bold text-slate-900">
                  IG
                </div>
              </div>
              <span className="text-xs font-bold">{workspace.brandProfile.handle.replace('@', '')}</span>
            </div>
            <span className="text-[10px] opacity-60">Tự chuyển ảnh chuẩn</span>
          </div>
          {renderMediaGraphic(
            media?.aspectLabel === '9:16' ? 'aspect-[9/16]' : 'aspect-[4/5]',
            media?.aspectLabel === '9:16' ? renderSafeZone916() : undefined
          )}
          <div className="p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Heart className="w-4 h-4" />
                <MessageCircle className="w-4 h-4" />
                <Share2 className="w-4 h-4" />
              </div>
              <Bookmark className="w-4 h-4" />
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-line">
              <span className="font-bold mr-1.5">
                {workspace.brandProfile.handle.replace('@', '')}
              </span>
              {variant.content || 'Chưa có mô tả cho Instagram...'}
            </p>
          </div>
        </div>
      );
    }

    // 5. THREADS
    if (activeChannel === 'threads') {
      const parts = splitThreadsContent(variant.content);
      return (
        <div
          className={`mx-auto rounded-2xl border p-3.5 space-y-3 shadow-md ${
            device === 'mobile' ? 'max-w-[330px]' : 'max-w-[460px]'
          } ${isDark ? 'border-zinc-800 bg-zinc-950 text-white' : 'border-slate-200 bg-white text-slate-900'}`}
        >
          <div className="flex items-center justify-between text-[11px] opacity-70">
            <span>Chuỗi Threads ({parts.length} bài)</span>
            <span>Giới hạn 500 ký tự / bài</span>
          </div>
          {parts.map((part, i) => (
            <div key={i} className="flex gap-2.5">
              <div className="flex flex-col items-center">
                <div className="h-7 w-7 rounded-full bg-zinc-800 text-white flex items-center justify-center text-[10px] font-bold">
                  {workspace.brandProfile.shopName.slice(0, 2).toUpperCase()}
                </div>
                {i < parts.length - 1 && (
                  <div className="w-0.5 flex-1 bg-current/15 my-1" />
                )}
              </div>
              <div className="flex-1 pb-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">
                    {workspace.brandProfile.handle.replace('@', '')}
                  </span>
                  <span className="text-[10px] opacity-50 tabular-nums">
                    {part.length}/500
                  </span>
                </div>
                <p className="text-xs leading-relaxed whitespace-pre-line">{part}</p>
                {i === 0 && media && (
                  <div className="overflow-hidden rounded-xl border border-current/10">
                    {renderMediaGraphic('aspect-[4/3]')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 6. ZALO
    return (
      <div
        className={`mx-auto rounded-2xl border overflow-hidden shadow-md ${
          device === 'mobile' ? 'max-w-[330px]' : 'max-w-[460px]'
        } ${isDark ? 'border-sky-900/50 bg-slate-900 text-white' : 'border-sky-200 bg-white text-slate-900'}`}
      >
        <div className="flex items-center justify-between bg-sky-600 px-3 py-2 text-white">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-sky-700">
              OA
            </span>
            <span className="text-xs font-bold">{workspace.brandProfile.shopName}</span>
          </div>
          <span className="text-[10px] opacity-90">Zalo chính thức</span>
        </div>
        {renderMediaGraphic(
          'aspect-[16/9]',
          showSafeZone ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-[10%]">
              <div className="h-full w-full rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-500/10 flex items-start justify-start p-1.5">
                <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  Vùng an toàn ảnh bìa Zalo (80%)
                </span>
              </div>
            </div>
          ) : undefined
        )}
        <div className="p-3.5 space-y-2">
          <h4 className="text-xs sm:text-sm font-bold leading-snug">
            {variant.title || 'Tiêu đề bài viết Zalo'}
          </h4>
          <p className="text-xs leading-relaxed opacity-85 whitespace-pre-line">
            {variant.content || 'Chưa có nội dung cho Zalo...'}
          </p>
          <div className="pt-2">
            <span className="inline-block rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white">
              Quan tâm và Xem chi tiết
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4 lg:sticky lg:top-20">
      {/* Tiêu đề + Nhãn trạng thái */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Xem Trước 6 Kênh Trực Quan
          </h3>
          <p className="text-[11px] text-slate-500">{meta.safeZoneSpec}</p>
        </div>
        {statusBadge}
      </div>

      {/* 6 thẻ kênh */}
      <div
        className="flex items-center gap-1 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Chọn kênh xem trước"
      >
        {CHANNEL_ORDER.map((ch) => {
          const v = validations[ch];
          const selected = activeChannel === ch;
          const dotColor =
            v.severity === 'blocking'
              ? 'bg-rose-500'
              : v.severity === 'warning'
                ? 'bg-amber-500'
                : 'bg-emerald-500';

          return (
            <button
              key={ch}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelectChannel(ch)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                selected
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${dotColor}`} />
              <ChannelIcon channel={ch} className="w-3.5 h-3.5" />
              <span>{CHANNEL_META[ch].shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Thanh công cụ: Điện thoại / Máy tính, Nền sáng / Nền tối, Lưới Vùng An Toàn */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
        <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            aria-label="Xem khung Điện thoại"
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
              device === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Smartphone className="w-3 h-3" />
            <span>Điện thoại</span>
          </button>
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            aria-label="Xem khung Máy tính"
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
              device === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Monitor className="w-3 h-3" />
            <span>Máy tính</span>
          </button>
        </div>

        <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Nền sáng"
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
              theme === 'light' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Sun className="w-3 h-3" />
            <span>Nền sáng</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-label="Nền tối"
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
              theme === 'dark' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Moon className="w-3 h-3" />
            <span>Nền tối</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSafeZone((s) => !s)}
          aria-pressed={showSafeZone}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
            showSafeZone
              ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Scan className="w-3.5 h-3.5" />
          <span>Hiện Lưới Vùng An Toàn</span>
        </button>

        {activeChannel === 'tiktok' && (
          <>
            <button
              type="button"
              onClick={() => setShowTikTokShopBadge((v) => !v)}
              aria-pressed={showTikTokShopBadge}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                showTikTokShopBadge
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Giỏ hàng TikTok Shop</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTikTokProfileGrid((v) => !v)}
              aria-pressed={showTikTokProfileGrid}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                showTikTokProfileGrid
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Lưới hồ sơ 3:4</span>
            </button>
          </>
        )}
      </div>

      {/* Khung hiển thị mô phỏng */}
      <div
        className={`rounded-2xl border p-3 sm:p-5 transition-colors ${
          isDark ? 'border-slate-800 bg-slate-900/95' : 'border-slate-200 bg-slate-100/80'
        }`}
      >
        {renderPreviewBody()}
      </div>

      {/* Chi tiết kiểm tra hợp lệ cho kênh đang chọn */}
      <div className="space-y-2">
        {validation.issues.length > 0 ? (
          validation.issues.map((issue, idx) => (
            <div
              key={`${issue.code}-${idx}`}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                issue.severity === 'blocking'
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {issue.severity === 'blocking' ? (
                <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              )}
              <span>{issue.message}</span>
            </div>
          ))
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Kênh {meta.shortLabel} đạt chuẩn nội dung, hình ảnh và Vùng An Toàn.
            </span>
            {hasAnyBlocking && (
              <span className="text-[11px] font-semibold text-rose-600">
                (Vẫn còn kênh khác đang có lỗi chặn)
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
