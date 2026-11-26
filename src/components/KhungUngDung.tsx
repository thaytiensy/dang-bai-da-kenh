'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ROLE_LABELS } from '@/lib/constants/plans';
import type { SubscriptionPlan, UsageQuota, User, Workspace, WorkspaceMember } from '@/types/omni';

export interface ThongTinPhien {
  user: User;
  activeWorkspace: Workspace;
  membership: WorkspaceMember;
  plan: SubscriptionPlan;
  quota: UsageQuota;
  workspaces: Workspace[];
}

const DANH_MUC_TRANG = [
  { href: '/xuong-noi-dung', nhan: 'Xưởng nội dung' },
  { href: '/lich-dang', nhan: 'Lịch đăng' },
  { href: '/ket-noi-kenh', nhan: 'Kết nối kênh' },
  { href: '/nhat-ky', nhan: 'Nhật ký' },
  { href: '/doi-ngu-va-goi-cuoc', nhan: 'Đội ngũ & Gói cước' },
];

export default function KhungUngDung({
  tieuDe,
  moTa,
  children,
}: {
  tieuDe: string;
  moTa?: string;
  children: (phien: ThongTinPhien | null, taiLaiPhien: () => Promise<void>) => React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [phien, setPhien] = useState<ThongTinPhien | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState<string | null>(null);

  const taiPhien = useCallback(async () => {
    setDangTai(true);
    setLoi(null);
    try {
      const res = await fetch('/api/v1/auth/me', { cache: 'no-store' });
      if (res.status === 401) {
        setPhien(null);
        return;
      }
      const json = await res.json();
      if (json.ok && json.data) {
        setPhien(json.data as ThongTinPhien);
      } else {
        setLoi(json.error?.message || 'Không thể tải thông tin phiên làm việc.');
      }
    } catch {
      setLoi('Không thể kết nối tới máy chủ.');
    } finally {
      setDangTai(false);
    }
  }, []);

  useEffect(() => {
    void taiPhien();
  }, [taiPhien]);

  async function xuLyChuyenKhongGian(workspaceId: string) {
    try {
      const res = await fetch('/api/v1/workspaces/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      });
      if (res.ok) {
        await taiPhien();
      }
    } catch {
      setLoi('Không thể chuyển không gian làm việc.');
    }
  }

  async function xuLyDungThuNhanh() {
    setDangTai(true);
    setLoi(null);
    try {
      const res = await fetch('/api/v1/auth/demo', { method: 'POST' });
      const json = await res.json();
      if (json.ok) {
        await taiPhien();
      } else {
        setLoi(json.error?.message || 'Không thể mở không gian dùng thử.');
      }
    } catch {
      setLoi('Lỗi kết nối khi mở không gian dùng thử.');
    } finally {
      setDangTai(false);
    }
  }

  async function xuLyDangXuat() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    setPhien(null);
    router.push('/dang-nhap');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/xuong-noi-dung" className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
                ĐB
              </span>
              <div>
                <div className="text-sm font-bold text-slate-900">Đăng Bài Đa Kênh</div>
                <div className="text-[11px] text-slate-500">Nền tảng SaaS đa không gian</div>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {DANH_MUC_TRANG.map((muc) => {
                const dangChon = pathname === muc.href;
                return (
                  <Link
                    key={muc.href}
                    href={muc.href}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      dangChon
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {muc.nhan}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {phien ? (
              <>
                <select
                  aria-label="Chọn không gian làm việc"
                  value={phien.activeWorkspace.id}
                  onChange={(e) => void xuLyChuyenKhongGian(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 shadow-xs focus:border-indigo-500 focus:outline-none"
                >
                  {phien.workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name} ({phien.plan.name})
                    </option>
                  ))}
                </select>
                <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
                  {ROLE_LABELS[phien.membership.role]}
                </span>
                <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700 lg:inline-flex">
                  AI: {phien.quota.aiGenerationsThisMonth}/
                  {phien.quota.aiGenerationsLimit ?? '∞'} · Bài:{' '}
                  {phien.quota.postsScheduledThisMonth}/{phien.quota.postsLimit ?? '∞'}
                </span>
                <button
                  type="button"
                  onClick={() => void xuLyDangXuat()}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/dang-nhap"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/dang-ky"
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {DANH_MUC_TRANG.map((muc) => {
            const dangChon = pathname === muc.href;
            return (
              <Link
                key={muc.href}
                href={muc.href}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium ${
                  dangChon ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {muc.nhan}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{tieuDe}</h1>
          {moTa ? <p className="mt-1 text-sm text-slate-600">{moTa}</p> : null}
        </div>

        {loi ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {loi}
          </div>
        ) : null}

        {dangTai ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Đang tải dữ liệu không gian làm việc...
          </div>
        ) : !phien ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
            <h2 className="text-lg font-semibold text-slate-900">
              Bạn chưa đăng nhập vào không gian làm việc
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Đăng nhập bằng tài khoản của bạn hoặc trải nghiệm ngay 1 chạm với Không gian Dùng thử
              (gói Chuyên nghiệp).
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void xuLyDungThuNhanh()}
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Mở không gian dùng thử 1 chạm
              </button>
              <Link
                href="/dang-nhap"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Đi tới trang đăng nhập
              </Link>
              <Link
                href="/dang-ky"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tạo tài khoản mới
              </Link>
            </div>
          </div>
        ) : (
          children(phien, taiPhien)
        )}
      </main>
    </div>
  );
}
