'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Loader2,
  MessageSquare,
  Play,
  Rocket,
  Send,
  Share2,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  AppIndustry,
  AppSpec,
  BotMemberInfo,
  GeneratedApp,
} from '@/core/app-builder/types';
import {
  SYSTEM_BOTS,
  getTotalSystemTokensSaved,
} from '@/core/app-builder/bot-registry';
import { createInitialSpec } from '@/core/app-builder/consultant-engine';
import { generateApplicationSources } from '@/core/app-builder/app-generator';
import { buildCampaignFromGeneratedApp } from '@/core/app-builder/campaign-linker';
import { applyAllSafeReplacements, scanPolicyViolations } from '@/utils/policyGuard';
import type { MediaAsset, Workspace } from '@/types/saas';
import type { StudioDraftPayload } from '@/components/ui/studio/ContentStudioView';

interface AppBuilderWorkspaceProps {
  workspace: Workspace;
  onApplyCampaignToStudio?: (payload: StudioDraftPayload) => void;
  onClose?: () => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

const INDUSTRY_OPTIONS: { id: AppIndustry; label: string; desc: string; icon: string }[] = [
  { id: 'fnb', label: 'Quán Ăn & Tiệm Bánh', desc: 'Thực đơn điện tử, giỏ hàng & đặt món qua Zalo', icon: '🍰' },
  { id: 'ecommerce', label: 'Thời Trang & TikTok Shop', desc: 'Bộ sưu tập, flash sale & mua kèm deal sốc', icon: '👗' },
  { id: 'education', label: 'Học Tập & Luyện Thi', desc: 'Ngân hàng đề thi trắc nghiệm, chấm điểm tức thì', icon: '📚' },
  { id: 'beauty_spa', label: 'Spa & Salon Làm Đẹp', desc: 'Bảng giá dịch vụ, chọn giờ trống & chuyên viên', icon: '💆' },
  { id: 'retail_inventory', label: 'Sổ Bán & Quản Lý Kho', desc: 'Tạo đơn 5 giây, trừ tồn kho & báo cáo doanh thu', icon: '📦' },
  { id: 'custom', label: 'Ứng Dụng Tùy Chỉnh', desc: 'Thiết kế theo bài toán vận hành riêng', icon: '⚡' },
];

async function renderCoverPngBlob(spec: AppSpec): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
  }
  const primary = spec.themeColor || '#4f46e5';
  const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
  grad.addColorStop(0, primary);
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1080);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(72, 72, 936, 936);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('ỨNG DỤNG MỚI · BIGMAN BOT', 120, 180);

  ctx.font = 'bold 58px sans-serif';
  const words = spec.title.split(' ');
  let line = '';
  let y = 320;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 820) {
      ctx.fillText(line, 120, y);
      line = w;
      y += 74;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 120, y);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '32px sans-serif';
  ctx.fillText(spec.targetAudience.slice(0, 56), 120, y + 90);
  ctx.fillText(`CTA: ${spec.demoCta}`, 120, 910);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể xuất ảnh bìa PNG.'));
    }, 'image/png');
  });
}

