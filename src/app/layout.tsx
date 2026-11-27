import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Đăng Bài Đa Kênh — Nền tảng Quản trị & Xuất bản Nội dung',
  description:
    'Soạn thảo một lần, tối ưu nội dung AI 3 lớp và hẹn lịch đăng tự động lên Facebook, TikTok, YouTube, Zalo, Instagram và Threads.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
