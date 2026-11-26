import type { Metadata } from 'next';
import ManHinhDangKy from '@/components/ManHinhDangKy';

export const metadata: Metadata = {
  title: 'Đăng ký — Đăng Bài Đa Kênh',
  description: 'Tạo tài khoản và không gian làm việc riêng trên Đăng Bài Đa Kênh.',
};

export default function TrangDangKy() {
  return <ManHinhDangKy />;
}
