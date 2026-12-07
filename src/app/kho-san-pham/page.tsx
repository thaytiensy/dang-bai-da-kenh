import type { Metadata } from 'next';
import { WorkspaceRuntimeShell } from '@/components/WorkspaceRuntimeShell';

export const metadata: Metadata = {
  title: 'Sản phẩm & Chiến dịch — Đăng Bài Đa Kênh',
  description: 'Quản lý Kho Sản Phẩm, góc Review, Chiến dịch Marketing, Trang đích và Link UTM.',
};

export default function TrangKhoSanPham() {
  return <WorkspaceRuntimeShell section="products" />;
}
