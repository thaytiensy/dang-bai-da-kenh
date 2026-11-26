import type { Metadata } from 'next';
import ManHinhDoiNguVaGoiCuoc from '@/components/ManHinhDoiNguVaGoiCuoc';

export const metadata: Metadata = {
  title: 'Đội ngũ & Gói cước — Đăng Bài Đa Kênh',
  description: 'Quản lý thành viên, không gian làm việc và nâng cấp gói Miễn phí, Khởi đầu, Chuyên nghiệp, Doanh nghiệp.',
};

export default function TrangDoiNguVaGoiCuoc() {
  return <ManHinhDoiNguVaGoiCuoc />;
}
