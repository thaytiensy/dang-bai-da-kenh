import type { Metadata } from 'next';
import { WorkspaceRuntimeShell } from '@/components/WorkspaceRuntimeShell';

export const metadata: Metadata = {
  title: 'Xưởng nội dung — Đăng Bài Đa Kênh',
  description: 'Soạn thảo, tối ưu AI 3 lớp và xem trước nội dung trên 6 kênh mạng xã hội.',
};

export default function TrangXuongNoiDung() {
  return <WorkspaceRuntimeShell section="studio" />;
}
