'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Compass,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  Layers,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Pause,
  PenTool,
  Play,
  PlugZap,
  Plus,
  Radio,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type {
  AppSection,
  CalendarPostJob,
  EnvironmentMode,
  UserAccount,
  Workspace,
  WorkspaceRole,
} from '@/types/saas';
import { PLAN_SPECS } from '@/lib/constants/saas-specs';
import { PLAN_LABELS, ROLE_LABELS } from '@/utils/labels';
import { SECTION_TO_ROUTE } from '@/utils/routes';
import {
  Campus3DViewport,
  type CameraViewMode,
  type LightingMode,
} from '@/components/three/Campus3DViewport';
import { Studio2DCanvas } from '@/components/three/Studio2DCanvas';
import {
  RENDER_MODE_LABELS,
  RENDER_MODE_STORAGE_KEY,
  readRenderEnvironment,
  resolveRenderMode,
  type ResolvedRenderMode,
  type StudioRenderMode,
} from '@/components/three/renderPreferences';
import {
  ROOM_3D_MAP,
  deriveWorldSimulationState,
  type SceneActivityEvent,
  type WorldActionCommand,
} from '@/components/three/worldConfig';

interface AppShellProps {
  user: UserAccount;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  activeSection: AppSection;
  calendarJobs?: CalendarPostJob[];
  sceneEvent?: SceneActivityEvent | null;
  selectedCharId?: string | null;
  onSelectCharId?: (charId: string | null) => void;
  onWorldAction?: (command: WorldActionCommand) => void;
  onSelectSection: (section: AppSection) => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: (name: string) => void;
  onToggleEnvironmentMode: (mode: EnvironmentMode) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const ROLE_STYLES: Record<WorkspaceRole, string> = {
  OWNER: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ADMIN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EDITOR: 'bg-sky-50 text-sky-700 border-sky-200',
  VIEWER: 'bg-slate-100 text-slate-600 border-slate-200',
};

const NAV_ITEMS: {
  id: AppSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'studio', label: 'Xưởng Nội Dung', shortLabel: 'Xưởng', icon: PenTool },
  { id: 'calendar', label: 'Lịch Đăng Bài', shortLabel: 'Lịch', icon: CalendarDays },
  { id: 'channels', label: 'Kết Nối Kênh', shortLabel: 'Kênh', icon: PlugZap },
  { id: 'logs', label: 'Nhật Ký Đăng', shortLabel: 'Nhật ký', icon: FileText },
  { id: 'billing', label: 'Đội Ngũ & Gói Cước', shortLabel: 'Gói', icon: CreditCard },
];

