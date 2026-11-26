import type { Metadata } from 'next';
import ManHinhKetNoiKenh from '@/components/ManHinhKetNoiKenh';

export const metadata: Metadata = {
  title: 'Kết nối kênh — Đăng Bài Đa Kênh',
  description: 'Quản lý kết nối các kênh Facebook, TikTok, YouTube, Zalo, Instagram và Threads.',
};

export default function TrangKetNoiKenh() {
  return <ManHinhKetNoiKenh />;
}
