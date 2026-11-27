import type { Metadata } from 'next';
import { WorkspaceRuntimeShell } from '@/components/WorkspaceRuntimeShell';

export const metadata: Metadata = {
  title: 'Kết nối kênh — Đăng Bài Đa Kênh',
  description: 'Quản lý kết nối 6 kênh theo không gian làm việc (Thử nghiệm hoặc Thực tế).',
};

export default function TrangKetNoiKenh() {
  return <WorkspaceRuntimeShell section="channels" />;
}
