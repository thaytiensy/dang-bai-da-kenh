import type { Metadata } from 'next';
import { WorkspaceRuntimeShell } from '@/components/WorkspaceRuntimeShell';

export const metadata: Metadata = {
  title: 'Đội ngũ & Gói cước — Đăng Bài Đa Kênh',
  description: 'Quản lý thành viên theo phân quyền và nâng cấp gói cước không gian làm việc.',
};

export default function TrangDoiNguVaGoiCuoc() {
  return <WorkspaceRuntimeShell section="billing" />;
}
