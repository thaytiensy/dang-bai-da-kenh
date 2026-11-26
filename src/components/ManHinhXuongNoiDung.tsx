'use client';

import { useCallback, useEffect, useState } from 'react';
import KhungUngDung, { type ThongTinPhien } from '@/components/KhungUngDung';
import { CHANNEL_SPECS, TONE_LABELS } from '@/lib/constants/plans';
import type { ChannelId, MasterPost, PolicyMode, ToneId } from '@/types/omni';

const DANH_SACH_KENH: ChannelId[] = ['facebook', 'tiktok', 'youtube', 'zalo', 'instagram', 'threads'];

function taoTenTepThuanViet(tieuDe: string): string {
  const slug = tieuDe
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `goi-dang-nhanh-${slug || 'bai-viet'}.txt`;
}

function NoiDungXuong({
  phien,
  taiLaiPhien,
}: {
  phien: ThongTinPhien;
  taiLaiPhien: () => Promise<void>;
}) {
  const [danhSachBai, setDanhSachBai] = useState<MasterPost[]>([]);
  const [baiDangChon, setBaiDangChon] = useState<MasterPost | null>(null);
  const [kenhXemTruoc, setKenhXemTruoc] = useState<ChannelId>('facebook');

  const [tieuDe, setTieuDe] = useState('');
  const [noiDungGoc, setNoiDungGoc] = useState('');
  const [giongVan, setGiongVan] = useState<ToneId>('soft_sell');
  const [cheDoKiemDuyet, setCheDoKiemDuyet] = useState<PolicyMode>('strict_ecommerce');
  const [kenhDaChon, setKenhDaChon] = useState<ChannelId[]>(['facebook', 'tiktok']);
  const [thongBao, setThongBao] = useState<string | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangXuLy, setDangXuLy] = useState(false);

  const taiDanhSachBai = useCallback(async () => {
    const res = await fetch('/api/v1/posts', {
      headers: { 'x-workspace-id': phien.activeWorkspace.id },
      cache: 'no-store',
    });
    const json = await res.json();
    if (json.ok && json.data?.posts) {
      const posts = json.data.posts as MasterPost[];
      setDanhSachBai(posts);
      if (posts.length > 0) {
        setBaiDangChon((hienTai) => posts.find((p) => p.id === hienTai?.id) ?? posts[0]);
      } else {
        setBaiDangChon(null);
      }
    }
  }, [phien.activeWorkspace.id]);

  useEffect(() => {
    void taiDanhSachBai();
  }, [taiDanhSachBai]);

  function batTatKenh(kenh: ChannelId) {
    setKenhDaChon((truoc) =>
      truoc.includes(kenh) ? (truoc.length > 1 ? truoc.filter((k) => k !== kenh) : truoc) : [...truoc, kenh]
    );
  }

  async function xuLyTaoBai(e: React.FormEvent) {
    e.preventDefault();
    setDangXuLy(true);
    setLoi(null);
    setThongBao(null);
    try {
      const res = await fetch('/api/v1/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': phien.activeWorkspace.id,
        },
        body: JSON.stringify({
          title: tieuDe,
          sourceContent: noiDungGoc,
          tone: giongVan,
          policyMode: cheDoKiemDuyet,
          channels: kenhDaChon,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setLoi(json.error?.message || 'Không thể tạo bài viết.');
        return;
      }
      setTieuDe('');
      setNoiDungGoc('');
      setBaiDangChon(json.data.post as MasterPost);
      setKenhXemTruoc(kenhDaChon[0]);
      setThongBao('Đã tạo bản nháp đa kênh thành công.');
      await taiDanhSachBai();
    } catch {
      setLoi('Lỗi kết nối khi tạo bài viết.');
    } finally {
      setDangXuLy(false);
    }
  }

  async function xuLyToiUuAI(postId: string) {
    setDangXuLy(true);
    setLoi(null);
    setThongBao(null);
    try {
      const res = await fetch(`/api/v1/posts/${postId}/optimize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': phien.activeWorkspace.id,
        },
        body: JSON.stringify({
          channels: kenhDaChon,
          tone: giongVan,
          policyMode: cheDoKiemDuyet,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setLoi(json.error?.message || 'Không thể tối ưu nội dung AI.');
        return;
      }
      setBaiDangChon(json.data.post as MasterPost);
      setThongBao('Đã tối ưu nội dung cho từng kênh và cập nhật hạn mức AI.');
      await Promise.all([taiDanhSachBai(), taiLaiPhien()]);
    } catch {
      setLoi('Lỗi kết nối khi tối ưu nội dung.');
    } finally {
      setDangXuLy(false);
    }
  }

  async function xuLyDangNgay(post: MasterPost) {
    setDangXuLy(true);
    setLoi(null);
    setThongBao(null);
    const cacKenh = Object.keys(post.variants) as ChannelId[];
    try {
      const res = await fetch(`/api/v1/posts/${post.id}/schedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': phien.activeWorkspace.id,
        },
        body: JSON.stringify({
          channels: cacKenh.length > 0 ? cacKenh : ['facebook'],
          publishNow: true,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setLoi(json.error?.message || 'Không thể xếp lịch đăng.');
        return;
      }
      setThongBao(`Đã xếp ${json.data.jobs.length} tác vụ đăng bài vào hàng đợi.`);
      await Promise.all([taiDanhSachBai(), taiLaiPhien()]);
    } catch {
      setLoi('Lỗi kết nối khi xếp lịch đăng.');
    } finally {
      setDangXuLy(false);
    }
  }

  function taiGoiDangNhanh(post: MasterPost) {
    const dong = [
      `GÓI ĐĂNG NHANH — ${post.title}`,
      `Thương hiệu: ${phien.activeWorkspace.brandName}`,
      '========================================',
      ...Object.entries(post.variants).map(([kenh, bienThe]) => {
        if (!bienThe) return '';
        return `\n[${CHANNEL_SPECS[kenh as ChannelId].label}]\n${bienThe.caption}\nThẻ chủ đề: ${bienThe.hashtags.join(' ')}\n`;
      }),
    ].join('\n');

    const blob = new Blob([dong], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = taoTenTepThuanViet(post.title);
    a.click();
    URL.revokeObjectURL(url);
  }

  const bienTheHienTai = baiDangChon?.variants?.[kenhXemTruoc];

  return (
    <div className="space-y-6">
      {thongBao ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {thongBao}
        </div>
      ) : null}
      {loi ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {loi}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900">Soạn nội dung gốc</h2>
          <p className="mt-1 text-xs text-slate-500">
            Không gian: <strong>{phien.activeWorkspace.brandName}</strong> · Gói{' '}
            <strong>{phien.plan.name}</strong>
          </p>

          <form onSubmit={(e) => void xuLyTaoBai(e)} className="mt-4 space-y-4">
            <div>
              <label htmlFor="tieu-de" className="block text-sm font-medium text-slate-700">
                Tiêu đề bài viết
              </label>
              <input
                id="tieu-de"
                type="text"
                required
                value={tieuDe}
                onChange={(e) => setTieuDe(e.target.value)}
                placeholder="Ví dụ: Ra mắt bộ sản phẩm mới tháng 11"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="noi-dung" className="block text-sm font-medium text-slate-700">
                Nội dung ý chính
              </label>
              <textarea
                id="noi-dung"
                rows={5}
                required
                value={noiDungGoc}
                onChange={(e) => setNoiDungGoc(e.target.value)}
                placeholder="Nhập thông tin sản phẩm, lợi ích nổi bật và lời kêu gọi hành động..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="giong-van" className="block text-sm font-medium text-slate-700">
                  Giọng văn mục tiêu
                </label>
                <select
                  id="giong-van"
                  value={giongVan}
                  onChange={(e) => setGiongVan(e.target.value as ToneId)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {Object.entries(TONE_LABELS).map(([ma, nhan]) => (
                    <option key={ma} value={ma}>
                      {nhan}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="kiem-duyet" className="block text-sm font-medium text-slate-700">
                  Chế độ kiểm duyệt từ khóa
                </label>
                <select
                  id="kiem-duyet"
                  value={cheDoKiemDuyet}
                  onChange={(e) => setCheDoKiemDuyet(e.target.value as PolicyMode)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="strict_ecommerce">Chặt chẽ (Thương mại điện tử)</option>
                  <option value="social_brand">Linh hoạt (Thương hiệu cá nhân)</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700">Chọn kênh xuất bản</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {DANH_SACH_KENH.map((kenh) => {
                  const daBat = kenhDaChon.includes(kenh);
                  return (
                    <button
                      key={kenh}
                      type="button"
                      onClick={() => batTatKenh(kenh)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        daBat
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {CHANNEL_SPECS[kenh].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={dangXuLy}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {dangXuLy ? 'Đang xử lý...' : 'Tạo bản nháp đa kênh'}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">Xem trước theo từng kênh</h2>
            {baiDangChon ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={dangXuLy}
                  onClick={() => void xuLyToiUuAI(baiDangChon.id)}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Tối ưu AI 3 lớp
                </button>
                <button
                  type="button"
                  disabled={dangXuLy}
                  onClick={() => void xuLyDangNgay(baiDangChon)}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Xếp lịch đăng ngay
                </button>
                <button
                  type="button"
                  onClick={() => taiGoiDangNhanh(baiDangChon)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Tải gói đăng nhanh
                </button>
              </div>
            ) : null}
          </div>

          {baiDangChon ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {DANH_SACH_KENH.map((kenh) => (
                  <button
                    key={kenh}
                    type="button"
                    onClick={() => setKenhXemTruoc(kenh)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      kenhXemTruoc === kenh
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {CHANNEL_SPECS[kenh].label}
                  </button>
                ))}
              </div>

              {bienTheHienTai ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Kênh: {CHANNEL_SPECS[kenhXemTruoc].label}</span>
                    <span>{bienTheHienTai.charCount} ký tự</span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">
                    {bienTheHienTai.caption}
                  </pre>
                  {bienTheHienTai.threadParts && bienTheHienTai.threadParts.length > 1 ? (
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
                      Tự động tách thành {bienTheHienTai.threadParts.length} đoạn cho Threads.
                    </div>
                  ) : null}
                  {bienTheHienTai.warnings.length > 0 ? (
                    <div className="space-y-1.5">
                      {bienTheHienTai.warnings.map((cb) => (
                        <div
                          key={cb.id}
                          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                        >
                          {cb.message}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      Nội dung đạt kiểm tra chính sách cơ bản.
                    </div>
                  )}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  Bài viết này chưa có biến thể cho {CHANNEL_SPECS[kenhXemTruoc].label}. Hãy nhấn
                  “Tối ưu AI 3 lớp” để tạo thêm.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              Chưa có bài viết nào. Hãy tạo bài viết đầu tiên ở khung bên trái.
            </p>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-semibold text-slate-900">
          Danh sách bài viết ({danhSachBai.length})
        </h2>
        <div className="mt-3 divide-y divide-slate-100">
          {danhSachBai.map((bai) => (
            <button
              key={bai.id}
              type="button"
              onClick={() => setBaiDangChon(bai)}
              className={`flex w-full items-center justify-between gap-4 py-3 text-left transition hover:bg-slate-50 ${
                baiDangChon?.id === bai.id ? 'bg-indigo-50/50 px-3 rounded-xl' : 'px-1'
              }`}
            >
              <div>
                <div className="text-sm font-semibold text-slate-900">{bai.title}</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Giọng văn: {TONE_LABELS[bai.tone]} · Kênh:{' '}
                  {Object.keys(bai.variants)
                    .map((k) => CHANNEL_SPECS[k as ChannelId].label)
                    .join(', ')}
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                {bai.status === 'PUBLISHED'
                  ? 'Đã đăng'
                  : bai.status === 'SCHEDULED'
                    ? 'Đã hẹn lịch'
                    : 'Bản nháp'}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function ManHinhXuongNoiDung() {
  return (
    <KhungUngDung
      tieuDe="Xưởng nội dung đa kênh"
      moTa="Soạn nội dung một lần, tự động điều chỉnh giọng văn và kiểm duyệt chính sách cho 6 nền tảng."
    >
      {(phien, taiLaiPhien) =>
        phien ? <NoiDungXuong phien={phien} taiLaiPhien={taiLaiPhien} /> : null
      }
    </KhungUngDung>
  );
}
