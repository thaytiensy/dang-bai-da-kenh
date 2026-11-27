'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Box,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { APP_ROUTES } from '@/utils/routes';
import { AuthReception3D } from '@/components/three/AuthReception3D';
import {
  detectOptimalRenderMode,
  readRenderEnvironment,
  type ResolvedRenderMode,
} from '@/components/three/renderPreferences';

interface AuthViewProps {
  initialMode?: 'login' | 'register';
}

export const AuthView: React.FC<AuthViewProps> = ({ initialMode = 'login' }) => {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingMode, setLoadingMode] = useState<'none' | 'form' | 'demo'>('none');
  const [error, setError] = useState<string | null>(null);
  const [explore3DOnly, setExplore3DOnly] = useState(false);
  const [renderMode, setRenderMode] = useState<ResolvedRenderMode>('3d-high');

  useEffect(() => {
    setRenderMode(detectOptimalRenderMode(readRenderEnvironment()));
  }, []);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Vui lòng nhập địa chỉ thư điện tử hợp lệ.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Vui lòng nhập họ tên người vận hành (tối thiểu 2 ký tự).');
      return;
    }

    setLoadingMode('form');
    try {
      const endpoint = mode === 'register' ? '/api/v1/auth/register' : '/api/v1/auth/login';
      const payload =
        mode === 'register'
          ? {
              email: trimmedEmail,
              password,
              fullName: name.trim(),
              workspaceName: workspaceName.trim() || `Cửa hàng ${name.trim()}`,
              brandName: workspaceName.trim() || `Cửa hàng ${name.trim()}`,
            }
          : {
              email: trimmedEmail,
              password,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(
          json?.error?.message ||
            'Không thể xác thực tài khoản. Vui lòng kiểm tra lại thông tin.'
        );
        return;
      }

      router.push(mode === 'register' ? APP_ROUTES.CHANNELS : APP_ROUTES.STUDIO);
      router.refresh();
    } catch {
      setError('Lỗi kết nối máy chủ. Vui lòng thử lại sau.');
    } finally {
      setLoadingMode('none');
    }
  };

  const handleQuickDemo = async () => {
    setError(null);
    setLoadingMode('demo');
    try {
      const res = await fetch('/api/v1/auth/demo', {
        method: 'POST',
        credentials: 'include',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error?.message || 'Không thể mở Bản Dùng Thử. Vui lòng thử lại.');
        return;
      }
      router.push(APP_ROUTES.STUDIO);
      router.refresh();
    } catch {
      setError('Lỗi kết nối máy chủ khi khởi tạo Bản Dùng Thử.');
    } finally {
      setLoadingMode('none');
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      {/* Sảnh Lễ Tân 3D tương tác toàn màn hình */}
      <AuthReception3D qualityMode={renderMode} />

      {/* Nút chuyển ngắm Sảnh 3D + Chế độ nhẹ 2D */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            setRenderMode((m) => (m === '2d-classic' ? '3d-high' : '2d-classic'))
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-slate-200 shadow-lg backdrop-blur-md hover:bg-slate-900 cursor-pointer"
        >
          <span>{renderMode === '2d-classic' ? 'Bật Nền 3D' : 'Chế độ 2D Nhẹ'}</span>
        </button>
        {renderMode !== '2d-classic' && (
          <button
            type="button"
            onClick={() => setExplore3DOnly((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-slate-900/75 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md hover:bg-slate-900 cursor-pointer"
          >
            <Box className="w-3.5 h-3.5 text-sky-400" />
            <span>{explore3DOnly ? 'Mở Quầy Đăng Nhập' : 'Ngắm Sảnh Lễ Tân 3D'}</span>
          </button>
        )}
      </div>

      {/* Huy hiệu Lễ Tân Khánh Linh ở góc dưới trái */}
      <div className="fixed bottom-4 left-4 z-20 hidden sm:flex items-center gap-2.5 rounded-2xl border border-white/25 bg-slate-900/75 px-3.5 py-2 text-xs text-white backdrop-blur-md shadow-xl">
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
        <div>
          <p className="font-bold">Khánh Linh · Lễ Tân Sảnh Chính 3D</p>
          <p className="text-[11px] text-slate-300">
            Kéo chuột để xoay quanh sảnh tòa nhà · Vào Dùng Thử để bước vào 5 phòng 3D
          </p>
        </div>
      </div>

      {!explore3DOnly && (
        <div className="relative z-20 mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Cột trái: Giới thiệu không gian làm việc 3D */}
          <div className="lg:col-span-6 space-y-5 text-white">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-sky-200 backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>Không Gian 3D Thực Tế · 5 Phòng & 8 Nhân Vật Vận Hành</span>
            </div>

            <div className="space-y-2.5 rounded-3xl border border-white/15 bg-slate-950/55 p-5 backdrop-blur-md shadow-2xl">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                  <Layers className="w-5 h-5" />
                </div>
                <span className="text-xl font-bold tracking-tight text-white">
                  Đăng Bài Đa Kênh 3D
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                Bước vào Tổ Hợp Studio 3D và điều phối 6 kênh như ngoài đời thật
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">
                Biên tập viên viết kịch bản AI, nhiếp ảnh gia căn khung 9:16, điều phối viên chốt lịch khung giờ vàng, kỹ sư bật 6 cột sóng kênh và giám sát viên xử lý lỗi trực tiếp trong mô hình 3D sống động.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  title: '5 Phòng Chức Năng 3D',
                  desc: 'Xưởng Nội Dung, Phòng Lịch Đăng, Trạm 6 Kênh, Trung Tâm Nhật Ký & Phòng Đội Ngũ',
                },
                {
                  title: '8 Nhân Vật Thực Thi Nhiệm Vụ',
                  desc: 'Phản ứng trực tiếp theo từng thao tác: tối ưu AI, chụp ảnh, hẹn lịch và sửa lỗi kênh',
                },
                {
                  title: 'Thử nghiệm 1 chạm ngay ngày đầu',
                  desc: 'Chạy thử đủ 6 kênh và thử lại kênh lỗi trước khi gắn kết nối thực tế',
                },
                {
                  title: 'Bộ lọc chính sách TikTok Shop',
                  desc: 'Chặn từ khóa cam kết quá mức và điều hướng giao dịch ngoài sàn',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-white/20 bg-slate-900/65 p-3.5 shadow-lg backdrop-blur-md"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Cột phải: Quầy Lễ Tân Đăng nhập / Đăng ký */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-white/50 bg-white/92 p-5 sm:p-7 shadow-2xl backdrop-blur-xl">
              {/* Nút Vào nhanh Bản Dùng Thử (1 chạm) */}
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/85 p-4 mb-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                      Trải nghiệm tức thì
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-900">
                      Vào ngay Không gian 3D Dùng thử (gói Chuyên nghiệp) với 6 kênh mô phỏng
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleQuickDemo()}
                  disabled={loadingMode !== 'none'}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 transition cursor-pointer"
                >
                  {loadingMode === 'demo' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  <span>Vào nhanh Bản Dùng Thử (1 chạm)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="relative flex items-center py-2 mb-4">
                <div className="grow border-t border-slate-200" />
                <span className="shrink mx-3 text-xs font-medium text-slate-500">
                  hoặc dùng tài khoản của bạn
                </span>
                <div className="grow border-t border-slate-200" />
              </div>

              {/* Chuyển Đăng nhập / Đăng ký */}
              <div
                className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 mb-4"
                role="tablist"
                aria-label="Chế độ xác thực"
              >
                <Link
                  href={APP_ROUTES.LOGIN}
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={(e) => {
                    e.preventDefault();
                    setMode('login');
                    setError(null);
                    router.replace(APP_ROUTES.LOGIN);
                  }}
                  className={`rounded-lg py-2 text-center text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Đăng nhập
                </Link>
                <Link
                  href={APP_ROUTES.REGISTER}
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={(e) => {
                    e.preventDefault();
                    setMode('register');
                    setError(null);
                    router.replace(APP_ROUTES.REGISTER);
                  }}
                  className={`rounded-lg py-2 text-center text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Đăng ký tài khoản
                </Link>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
                {mode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Họ và tên
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ví dụ: Nguyễn Minh Anh"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-workspace"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Tên cửa hàng
                      </label>
                      <input
                        id="auth-workspace"
                        type="text"
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        placeholder="Ví dụ: Mỹ Phẩm Mộc Nhiên"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Thư điện tử tài khoản
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ten@cuahang.vn"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Tối thiểu 6 ký tự"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loadingMode !== 'none'}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-60 transition cursor-pointer"
                >
                  {loadingMode === 'form' && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {mode === 'login'
                      ? 'Đăng nhập vào Không Gian 3D'
                      : 'Tạo tài khoản và Cửa hàng Miễn phí'}
                  </span>
                </button>
              </form>

              <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Mã hóa khóa kết nối an toàn · Tách biệt dữ liệu từng cửa hàng</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
