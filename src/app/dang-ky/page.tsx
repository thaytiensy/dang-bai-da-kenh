import type { Metadata } from 'next';
import { AuthView } from '@/components/ui/auth/AuthView';

export const metadata: Metadata = {
  title: 'Đăng ký — Đăng Bài Đa Kênh',
  description: 'Tạo tài khoản và không gian làm việc riêng trên Đăng Bài Đa Kênh.',
};

export default function TrangDangKy() {
  return <AuthView initialMode="register" />;
}
