import type { Metadata } from 'next';
import { WorkspaceRuntimeShell } from '@/components/WorkspaceRuntimeShell';

export const metadata: Metadata = {
  title: 'Lịch đăng — Đăng Bài Đa Kênh',
  description: 'Theo dõi hàng đợi hẹn lịch và trạng thái xuất bản trên từng nền tảng.',
};

export default function TrangLichDang() {
  return <WorkspaceRuntimeShell section="calendar" />;
}
