'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function ManHinhDangNhap() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [dangXuLy, setDangXuLy] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  async function xuLyDangNhap(e: React.FormEvent) {
    e.preventDefault();
    setDangXuLy(true);
    setLoi(null);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: matKhau }),
      });
      const json = await res.json();
      if (!json.ok) {
        setLoi(json.error?.message || 'Đăng nhập không thành công.');
        return;
      }
      router.push('/xuong-noi-dung');
    } catch {
      setLoi('Không thể kết nối tới máy chủ.');
    } finally {
      setDangXuLy(false);
    }
  }

  async function xuLyDungThu() {
    setDangXuLy(true);
    setLoi(null);
    try {
      const res = await fetch('/api/v1/auth/demo', { method: 'POST' });
      const json = await res.json();
      if (!json.ok) {
        setLoi(json.error?.message || 'Không thể mở không gian dùng thử.');
        return;
      }
      router.push('/xuong-noi-dung');
    } catch {
      setLoi('Lỗi kết nối khi mở không gian dùng thử.');
    } finally {
      setDangXuLy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-6">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Đăng Bài Đa Kênh
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">Đăng nhập hệ thống</h1>
          <p className="mt-1 text-sm text-slate-600">
            Truy cập không gian làm việc thương hiệu và quản lý lịch đăng bài đa kênh.
          </p>
        </div>

        {loi ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {loi}
          </div>
        ) : null}

        <form onSubmit={(e) => void xuLyDangNhap(e)} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Địa chỉ email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ten@cuahang.vn"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="mat-khau" className="block text-sm font-medium text-slate-700">
              Mật khẩu
            </label>
            <input
              id="mat-khau"
              type="password"
              required
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={dangXuLy}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {dangXuLy ? 'Đang xử lý...' : 'Đăng nhập'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>Hoặc trải nghiệm nhanh</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <button
          type="button"
          disabled={dangXuLy}
          onClick={() => void xuLyDungThu()}
          className="w-full rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
        >
          Vào Không gian Dùng thử 1 chạm
        </button>

        <p className="mt-5 text-center text-sm text-slate-600">
          Chưa có tài khoản?{' '}
          <Link href="/dang-ky" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Đăng ký miễn phí
          </Link>
        </p>
      </div>
    </div>
  );
}