function QuotaRow({
  label,
  used,
  max,
}: {
  label: string;
  used: number;
  max: number | null;
}) {
  const pct = max === null ? 15 : Math.min(100, Math.round((used / max) * 100));
  const isNearLimit = max !== null && pct >= 85;
  const isOver = max !== null && used >= max;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-600 font-medium">{label}</span>
        <span
          className={`tabular-nums font-semibold ${
            isOver ? 'text-rose-600' : isNearLimit ? 'text-amber-600' : 'text-slate-900'
          }`}
        >
          {used} / {max === null ? 'Không giới hạn' : max}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isOver ? 'bg-rose-500' : isNearLimit ? 'bg-amber-500' : 'bg-indigo-600'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export const AppShell: React.FC<AppShellProps> = ({
  user,
  workspaces,
  activeWorkspace,
  activeSection,
  calendarJobs = [],
  sceneEvent = null,
  selectedCharId = null,
  onSelectCharId,
  onWorldAction,
  onSelectSection,
  onSelectWorkspace,
  onCreateWorkspace,
  onToggleEnvironmentMode,
  onLogout,
  children,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');

  // Điều khiển thế giới 3D & Chế độ hiển thị (Tự động / 3D Đầy đủ / 3D Tiết kiệm / Studio 2D)
  const [cameraViewMode, setCameraViewMode] = useState<CameraViewMode>('room');
  const [lightingMode, setLightingMode] = useState<LightingMode>('day');
  const [motionPaused, setMotionPaused] = useState(false);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [renderPreference, setRenderPreference] = useState<StudioRenderMode>('auto');
  const [resolvedRenderMode, setResolvedRenderMode] =
    useState<ResolvedRenderMode>('3d-high');
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        RENDER_MODE_STORAGE_KEY
      ) as StudioRenderMode | null;
      if (
        saved === 'auto' ||
        saved === '3d-high' ||
        saved === '3d-lite' ||
        saved === '2d-classic'
      ) {
        setRenderPreference(saved);
      }
    } catch {
      // Bỏ qua nếu localStorage bị khóa
    }
  }, []);

  useEffect(() => {
    const syncMode = () => {
      const env = readRenderEnvironment();
      const next = resolveRenderMode(renderPreference, env);
      setResolvedRenderMode(next);
      if (!env.webglSupported && renderPreference !== '2d-classic') {
        setFallbackNotice(
          'Trình duyệt hiện tại không bật WebGL nên đã tự động chuyển sang Studio 2D Kinh Điển.'
        );
      }
    };
    syncMode();
    window.addEventListener('resize', syncMode);
    return () => window.removeEventListener('resize', syncMode);
  }, [renderPreference]);

  const handleChangeRenderMode = (nextPref: StudioRenderMode) => {
    setRenderPreference(nextPref);
    setFallbackNotice(null);
    try {
      window.localStorage.setItem(RENDER_MODE_STORAGE_KEY, nextPref);
    } catch {
      // Bỏ qua
    }
  };
  const planSpec = PLAN_SPECS[activeWorkspace.plan];
  const isSandbox = activeWorkspace.environmentMode === 'SANDBOX';
  const canSwitchEnv =
    activeWorkspace.role === 'OWNER' || activeWorkspace.role === 'ADMIN';

  const currentRoomDef = ROOM_3D_MAP[activeSection];
  const simState = useMemo(
    () =>
      deriveWorldSimulationState({
        activeSection,
        workspace: activeWorkspace,
        calendarJobs,
        sceneEvent,
      }),
    [activeSection, activeWorkspace, calendarJobs, sceneEvent]
  );
  const activeRoomChars = useMemo(
    () => simState.characters.filter((c) => c.roomId === activeSection),
    [simState.characters, activeSection]
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    onCreateWorkspace(newWorkspaceName.trim());
    setNewWorkspaceName('');
    setCreateModalOpen(false);
    setSwitcherOpen(false);
  };

  const handleRoomSelect = (sec: AppSection) => {
    onSelectSection(sec);
    setCameraViewMode('room');
    setMobileDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-3.5 gap-3.5">
      <div className="space-y-3">
        {/* Thương hiệu */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-2xs">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900 leading-none">
                Xưởng Đăng Bài 3D
              </p>
              <p className="text-[10px] font-medium text-slate-500 mt-0.5">
                Không Gian Mô Phỏng Thực Tế
              </p>
            </div>
          </div>
          <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
            3D v2
          </span>
        </div>

        {/* Bộ chuyển đổi Cửa hàng / Không gian làm việc */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            aria-expanded={switcherOpen}
            className="w-full rounded-xl border border-slate-200/80 bg-white/80 p-2.5 text-left hover:bg-white transition cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  {activeWorkspace.name}
                </p>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${ROLE_STYLES[activeWorkspace.role]}`}
                  >
                    {ROLE_LABELS[activeWorkspace.role]}
                  </span>
                  <span className="inline-flex items-center rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {PLAN_LABELS[activeWorkspace.plan]}
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                  switcherOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {switcherOpen && (
            <div className="absolute left-0 right-0 z-40 mt-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Chuyển cửa hàng ({workspaces.length})
              </p>
              <div className="max-h-48 overflow-y-auto space-y-0.5">
                {workspaces.map((ws) => {
                  const selected = ws.id === activeWorkspace.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        onSelectWorkspace(ws.id);
                        setSwitcherOpen(false);
                        setMobileDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                        selected
                          ? 'bg-indigo-50 text-indigo-900 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate">{ws.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {PLAN_LABELS[ws.plan]} ·{' '}
                          {ws.environmentMode === 'SANDBOX'
                            ? 'Thử nghiệm'
                            : 'Thực tế'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold ${ROLE_STYLES[ws.role]}`}
                      >
                        {ROLE_LABELS[ws.role]}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-1 border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className="w-full flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tạo cửa hàng mới</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Điều hướng 5 phòng chức năng 3D */}
        <nav className="space-y-1" aria-label="Điều hướng 5 phòng 3D">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const routePath = SECTION_TO_ROUTE[item.id];
            return (
              <a
                key={item.id}
                href={routePath}
                onClick={(e) => {
                  e.preventDefault();
                  handleRoomSelect(item.id);
                }}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Thẻ nhân vật đang làm việc trong phòng 3D hiện tại */}
        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/75 p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-900">
              <Users className="w-3.5 h-3.5 text-indigo-600" />
              Nhân sự trong phòng
            </span>
            <span className="rounded bg-white/80 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">
              Đang trực 3D
            </span>
          </div>
          <div className="space-y-1.5">
            {activeRoomChars.map((ch) => {
              const isSelected = selectedCharId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    onSelectCharId?.(isSelected ? null : ch.id);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full text-left rounded-lg px-2.5 py-1.5 border text-[11px] transition cursor-pointer ${
                    isSelected
                      ? 'bg-white border-indigo-500 ring-2 ring-indigo-400/40 shadow-xs'
                      : 'bg-white/85 border-white hover:border-indigo-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-slate-900">{ch.name}</span>
                    <span className="text-[10px] font-medium text-indigo-600">
                      {ch.roleTitle}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-600 mt-0.5 leading-snug">
                    {ch.statusText}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hạn mức gói cước + Tài khoản */}
      <div className="space-y-2.5">
        <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">
              Hạn mức · {PLAN_LABELS[planSpec.tier]}
            </span>
            <a
              href={SECTION_TO_ROUTE.billing}
              onClick={(e) => {
                e.preventDefault();
                handleRoomSelect('billing');
              }}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              <span>Nâng cấp</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>

          <QuotaRow
            label="Kênh đang dùng"
            used={activeWorkspace.usage.channelsUsed}
            max={planSpec.maxChannels}
          />
          <QuotaRow
            label="Bài hẹn lịch / tháng"
            used={activeWorkspace.usage.postsThisMonth}
            max={planSpec.maxScheduledPostsPerMonth}
          />
          <QuotaRow
            label="Lượt viết tự động / tháng"
            used={activeWorkspace.usage.aiGenerationsThisMonth}
            max={planSpec.maxAiGenerationsPerMonth}
          />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-2.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
              {user.avatarInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-[10px] text-slate-500">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-hidden text-slate-900">
      {/* 1. Thế giới Không Gian 3D (hoặc Studio 2D Kinh Điển khi chế độ nhẹ / dự phòng) */}
      {resolvedRenderMode === '2d-classic' ? (
        <Studio2DCanvas
          activeSection={activeSection}
          workspace={activeWorkspace}
          calendarJobs={calendarJobs}
          sceneEvent={sceneEvent}
          lightingMode={lightingMode}
          selectedCharId={selectedCharId}
          fallbackNotice={fallbackNotice}
          onSelectSection={handleRoomSelect}
          onSelectCharId={onSelectCharId}
          onWorldAction={onWorldAction}
          onRetry3D={() => handleChangeRenderMode('3d-lite')}
        />
      ) : (
        <Campus3DViewport
          activeSection={activeSection}
          workspace={activeWorkspace}
          calendarJobs={calendarJobs}
          sceneEvent={sceneEvent}
          cameraViewMode={cameraViewMode}
          lightingMode={lightingMode}
          motionPaused={motionPaused}
          hudCollapsed={hudCollapsed}
          qualityMode={resolvedRenderMode}
          selectedCharId={selectedCharId}
          onSelectSection={handleRoomSelect}
          onSelectCharId={onSelectCharId}
          onWorldAction={onWorldAction}
          onWebglFallback={(reason) => {
            setFallbackNotice(reason);
            setRenderPreference('2d-classic');
          }}
        />
      )}

      {/* 2. Khung HUD Kính Nổi trên nền 3D */}
      <div className="relative z-20 min-h-screen flex flex-col lg:flex-row pointer-events-none">
        {/* Thanh bên kính mờ trên máy tính */}
        {!hudCollapsed && (
          <aside className="pointer-events-auto hidden lg:block lg:w-68 lg:shrink-0 border-r border-white/50 bg-white/82 backdrop-blur-xl shadow-xl h-screen sticky top-0 overflow-y-auto">
            {sidebarContent}
          </aside>
        )}

        {/* Ngăn kéo di động */}
        {mobileDrawerOpen && (
          <div className="pointer-events-auto fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <aside className="relative z-10 w-76 max-w-[88vw] bg-white/95 backdrop-blur-xl h-full shadow-2xl overflow-y-auto">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Đóng bảng chọn"
                className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Cột nội dung chính + Thanh điều khiển 3D trên đỉnh */}
        <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-3">
          {/* Thanh đầu trang kính nổi + Nút điều khiển Camera & Thế giới 3D */}
          <header className="pointer-events-auto sticky top-0 z-20 mx-2 mt-2 sm:mx-4 sm:mt-3 rounded-2xl border border-white/60 bg-white/85 backdrop-blur-xl shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  aria-label="Mở bảng chọn cửa hàng"
                  className="lg:hidden rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-xs sm:text-sm font-bold text-slate-900">
                      {currentRoomDef.name}
                    </h2>
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      <Shield className="w-3 h-3 text-indigo-600" />
                      {activeWorkspace.name}
                    </span>
                    <span className="hidden xl:inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                      {SECTION_TO_ROUTE[activeSection]}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bộ nút điều khiển Thế Giới 3D + Chế độ Hiển Thị + Sandbox/Live */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700">
                  <Monitor className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <select
                    aria-label="Chế độ hiển thị không gian"
                    value={renderPreference}
                    onChange={(e) =>
                      handleChangeRenderMode(e.target.value as StudioRenderMode)
                    }
                    className="bg-transparent text-[11px] font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="auto">
                      {RENDER_MODE_LABELS.auto} (
                      {resolvedRenderMode === '3d-high'
                        ? '3D Đầy Đủ'
                        : resolvedRenderMode === '3d-lite'
                          ? '3D Tiết Kiệm'
                          : '2D'}
                      )
                    </option>
                    <option value="3d-high">{RENDER_MODE_LABELS['3d-high']}</option>
                    <option value="3d-lite">{RENDER_MODE_LABELS['3d-lite']}</option>
                    <option value="2d-classic">{RENDER_MODE_LABELS['2d-classic']}</option>
                  </select>
                </div>

                {resolvedRenderMode !== '2d-classic' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setCameraViewMode((m) => (m === 'room' ? 'overview' : 'room'))
                      }
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                        cameraViewMode === 'overview'
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>{cameraViewMode === 'overview' ? 'Vào phòng 3D' : 'Toàn cảnh 3D'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMotionPaused((p) => !p)}
                      title={motionPaused ? 'Tiếp tục chuyển động 3D' : 'Tạm dừng chuyển động 3D'}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {motionPaused ? (
                        <Play className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Pause className="w-3.5 h-3.5 text-slate-600" />
                      )}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setLightingMode((l) => (l === 'day' ? 'night' : 'day'))
                  }
                  title="Đổi ánh sáng Ngày / Đêm Studio"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {lightingMode === 'day' ? (
                    <Moon className="w-3.5 h-3.5 text-indigo-600" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span className="hidden md:inline">
                    {lightingMode === 'day' ? 'Tối Studio' : 'Sáng Ban Ngày'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setHudCollapsed((c) => !c)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    hudCollapsed
                      ? 'border-emerald-500 bg-emerald-600 text-white shadow-md'
                      : 'border-slate-200 bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {hudCollapsed ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Mở Bảng Thao Tác</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Ngắm Trọn Không Gian</span>
                    </>
                  )}
                </button>

                <div
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                    isSandbox
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {isSandbox ? (
                    <FlaskConical className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                  )}
                  <span className="hidden sm:inline">
                    {isSandbox ? 'Thử nghiệm' : 'Chạy Thực tế'}
                  </span>
                </div>

                {canSwitchEnv && (
                  <button
                    type="button"
                    onClick={() =>
                      onToggleEnvironmentMode(isSandbox ? 'LIVE' : 'SANDBOX')
                    }
                    className="hidden xl:inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Đổi sang {isSandbox ? 'Thực tế' : 'Thử nghiệm'}
                  </button>
                )}
              </div>
            </div>

            {(isSandbox || activeWorkspace.role === 'VIEWER') && (
              <div
                className={`px-3 sm:px-4 py-1 text-[11px] font-medium flex items-center justify-between gap-2 border-t rounded-b-2xl ${
                  activeWorkspace.role === 'VIEWER'
                    ? 'bg-slate-100/90 border-slate-200 text-slate-700'
                    : 'bg-amber-50/90 border-amber-200/80 text-amber-900'
                }`}
              >
                <span className="truncate">
                  {activeWorkspace.role === 'VIEWER'
                    ? 'Vai trò Người xem: chỉ được quan sát không gian 3D và xem dữ liệu, không thể chỉnh sửa.'
                    : 'Chế độ Thử nghiệm: nhân vật 3D & trạm kênh chạy mô phỏng an toàn, không đẩy lên tài khoản thật.'}
                </span>
                {isSandbox && canSwitchEnv && (
                  <button
                    type="button"
                    onClick={() => onToggleEnvironmentMode('LIVE')}
                    className="xl:hidden shrink-0 font-bold underline cursor-pointer"
                  >
                    Bật Thực tế
                  </button>
                )}
              </div>
            )}
          </header>

          {/* Khung thao tác nghiệp vụ kính mờ nổi (thu gọn được để xem trọn mô hình 3D) */}
          {!hudCollapsed && (
            <main className="pointer-events-auto flex-1 p-2 sm:p-4 lg:p-5 flex justify-end items-start">
              <div className="w-full lg:max-w-[920px] xl:max-w-[1060px] max-h-[calc(100vh-148px)] lg:max-h-[calc(100vh-116px)] overflow-y-auto rounded-3xl border border-white/70 bg-white/88 backdrop-blur-xl p-3 sm:p-4 shadow-2xl">
                {children}
              </div>
            </main>
          )}
        </div>
      </div>

      {/* Thanh điều hướng đáy trên điện thoại (360px) */}
      <nav
        aria-label="Điều hướng nhanh trên điện thoại"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-white/60 bg-white/92 backdrop-blur-xl grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={SECTION_TO_ROUTE[item.id]}
              onClick={(e) => {
                e.preventDefault();
                handleRoomSelect(item.id);
              }}
              className={`flex flex-col items-center justify-center py-2 px-1 text-[10px] font-semibold cursor-pointer ${
                active ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate">{item.shortLabel}</span>
            </a>
          );
        })}
      </nav>

      {/* Hộp thoại tạo Cửa hàng / Không gian mới */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-ws-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 id="create-ws-title" className="text-base font-bold text-slate-900">
                Tạo Cửa Hàng / Không Gian Mới
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Đóng hộp thoại"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Mỗi cửa hàng cô lập hoàn toàn khóa kết nối, hồ sơ thương hiệu, kho hình ảnh và lịch đăng bài riêng biệt.
            </p>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-ws-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tên cửa hàng / thương hiệu
                </label>
                <input
                  id="new-ws-name"
                  type="text"
                  autoFocus
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  placeholder="Ví dụ: Gốm Sứ Bát Tràng Chính Hãng"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={!newWorkspaceName.trim()}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  Tạo cửa hàng (Thử nghiệm)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
