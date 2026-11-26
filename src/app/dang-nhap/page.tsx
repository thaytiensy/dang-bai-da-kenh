import type { Metadata } from 'next';
import ManHinhDangNhap from '@/components/ManHinhDangNhap';

export const metadata: Metadata = {
  title: 'Đăng nhập — Đăng Bài Đa Kênh',
  description: 'Đăng nhập vào không gian làm việc Đăng Bài Đa Kênh hoặc mở bản dùng thử 1 chạm.',
};

export default function TrangDangNhap() {
  return <ManHinhDangNhap />;
}
