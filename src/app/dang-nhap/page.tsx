import type { Metadata } from 'next';
import { AuthView } from '@/components/ui/auth/AuthView';

export const metadata: Metadata = {
  title: 'Đăng nhập — Đăng Bài Đa Kênh',
  description: 'Đăng nhập vào không gian làm việc Đăng Bài Đa Kênh hoặc mở bản dùng thử 1 chạm.',
};

export default function TrangDangNhap() {
  return <AuthView initialMode="login" />;
}
