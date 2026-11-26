'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function ManHinhDangKy() {
  const router = useRouter();
  const [hoTen, setHoTen] = useState('');
  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [tenKhongGian, setTenKhongGian] = useState('');
  const [tenThuongHieu, setTenThuongHieu] = useState('');
  const [dangXuLy, setDangXuLy] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  async function xuLyDangKy(e: React.FormEvent) {
    e.preventDefault();
    setDangXuLy(true);
    setLoi(null);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: hoTen,
          email,
          password: matKhau,
          workspaceName: tenKhongGian || undefined,
          brandName: tenThuongHieu || undefined,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setLoi(json.error?.message || 'Đăng ký không thành công.');
        return;
      }
      router.push('/xuong-noi-dung');
    } catch {
      setLoi('Không thể kết nối tới máy chủ.');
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
          <h1 className="mt-3 text-2xl font-bold text-slate-900">Tạo tài khoản mới</h1>
          <p className="mt-1 text-sm text-slate-600">
            Khởi tạo ngay không gian làm việc riêng (gói Miễn phí) và nâng cấp bất kỳ lúc nào.
          </p>
        </div>

        {loi ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {loi}
          </div>
        ) : null}

        <form onSubmit={(e) => void xuLyDangKy(e)} className="space-y-3.5">
          <div>
            <label htmlFor="ho-ten" className="block text-sm font-medium text-slate-700">
              Họ và tên
            </label>
            <input
              id="ho-ten"
              type="text"
              required
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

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
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <input
              id="mat-khau"
              type="password"
              minLength={6}
              required
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              placeholder="••••••"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="khong-gian" className="block text-sm font-medium text-slate-700">
              Tên không gian làm việc (tùy chọn)
            </label>
            <input
              id="khong-gian"
              type="text"
              value={tenKhongGian}
              onChange={(e) => setTenKhongGian(e.target.value)}
              placeholder="Ví dụ: Cửa hàng Thời trang ABC"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="thuong-hieu" className="block text-sm font-medium text-slate-700">
              Tên thương hiệu hiển thị (tùy chọn)
            </label>
            <input
              id="thuong-hieu"
              type="text"
              value={tenThuongHieu}
              onChange={(e) => setTenThuongHieu(e.target.value)}
              placeholder="Ví dụ: Thời trang ABC"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={dangXuLy}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {dangXuLy ? 'Đang khởi tạo...' : 'Đăng ký và bắt đầu'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Đã có tài khoản?{' '}
          <Link href="/dang-nhap" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
