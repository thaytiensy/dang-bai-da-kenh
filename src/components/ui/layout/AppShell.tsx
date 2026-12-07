'use client';

import React, { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  CreditCard,
  FileText,
  FlaskConical,
  Layers,
  LogOut,
  Menu,
  Package,
  PenTool,
  PlugZap,
  Plus,
  Radio,
  Shield,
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

interface AppShellProps {
  user: UserAccount;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  activeSection: AppSection;
  calendarJobs?: CalendarPostJob[];
  sceneEvent?: unknown;
  selectedCharId?: string | null;
  onSelectCharId?: (charId: string | null) => void;
  onWorldAction?: (command: never) => void;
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
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'studio',
    label: 'Xưởng Nội Dung',
    shortLabel: 'Xưởng',
    subtitle: 'Soạn bài PR/Review, A/B Hook & Tối ưu 6 kênh',
    icon: PenTool,
  },
  {
    id: 'products',
    label: 'Sản Phẩm & Chiến Dịch',
    shortLabel: 'Sản phẩm',
    subtitle: 'Kho SP, Chiến dịch, Trang đích & Link UTM',
    icon: Package,
  },
  {
    id: 'calendar',
    label: 'Lịch Đăng Bài',
    shortLabel: 'Lịch',
    subtitle: 'Lịch tháng trực quan & Hàng đợi đa kênh',
    icon: CalendarDays,
  },
  {
    id: 'analytics',
    label: 'Hiệu Quả & Chỉ Số',
    shortLabel: 'Hiệu quả',
    subtitle: 'Click UTM, Trang đích & Đồng bộ OAuth thật',
    icon: BarChart3,
  },
  {
    id: 'channels',
    label: 'Kết Nối Kênh',
    shortLabel: 'Kênh',
    subtitle: '6 Kênh MXH, Brand Kit & API nâng cao',
    icon: PlugZap,
  },
  {
    id: 'logs',
    label: 'Nhật Ký Đăng',
    shortLabel: 'Nhật ký',
    subtitle: 'Theo dõi trạng thái & Thử lại kênh lỗi',
    icon: FileText,
  },
  {
    id: 'billing',
    label: 'Đội Ngũ & Gói Cước',
    shortLabel: 'Gói',
    subtitle: 'Thành viên, Hạn mức & Gói dùng chung AI',
    icon: CreditCard,
  },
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

  const planSpec = PLAN_SPECS[activeWorkspace.plan];
  const isSandbox = activeWorkspace.environmentMode === 'SANDBOX';
  const canSwitchEnv =
    activeWorkspace.role === 'OWNER' || activeWorkspace.role === 'ADMIN';
  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0]!;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    onCreateWorkspace(newWorkspaceName.trim());
    setNewWorkspaceName('');
    setCreateModalOpen(false);
    setSwitcherOpen(false);
  };

  const handleNavSelect = (sec: AppSection) => {
    onSelectSection(sec);
    setMobileDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4 gap-4">
      <div className="space-y-4">
        {/* Thương hiệu */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight text-slate-900 leading-none">
                Đăng Bài Đa Kênh
              </p>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                PR · Marketing · Review SP
              </p>
            </div>
          </div>
          <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
            v2
          </span>
        </div>

        {/* Bộ chuyển đổi Cửa hàng */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            aria-expanded={switcherOpen}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:bg-white transition cursor-pointer"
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
                          {ws.environmentMode === 'SANDBOX' ? 'Thử nghiệm' : 'Thực tế'}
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

        {/* Điều hướng chính */}
        <nav className="space-y-1" aria-label="Điều hướng chính">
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
                  handleNavSelect(item.id);
                }}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      {/* Chân thanh bên: Hạn mức gói dùng chung + Tài khoản */}
      <div className="space-y-3 border-t border-slate-200 pt-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800">
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              Hạn mức gói {PLAN_LABELS[activeWorkspace.plan]}
            </span>
            <button
              type="button"
              onClick={() => handleNavSelect('billing')}
              className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
            >
              Nâng cấp
            </button>
          </div>
          <QuotaRow
            label="Kênh đã nối"
            used={activeWorkspace.usage.channelsUsed}
            max={planSpec.maxChannels}
          />
          <QuotaRow
            label="Bài hẹn lịch tháng"
            used={activeWorkspace.usage.postsThisMonth}
            max={planSpec.maxScheduledPostsPerMonth}
          />
          <QuotaRow
            label="Lượt AI & Trợ lý"
            used={activeWorkspace.usage.aiGenerationsThisMonth}
            max={planSpec.maxAiGenerationsPerMonth}
          />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
              {user.avatarInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
              <p className="truncate text-[10px] text-slate-500">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Đăng xuất"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar cố định trên Desktop */}
      <aside className="hidden lg:block w-[264px] shrink-0 border-r border-slate-200 bg-white sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Ngăn kéo di động */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full overflow-y-auto shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Đóng trình đơn"
              className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Khung làm việc chính sạch sẽ, thoáng đãng */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 lg:pb-6">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Mở trình đơn"
                className="lg:hidden rounded-xl border border-slate-200 bg-white p-2 text-slate-700"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm sm:text-base font-extrabold text-slate-900">
                    {currentNav.label}
                  </h2>
                  <span className="hidden md:inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                    {SECTION_TO_ROUTE[activeSection]}
                  </span>
                </div>
                <p className="hidden sm:block truncate text-[11px] text-slate-500">
                  {currentNav.subtitle} · <strong>{activeWorkspace.name}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
                <span>{isSandbox ? 'Thử nghiệm' : 'Chạy Thực tế'}</span>
              </div>

              {canSwitchEnv && (
                <button
                  type="button"
                  onClick={() =>
                    onToggleEnvironmentMode(isSandbox ? 'LIVE' : 'SANDBOX')
                  }
                  className="hidden sm:inline-flex items-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Đổi sang {isSandbox ? 'Thực tế' : 'Thử nghiệm'}
                </button>
              )}
            </div>
          </div>

          {(isSandbox || activeWorkspace.role === 'VIEWER') && (
            <div
              className={`border-t px-3 sm:px-6 py-1 text-[11px] font-medium flex items-center justify-between gap-2 ${
                activeWorkspace.role === 'VIEWER'
                  ? 'bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-amber-50/90 border-amber-200/80 text-amber-900'
              }`}
            >
              <span className="truncate">
                {activeWorkspace.role === 'VIEWER'
                  ? 'Vai trò Người xem: chỉ được xem dữ liệu, không thể chỉnh sửa hoặc đăng bài.'
                  : 'Chế độ Thử nghiệm đang bật: đăng bài kiểm tra an toàn, không đẩy lên tài khoản thật.'}
              </span>
              {isSandbox && canSwitchEnv && (
                <button
                  type="button"
                  onClick={() => onToggleEnvironmentMode('LIVE')}
                  className="sm:hidden shrink-0 font-bold underline cursor-pointer"
                >
                  Bật Thực tế
                </button>
              )}
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-3 sm:px-6 py-4 sm:py-5">
          {children}
        </main>
      </div>

      {/* Thanh điều hướng đáy trên điện thoại */}
      <nav
        aria-label="Điều hướng nhanh trên điện thoại"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-slate-200 bg-white/95 backdrop-blur-md grid grid-cols-5"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={SECTION_TO_ROUTE[item.id]}
              onClick={(e) => {
                e.preventDefault();
                handleNavSelect(item.id);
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

      {/* Hộp thoại tạo Cửa hàng mới */}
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
              Mỗi cửa hàng cô lập hoàn toàn khóa kết nối, kho sản phẩm, hồ sơ thương hiệu và lịch đăng bài riêng biệt.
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
                  Tạo cửa hàng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
