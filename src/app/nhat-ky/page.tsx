import type { Metadata } from 'next';
import ManHinhNhatKy from '@/components/ManHinhNhatKy';

export const metadata: Metadata = {
  title: 'Nhật ký — Đăng Bài Đa Kênh',
  description: 'Theo dõi lịch sử xử lý và nhật ký đăng bài chi tiết theo từng kênh.',
};

export default function TrangNhatKy() {
  return <ManHinhNhatKy />;
}