export const AppBuilderWorkspace: React.FC<AppBuilderWorkspaceProps> = ({
  workspace,
  onApplyCampaignToStudio,
  onClose,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'consult' | 'generator' | 'bots'>('consult');
  const [chatMessages, setChatMessages] = useState<
    { id: string; sender: 'khach' | 'thao' | 'he_thong'; text: string; time: string }[]
  >([
    {
      id: 'm-init',
      sender: 'thao',
      text: 'Dạ em chào anh! Em là Thảo — Chuyên viên Tư vấn & Tiếp nhận Yêu cầu của Bigman Bot. Anh đang muốn làm app phục vụ ngành nghề nào, hoặc đã có ý tưởng tính năng cụ thể nào chưa ạ? Anh có thể chọn nhanh một mẫu ngành nghề bên dưới hoặc nhắn trực tiếp cho em nhé!',
      time: 'Vừa xong',
    },
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [consultBusy, setConsultBusy] = useState(false);
  const [buildBusy, setBuildBusy] = useState(false);
  const [activeBotBusy, setActiveBotBusy] = useState<string | null>(null);
  const [currentSpec, setCurrentSpec] = useState<AppSpec>(() => createInitialSpec('fnb'));
  const [generatedApp, setGeneratedApp] = useState<GeneratedApp | null>(() =>
    generateApplicationSources(createInitialSpec('fnb'), workspace.id)
  );
  const [savedApps, setSavedApps] = useState<GeneratedApp[]>([]);
  const [fleetBots, setFleetBots] = useState<BotMemberInfo[]>(SYSTEM_BOTS);
  const [fleetStats, setFleetStats] = useState(() => getTotalSystemTokensSaved(SYSTEM_BOTS));
  const [generatedBannerMedia, setGeneratedBannerMedia] = useState<MediaAsset | null>(null);
  const [viewCodeMode, setViewCodeMode] = useState<'preview' | 'html' | 'react'>('preview');
  const [copiedCode, setCopiedCode] = useState(false);
  const consultInputRef = useRef<HTMLInputElement | null>(null);

  const loadPersistedState = useCallback(async () => {
    try {
      const [botsRes, appsRes] = await Promise.all([
        fetch('/api/v1/bots', {
          headers: { 'x-workspace-id': workspace.id },
          credentials: 'include',
        }),
        fetch('/api/v1/app-builder/generate', {
          headers: { 'x-workspace-id': workspace.id },
          credentials: 'include',
        }),
      ]);

      if (botsRes.ok) {
        const botsJson = await botsRes.json();
        if (botsJson?.ok && Array.isArray(botsJson.data?.bots)) {
          setFleetBots(botsJson.data.bots);
          if (botsJson.data?.stats) setFleetStats(botsJson.data.stats);
        }
      }

      if (appsRes.ok) {
        const appsJson = await appsRes.json();
        if (appsJson?.ok && Array.isArray(appsJson.data?.apps)) {
          const apps = appsJson.data.apps as GeneratedApp[];
          setSavedApps(apps);
          if (apps.length > 0) {
            setGeneratedApp(apps[0]!);
            setCurrentSpec(apps[0]!.spec);
          }
        }
      }
    } catch {
      // Giữ trạng thái cục bộ nếu mất kết nối
    }
  }, [workspace.id]);

  useEffect(() => {
    void loadPersistedState();
  }, [loadPersistedState]);

  const persistGeneratedAppToDb = useCallback(
    async (spec: AppSpec): Promise<GeneratedApp | null> => {
      setBuildBusy(true);
      try {
        const res = await fetch('/api/v1/app-builder/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-workspace-id': workspace.id,
          },
          credentials: 'include',
          body: JSON.stringify({ spec }),
        });
        const json = await res.json();
        if (!res.ok || !json?.ok || !json?.data) {
          onToast(json?.error?.message || 'Không thể sinh và lưu ứng dụng xuống máy chủ.', 'error');
          return null;
        }
        const saved = json.data as GeneratedApp;
        setGeneratedApp(saved);
        setSavedApps((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
        void loadPersistedState();
        return saved;
      } catch {
        onToast('Lỗi kết nối khi lưu ứng dụng vào cơ sở dữ liệu.', 'error');
        return null;
      } finally {
        setBuildBusy(false);
      }
    },
    [workspace.id, loadPersistedState, onToast]
  );

  const handleSelectIndustry = async (ind: AppIndustry) => {
    const nextSpec = createInitialSpec(ind);
    setCurrentSpec(nextSpec);
    const saved = await persistGeneratedAppToDb(nextSpec);
    if (!saved) {
      setGeneratedApp(generateApplicationSources(nextSpec, workspace.id));
    }
    setChatMessages((prev) => [
      ...prev,
      {
        id: `usr-${Date.now()}`,
        sender: 'khach',
        text: `Tôi muốn làm app thuộc mảng ${INDUSTRY_OPTIONS.find((x) => x.id === ind)?.label}`,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      },
      {
        id: `thao-${Date.now()}`,
        sender: 'thao',
        text: `Dạ tuyệt vời! Em đã nạp cấu trúc chuẩn ngành cho "${nextSpec.title}" và lưu bản dựng vào cơ sở dữ liệu Postgres của cửa hàng. Anh có thể xem ngay bên tab "2. Thuật Viết App Thật" hoặc đẩy bài quảng bá sang Xưởng Nội Dung ạ!`,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    onToast(`Đã tạo và lưu đặc tả ngành ${ind.toUpperCase()} thành công!`, 'success');
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMsg.trim() || consultBusy) return;

    const userText = inputMsg.trim();
    setInputMsg('');
    const newChat = [
      ...chatMessages,
      {
        id: `usr-${Date.now()}`,
        sender: 'khach' as const,
        text: userText,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    setChatMessages(newChat);
    setConsultBusy(true);

    try {
      const res = await fetch('/api/v1/app-builder/consult', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': workspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          text: userText,
          spec: currentSpec,
          historyCount: newChat.length,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        onToast(json?.error?.message || 'Không thể gọi Thảo tư vấn.', 'error');
        return;
      }

      const data = json.data as {
        message: { id: string; text: string; timestamp: string };
        updatedSpec: AppSpec;
        isReadyToBuild: boolean;
      };
      setCurrentSpec(data.updatedSpec);
      setChatMessages((prev) => [
        ...prev,
        {
          id: data.message.id,
          sender: 'thao',
          text: data.message.text,
          time: data.message.timestamp,
        },
      ]);

      if (data.isReadyToBuild) {
        await persistGeneratedAppToDb(data.updatedSpec);
      }
    } catch {
      onToast('Lỗi kết nối tới dịch vụ tư vấn App.', 'error');
    } finally {
      setConsultBusy(false);
    }
  };

  const handleBuildAppFromSpec = async () => {
    const saved = await persistGeneratedAppToDb(currentSpec);
    if (saved) {
      setActiveTab('generator');
      onToast(`Kỹ sư Thuật đã sinh mã nguồn và lưu "${currentSpec.title}" vào Postgres!`, 'success');
    }
  };

  const handleDeleteSavedApp = async (appId: string) => {
    try {
      const res = await fetch(`/api/v1/app-builder/generate?id=${encodeURIComponent(appId)}`, {
        method: 'DELETE',
        headers: { 'x-workspace-id': workspace.id },
        credentials: 'include',
      });
      if (!res.ok) {
        onToast('Không thể xóa ứng dụng đã lưu.', 'error');
        return;
      }
      setSavedApps((prev) => prev.filter((a) => a.id !== appId));
      onToast('Đã xóa ứng dụng khỏi cơ sở dữ liệu.', 'info');
      void loadPersistedState();
    } catch {
      onToast('Lỗi kết nối khi xóa ứng dụng.', 'error');
    }
  };

  const handlePromoteToChannels = async (customMedia?: MediaAsset | null) => {
    if (!generatedApp) return;
    try {
      const res = await fetch('/api/v1/app-builder/promote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': workspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({ app: generatedApp, workspace }),
      });
      const json = await res.json();
      const campaign =
        res.ok && json?.ok && json?.data
          ? json.data
          : buildCampaignFromGeneratedApp(generatedApp, workspace, customMedia ?? generatedBannerMedia);

      if (onApplyCampaignToStudio) {
        onApplyCampaignToStudio({
          postId: null,
          title: campaign.title,
          sourceContent: campaign.sourceContent,
          cta: campaign.cta,
          tone: campaign.tone,
          policyMode: campaign.policyMode,
          media: customMedia ?? generatedBannerMedia ?? campaign.media,
          variants: campaign.variants,
        });
        onToast('Đã nạp bài viết, kịch bản 6 kênh và media vào Xưởng Nội Dung!', 'success');
        if (onClose) onClose();
      }
    } catch {
      onToast('Lỗi khi tạo chiến dịch quảng bá đa kênh.', 'error');
    }
  };

  const handleBotQuickAction = async (bot: BotMemberInfo) => {
    setActiveBotBusy(bot.id);
    try {
      if (bot.id === 'thao') {
        setActiveTab('consult');
        setTimeout(() => consultInputRef.current?.focus(), 50);
        return;
      }
      if (bot.id === 'thuat') {
        await handleBuildAppFromSpec();
        return;
      }
      if (bot.id === 'phong' || bot.id === 'trang') {
        await handlePromoteToChannels();
        return;
      }
      if (bot.id === 'minh') {
        await loadPersistedState();
        onToast(
          `Minh đã đồng bộ số liệu thật từ Postgres: ${fleetStats.totalTokensSaved.toLocaleString('vi-VN')} token đã tối ưu.`,
          'success'
        );
        return;
      }
      if (bot.id === 'nam') {
        const textToScan = [
          currentSpec.title,
          currentSpec.coreGoal,
          currentSpec.demoCta,
          ...currentSpec.features.map((f) => `${f.name}: ${f.description}`),
        ].join('\n');
        const violations = scanPolicyViolations(textToScan, 'strict_ecommerce');
        if (violations.length === 0) {
          onToast(
            `Nam đã rà soát toàn bộ đặc tả "${currentSpec.title}": 0 từ cấm vi phạm chính sách.`,
            'success'
          );
          return;
        }
        const cleanedSpec: AppSpec = {
          ...currentSpec,
          title: applyAllSafeReplacements(currentSpec.title, violations),
          coreGoal: applyAllSafeReplacements(currentSpec.coreGoal, violations),
          demoCta: applyAllSafeReplacements(currentSpec.demoCta, violations),
          features: currentSpec.features.map((f) => ({
            ...f,
            name: applyAllSafeReplacements(f.name, violations),
            description: applyAllSafeReplacements(f.description, violations),
          })),
        };
        setCurrentSpec(cleanedSpec);
        onToast(
          `Nam đã phát hiện và thay thế an toàn ${violations.length} từ khóa nhạy cảm trong đặc tả.`,
          'success'
        );
        return;
      }
      if (bot.id === 'ngoc') {
        const pngBlob = await renderCoverPngBlob(currentSpec);
        const file = new File([pngBlob], `${currentSpec.slug || 'anh-bia'}-cover.png`, {
          type: 'image/png',
        });
        const formData = new FormData();
        formData.append('file', file);
        formData.append('cropMode', 'smart_focus');
        formData.append('width', '1080');
        formData.append('height', '1080');

        const uploadRes = await fetch('/api/v1/media/upload', {
          method: 'POST',
          headers: { 'x-workspace-id': workspace.id },
          credentials: 'include',
          body: formData,
        });
        const uploadJson = await uploadRes.json();
        if (!uploadRes.ok || !uploadJson?.ok) {
          onToast(
            uploadJson?.error?.message || 'Ngọc chưa thể tải ảnh bìa lên Vercel Blob.',
            'error'
          );
          return;
        }
        const nextMedia: MediaAsset = {
          id: uploadJson.data.assetId as string,
          name: file.name,
          kind: 'image',
          url: uploadJson.data.publicUrl as string,
          previewUrl: uploadJson.data.publicUrl as string,
          width: 1080,
          height: 1080,
          aspectLabel: '1:1',
          cropMode: 'smart_focus',
          manualFocusX: 50,
          manualFocusY: 50,
          coverApplied: true,
          watermarkApplied: true,
        };
        setGeneratedBannerMedia(nextMedia);
        await handlePromoteToChannels(nextMedia);
      }
    } finally {
      setActiveBotBusy(null);
    }
  };

  const handleDownloadAppHtml = () => {
    if (!generatedApp) return;
    const blob = new Blob([generatedApp.htmlSource], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentSpec.slug}-live.html`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Đã tải về tệp mã nguồn ${currentSpec.slug}-live.html thành công!`);
  };

  const handleCopyCode = () => {
    if (!generatedApp) return;
    const code = viewCodeMode === 'react' ? generatedApp.reactSource : generatedApp.htmlSource;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    onToast('Đã sao chép mã nguồn vào bộ nhớ tạm!');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl overflow-hidden flex flex-col h-full max-h-[90vh]">
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-indigo-900/50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold">
            <Zap className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-wider uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                Token Optimizer Active
              </span>
              <span className="text-sm font-bold text-slate-100">
                Xưởng Tạo App & Biệt Đội Bot Tự Hành
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Đã tối ưu thực tế{' '}
              <strong className="text-emerald-400">
                {fleetStats.totalTokensSaved.toLocaleString('vi-VN')} tokens
              </strong>{' '}
              ({fleetStats.averageSavingsPercent}%) · {savedApps.length} app đã lưu DB
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-xl border border-slate-700">
          <button
            onClick={() => setActiveTab('consult')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'consult'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            1. Thảo Tư Vấn
          </button>
          <button
            onClick={() => setActiveTab('generator')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'generator'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            2. Thuật Viết App Thật
          </button>
          <button
            onClick={() => setActiveTab('bots')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'bots'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            3. 7 Bot Chuyên Trách
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50/50">
        {activeTab === 'consult' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
            <div className="lg:col-span-7 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-xs h-[560px]">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-pink-100 text-pink-700 font-black text-xs flex items-center justify-center border border-pink-200">
                    T
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-tight">
                      Thảo — Chuyên Viên Tư Vấn App
                    </h3>
                    <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />{' '}
                      Sẵn sàng tiếp nhận
                    </span>
                  </div>
                </div>
                <span className="text-xs text-slate-400 bg-slate-100 px-2.5 py-1 rounded-md">
                  API Tư vấn thời gian thực
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/30">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'khach' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-xs ${
                        msg.sender === 'khach'
                          ? 'bg-indigo-600 text-white rounded-tr-none'
                          : 'bg-white text-slate-800 border border-slate-200/90 rounded-tl-none whitespace-pre-line'
                      }`}
                    >
                      {msg.text}
                      <div
                        className={`text-[10px] mt-1 text-right ${
                          msg.sender === 'khach' ? 'text-indigo-200' : 'text-slate-400'
                        }`}
                      >
                        {msg.time}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-4 py-2 bg-slate-100/70 border-t border-slate-200/70 flex items-center gap-1.5 overflow-x-auto text-xs">
                <span className="text-slate-500 font-semibold shrink-0 text-[11px]">Mẫu nhanh:</span>
                {INDUSTRY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => void handleSelectIndustry(opt.id)}
                    className="shrink-0 px-2.5 py-1 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg text-slate-700 text-xs font-medium transition-all"
                  >
                    {opt.icon} {opt.label}
                  </button>
                ))}
              </div>

              <form onSubmit={(e) => void handleSendMessage(e)} className="p-3 bg-white border-t border-slate-200 flex gap-2">
                <input
                  ref={consultInputRef}
                  type="text"
                  value={inputMsg}
                  onChange={(e) => setInputMsg(e.target.value)}
                  placeholder="Nhập yêu cầu app (VD: Tôi muốn làm app bán đồ ăn vặt có menu và ship)..."
                  className="flex-1 text-xs border border-slate-300 rounded-xl px-3.5 py-2.5 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={consultBusy}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
                >
                  {consultBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Gửi
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-xs p-5 justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                  <div>
                    <span className="text-[11px] font-black uppercase text-indigo-600 tracking-wider">
                      Đặc Tả Kỹ Thuật
                    </span>
                    <h4 className="text-base font-bold text-slate-900">{currentSpec.title}</h4>
                  </div>
                  <span
                    className="w-4 h-4 rounded-full border border-slate-300"
                    style={{ backgroundColor: currentSpec.themeColor }}
                    title="Màu thương hiệu"
                  />
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-slate-500 font-semibold">Tệp khách hàng:</span>
                    <p className="text-slate-800 mt-0.5">{currentSpec.targetAudience}</p>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Mục tiêu giải quyết:</span>
                    <p className="text-slate-800 mt-0.5">{currentSpec.coreGoal}</p>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Tính năng cốt lõi:</span>
                    <div className="mt-1 space-y-1.5">
                      {currentSpec.features.map((f) => (
                        <div key={f.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-slate-900">{f.name}:</span>{' '}
                            <span className="text-slate-600 text-[11px]">{f.description}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <button
                  onClick={() => void handleBuildAppFromSpec()}
                  disabled={buildBusy}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  {buildBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                  Chốt Spec & Lưu App Vào Cơ Sở Dữ Liệu
                </button>
                <p className="text-center text-[11px] text-slate-400">
                  Mã nguồn sinh ra được lưu vào bảng `generated_apps` trên Postgres và sẵn sàng quảng bá 6 kênh.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'generator' && generatedApp && (
          <div className="space-y-4">
            {savedApps.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-[11px] font-bold text-slate-500 shrink-0">
                  Đã lưu DB ({savedApps.length}):
                </span>
                {savedApps.map((app) => (
                  <div
                    key={app.id}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs shrink-0 ${
                      generatedApp.id === app.id
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-800 font-bold'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedApp(app);
                        setCurrentSpec(app.spec);
                      }}
                      className="cursor-pointer"
                    >
                      {app.spec.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSavedApp(app.id)}
                      aria-label={`Xóa app ${app.spec.title}`}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900">{currentSpec.title}</span>
                <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md">
                  Đã Dựng Xong Live
                </span>
                <span className="text-xs text-slate-500">
                  (Tiết kiệm {generatedApp.tokenStats.savingsPercent}% token)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
                  <button
                    onClick={() => setViewCodeMode('preview')}
                    className={`px-3 py-1 rounded-md font-bold transition-all ${
                      viewCodeMode === 'preview' ? 'bg-white shadow-xs text-indigo-700' : 'text-slate-600'
                    }`}
                  >
                    Xem Trực Tiếp (Sandbox)
                  </button>
                  <button
                    onClick={() => setViewCodeMode('html')}
                    className={`px-3 py-1 rounded-md font-bold transition-all ${
                      viewCodeMode === 'html' ? 'bg-white shadow-xs text-indigo-700' : 'text-slate-600'
                    }`}
                  >
                    Mã HTML5 Thật
                  </button>
                  <button
                    onClick={() => setViewCodeMode('react')}
                    className={`px-3 py-1 rounded-md font-bold transition-all ${
                      viewCodeMode === 'react' ? 'bg-white shadow-xs text-indigo-700' : 'text-slate-600'
                    }`}
                  >
                    React Component
                  </button>
                </div>

                <button
                  onClick={handleCopyCode}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedCode ? 'Đã sao chép' : 'Sao chép mã'}
                </button>

                <button
                  onClick={handleDownloadAppHtml}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải File .HTML
                </button>

                <button
                  onClick={() => void handlePromoteToChannels()}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Tự Động Đăng Bài Quảng Bá Lên 6 Kênh
                </button>
              </div>
            </div>

            {viewCodeMode === 'preview' ? (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs h-[520px]">
                <iframe
                  src={generatedApp.previewUrl}
                  title="App Live Sandbox Preview"
                  className="w-full h-full border-0"
                  sandbox="allow-scripts allow-modals allow-same-origin"
                />
              </div>
            ) : (
              <div className="bg-slate-900 text-slate-200 rounded-2xl p-4 font-mono text-xs overflow-x-auto h-[520px] border border-slate-800">
                <pre>{viewCodeMode === 'react' ? generatedApp.reactSource : generatedApp.htmlSource}</pre>
              </div>
            )}
          </div>
        )}

        {activeTab === 'bots' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Biệt Đội 7 Bot Chuyên Trách — Bigman Bot
                </h3>
                <p className="text-xs text-slate-500">
                  Số liệu thật từ cơ sở dữ liệu cửa hàng & mỗi bot thực thi tác vụ đầu-cuối thật
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-xs text-slate-500">Tổng token tối ưu thực tế:</div>
                  <div className="text-base font-black text-emerald-600">
                    {fleetStats.totalTokensSaved.toLocaleString('vi-VN')} tokens
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {fleetBots.map((bot) => (
                <div
                  key={bot.id}
                  className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs hover:border-indigo-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-xs"
                          style={{ backgroundColor: bot.accentColor }}
                        >
                          {bot.avatarInitials}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm leading-tight">{bot.name}</h4>
                          <span className="text-[11px] text-slate-500">{bot.department}</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {bot.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 my-2 leading-relaxed">{bot.mission}</p>

                    <div className="grid grid-cols-2 gap-2 text-[11px] p-2 rounded-lg bg-slate-50 border border-slate-100 my-2">
                      <div>
                        <span className="text-slate-400">Đã xong:</span>{' '}
                        <strong className="text-slate-700">{bot.tasksCompleted} tác vụ</strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Tiết kiệm:</span>{' '}
                        <strong className="text-emerald-600">+{bot.tokensSaved.toLocaleString('vi-VN')} tok</strong>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => void handleBotQuickAction(bot)}
                    disabled={activeBotBusy === bot.id}
                    className="w-full mt-2 text-xs font-bold py-1.5 px-3 rounded-lg border border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300 transition-all text-slate-700 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {activeBotBusy === bot.id ? (
                      <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
                    ) : (
                      <Play className="w-3 h-3 text-indigo-600" />
                    )}
                    {bot.quickActionLabel}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
