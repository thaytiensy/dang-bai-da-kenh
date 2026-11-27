import type { Metadata } from 'next';
import { WorkspaceRuntimeShell } from '@/components/WorkspaceRuntimeShell';

export const metadata: Metadata = {
  title: 'Nhật ký đăng bài — Đăng Bài Đa Kênh',
  description: 'Theo dõi dòng thời gian xử lý và thử lại chỉ các kênh lỗi (chống đăng trùng).',
};

export default function TrangNhatKy() {
  return <WorkspaceRuntimeShell section="logs" />;
}
