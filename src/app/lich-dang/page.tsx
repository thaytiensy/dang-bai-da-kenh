import type { Metadata } from 'next';
import ManHinhLichDang from '@/components/ManHinhLichDang';

export const metadata: Metadata = {
  title: 'Lịch đăng — Đăng Bài Đa Kênh',
  description: 'Theo dõi hàng đợi hẹn lịch và trạng thái xuất bản trên từng nền tảng.',
};

export default function TrangLichDang() {
  return <ManHinhLichDang />;
}
