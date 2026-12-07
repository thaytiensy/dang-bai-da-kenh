import type { Metadata } from 'next';
import { WorkspaceRuntimeShell } from '@/components/WorkspaceRuntimeShell';

export const metadata: Metadata = {
  title: 'Hiệu quả & Chỉ số — Đăng Bài Đa Kênh',
  description: 'Theo dõi lượt click Link UTM, Trang đích và chỉ số đồng bộ qua OAuth Thực tế.',
};

export default function TrangHieuQua() {
  return <WorkspaceRuntimeShell section="analytics" />;
}
