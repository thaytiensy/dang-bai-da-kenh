'use client';

import React, { useMemo, useState } from 'react';
import { Sparkles, CheckCircle2, AlertTriangle, Scissors, Timer, Wand2 } from 'lucide-react';
import {
  analyzeCaptionFold,
  analyzeHumanizer,
  estimateVideoBeats,
  scoreHook,
} from '@/core/ai/content-quality';

interface ContentQualityLabProps {
  title: string;
  content: string;
  cta: string;
  isViewer: boolean;
  onApplyHumanized: (cleanTitle: string, cleanContent: string, cleanCta: string) => void;
}

export function ContentQualityLab({
  title,
  content,
  cta,
  isViewer,
  onApplyHumanized,
}: ContentQualityLabProps) {
  const [targetSeconds, setTargetSeconds] = useState<30 | 45 | 60>(30);
  const [showBeats, setShowBeats] = useState(false);

  const hookResult = useMemo(() => scoreHook(title), [title]);
  const combinedText = useMemo(
    () => [title, content, cta].filter(Boolean).join('\n'),
    [title, content, cta]
  );
  const humanResult = useMemo(() => analyzeHumanizer(combinedText), [combinedText]);
  const foldResult = useMemo(() => analyzeCaptionFold(`${title} ${content}`, 125), [title, content]);
  const beatsResult = useMemo(
    () => estimateVideoBeats(combinedText, targetSeconds),
    [combinedText, targetSeconds]
  );

  const handleOneClickHumanize = () => {
    const cleanTitle = analyzeHumanizer(title).cleanedText;
    const cleanContent = analyzeHumanizer(content).cleanedText;
    const cleanCta = analyzeHumanizer(cta).cleanedText;
    onApplyHumanized(cleanTitle, cleanContent, cleanCta);
  };

  return (
    <section className="rounded-2xl border border-slate-800/15 bg-white overflow-hidden shadow-sm">
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-amber-500 text-white shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Creator Quality Lab · Chấm Hook · Khử Mùi AI · Vạch Cắt 125 ký tự
            </h3>
            <p className="text-[11px] text-slate-300">
              Chuẩn quy trình kiểm duyệt trước khi xuất bản đa kênh
            </p>
          </div>
        </div>
        {!isViewer && humanResult.issues.length > 0 && (
          <button
            type="button"
            onClick={handleOneClickHumanize}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-rose-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Khử mùi AI (1 chạm)</span>
          </button>
        )}
      </div>

      <div className="p-4 sm:p-5 space-y-4 bg-slate-50/40">

      {/* 3 thẻ điểm tổng quan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Hook Score */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">Điểm Hook 3s đầu</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                hookResult.grade === 'STRONG'
                  ? 'bg-emerald-100 text-emerald-800'
                  : hookResult.grade === 'OK'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
              }`}
            >
              {hookResult.score}/100 · {hookResult.label}
            </span>
          </div>
          <p className="text-xs font-bold text-slate-800">{hookResult.formula}</p>
          <p className="text-[11px] text-slate-500 line-clamp-2">
            {hookResult.reasons[0] ?? 'Đủ tiêu chuẩn mở bài'}
          </p>
        </div>

        {/* Humanizer Score */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">Độ tự nhiên (Khử AI)</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                humanResult.score >= 82
                  ? 'bg-emerald-100 text-emerald-800'
                  : humanResult.score >= 60
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
              }`}
            >
              {humanResult.score}/100 · {humanResult.grade}
            </span>
          </div>
          {humanResult.issues.length === 0 ? (
            <p className="text-xs text-emerald-700 font-medium flex items-center gap-1 pt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Văn phong tự nhiên, không dính từ sáo rỗng AI.</span>
            </p>
          ) : (
            <p className="text-[11px] text-amber-800 flex items-start gap-1 pt-0.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>{humanResult.issues[0]}</span>
            </p>
          )}
        </div>

        {/* Video Beats */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">Thời lượng đọc Video</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                beatsResult.status === 'Vừa nhịp'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              ~{beatsResult.estimatedSeconds}s · {beatsResult.status}
            </span>
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-slate-600">{beatsResult.wordCount} từ</span>
            <button
              type="button"
              onClick={() => setShowBeats((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              <Timer className="w-3 h-3" />
              <span>{showBeats ? 'Ẩn nhịp đọc' : 'Xem nhịp đọc'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Vạch cắt 125 ký tự ("... Xem thêm") */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
            <Scissors className="w-3.5 h-3.5 text-indigo-600" />
            <span>Vạch cắt 125 ký tự đầu tiên (trước nút &quot;... Xem thêm&quot; trên Feed)</span>
          </span>
          <span className="text-[10px] font-semibold text-slate-500">
            {foldResult.charCount} ký tự
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-900 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
          <span>{foldResult.visibleBeforeFold}</span>
          {foldResult.isTruncated && (
            <>
              <span className="mx-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                ... Xem thêm
              </span>
              <span className="text-slate-400">{foldResult.hiddenAfterFold.slice(0, 90)}{foldResult.hiddenAfterFold.length > 90 ? '…' : ''}</span>
            </>
          )}
        </p>
      </div>

      {/* Nhịp đọc Video (Beat Sheet) */}
      {showBeats && (
        <div className="rounded-xl border border-indigo-100 bg-white p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              Bảng nhịp đọc kịch bản Video (mục tiêu {targetSeconds} giây)
            </span>
            <div className="flex items-center gap-1">
              {([30, 45, 60] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setTargetSeconds(sec)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                    targetSeconds === sec
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            {beatsResult.beats.map((b, i) => (
              <div
                key={i}
                className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-xs"
              >
                <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800 tabular-nums">
                  {b.range}
                </span>
                <span className="shrink-0 font-semibold text-slate-700">{b.label}:</span>
                <span className="text-slate-600">{b.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
