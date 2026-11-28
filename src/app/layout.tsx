import type { Metadata } from 'next';
import PageAgentCopilot from '@/components/page-agent/PageAgentCopilot';
import './globals.css';

export const metadata: Metadata = {
  title: 'Đăng Bài Đa Kênh 3D — Không Gian Vận Hành & Xuất Bản Nội Dung',
  description:
    'Trải nghiệm không gian làm việc 3D với 5 phòng chức năng và 8 nhân vật thực thi nhiệm vụ soạn thảo AI 3 lớp, hẹn lịch và phát sóng đồng bộ 6 kênh.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
        <PageAgentCopilot />
      </body>
    </html>
  );
}
