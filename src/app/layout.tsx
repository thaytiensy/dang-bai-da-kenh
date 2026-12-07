import type { Metadata } from 'next';
import PageAgentCopilot from '@/components/page-agent/PageAgentCopilot';
import './globals.css';

export const metadata: Metadata = {
  title: 'Đăng Bài Đa Kênh — Nền Tảng PR, Marketing, Review & Xuất Bản Đa Kênh',
  description:
    'Soạn bài PR, Review sản phẩm, A/B Hook, hẹn lịch tháng trực quan, gắn Link UTM/Trang đích và đo hiệu quả đa kênh.',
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
