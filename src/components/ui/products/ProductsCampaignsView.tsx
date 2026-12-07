'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Megaphone,
  Package,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CampaignGoal,
  CampaignRecord,
  LandingPageRecord,
  ProductRecord,
  ShortLinkRecord,
} from '@/core/types/backend';
import type { ChannelId, ContentFrameworkId, Workspace } from '@/types/saas';
import { CHANNEL_META } from '@/utils/channelRules';

export interface ProductToStudioDraft {
  productId: string;
  campaignId?: string | null;
  frameworkId: ContentFrameworkId;
  title: string;
  sourceContent: string;
  cta: string;
  sourceUrl?: string | null;
  imageUrls: string[];
}

interface ProductsCampaignsViewProps {
  workspace: Workspace;
  onUseProductInStudio: (draft: ProductToStudioDraft) => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

const GOAL_LABELS: Record<CampaignGoal, string> = {
  pr: 'Bài PR & Thương hiệu',
  review: 'Review Sản Phẩm',
  launch: 'Ra mắt SP mới',
  promotion: 'Khuyến mãi / Flash Sale',
  evergreen: 'Bán hàng thường xuyên',
};

const ALL_CHANNELS: ChannelId[] = [
  'facebook',
  'tiktok',
  'youtube',
  'instagram',
  'threads',
  'zalo',
];

function formatVnd(val: number | null | undefined): string {
  if (!val) return 'Chưa đặt giá';
  return new Intl.NumberFormat('vi-VN').format(val) + 'đ';
}

export const ProductsCampaignsView: React.FC<ProductsCampaignsViewProps> = ({
  workspace,
  onUseProductInStudio,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'products' | 'campaigns' | 'landing' | 'links'>(
    'products'
  );
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [landingPages, setLandingPages] = useState<LandingPageRecord[]>([]);
  const [shortLinks, setShortLinks] = useState<ShortLinkRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form thêm sản phẩm
  const [ingestLink, setIngestLink] = useState('');
  const [ingesting, setIngesting] = useState(false);
  const [spName, setSpName] = useState('');
  const [spCategory, setSpCategory] = useState('Sản phẩm chủ lực');
  const [spPrice, setSpPrice] = useState('');
  const [spSalePrice, setSpSalePrice] = useState('');
  const [spAudience, setSpAudience] = useState('');
  const [spUspText, setSpUspText] = useState('');
  const [spProsText, setSpProsText] = useState('');
  const [spConsText, setSpConsText] = useState('');
  const [spCompareTarget, setSpCompareTarget] = useState('');
  const [spUrl, setSpUrl] = useState('');
  const [spImagesText, setSpImagesText] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Form tạo chiến dịch
  const [cdName, setCdName] = useState('');
  const [cdProductId, setCdProductId] = useState('');
  const [cdGoal, setCdGoal] = useState<CampaignGoal>('review');
  const [cdStart, setCdStart] = useState('');
  const [cdEnd, setCdEnd] = useState('');
  const [savingCampaign, setSavingCampaign] = useState(false);

  // Form tạo trang đích / Bio Link
  const [lpTitle, setLpTitle] = useState('');
  const [lpSubtitle, setLpSubtitle] = useState('');
  const [lpProductId, setLpProductId] = useState('');
  const [lpCtaLabel, setLpCtaLabel] = useState('Xem ưu đãi & Đặt mua');
  const [lpCtaUrl, setLpCtaUrl] = useState('');
  const [lpHeroImage, setLpHeroImage] = useState('');
  const [lpHighlightsText, setLpHighlightsText] = useState('');
  const [lpThemeColor, setLpThemeColor] = useState('#4f46e5');
  const [savingLanding, setSavingLanding] = useState(false);

  // Form tạo link rút gọn UTM
  const [lkTitle, setLkTitle] = useState('');
  const [lkDestUrl, setLkDestUrl] = useState('');
  const [lkChannel, setLkChannel] = useState<ChannelId>('facebook');
  const [lkCampaignId, setLkCampaignId] = useState('');
  const [lkProductId, setLkProductId] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  const canEdit = workspace.role !== 'VIEWER';

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { 'x-workspace-id': workspace.id };
      const [pRes, cRes, lRes, sRes] = await Promise.all([
        fetch('/api/v1/products', { headers, credentials: 'include' }),
        fetch('/api/v1/campaigns', { headers, credentials: 'include' }),
        fetch('/api/v1/landing-pages', { headers, credentials: 'include' }),
        fetch('/api/v1/short-links', { headers, credentials: 'include' }),
      ]);
      const [pJson, cJson, lJson, sJson] = await Promise.all([
        pRes.json(),
        cRes.json(),
        lRes.json(),
        sRes.json(),
      ]);
      if (pJson?.ok) setProducts(pJson.data.products ?? []);
      if (cJson?.ok) setCampaigns(cJson.data.campaigns ?? []);
      if (lJson?.ok) setLandingPages(lJson.data.landingPages ?? []);
      if (sJson?.ok) setShortLinks(sJson.data.shortLinks ?? []);
    } catch {
      onToast('Không thể tải dữ liệu Sản phẩm & Chiến dịch.', 'error');
    } finally {
      setLoading(false);
    }
  }, [workspace.id, onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleIngestProduct = async () => {
    if (!ingestLink.trim()) return;
    setIngesting(true);
    try {
      const res = await fetch('/api/v1/ingest-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: ingestLink.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        onToast(json?.error?.message || 'Không thể lấy thông tin từ link sản phẩm.', 'error');
        return;
      }
      const d = json.data;
      setSpName(d.title || '');
      setSpUrl(d.sourceUrl || ingestLink.trim());
      if (d.detectedPrice) {
        const num = Number(String(d.detectedPrice).replace(/[^\d]/g, ''));
        if (num > 0) setSpPrice(String(num));
      }
      if (Array.isArray(d.highlights) && d.highlights.length > 0) {
        setSpUspText(d.highlights.join('\n'));
      } else if (d.description) {
        setSpUspText(d.description);
      }
      if (Array.isArray(d.mediaUrls) && d.mediaUrls.length > 0) {
        setSpImagesText(d.mediaUrls.join('\n'));
      }
      onToast('Đã điền nhanh thông tin sản phẩm từ link web.', 'success');
    } catch {
      onToast('Lỗi kết nối khi thu thập dữ liệu sản phẩm.', 'error');
    } finally {
      setIngesting(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spName.trim()) {
      onToast('Vui lòng nhập tên sản phẩm.', 'error');
      return;
    }
    setSavingProduct(true);
    try {
      const splitLines = (v: string) =>
        v
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);

      const res = await fetch('/api/v1/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': workspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          name: spName.trim(),
          category: spCategory.trim() || 'Sản phẩm chủ lực',
          priceVnd: Number(spPrice || 0),
          salePriceVnd: spSalePrice ? Number(spSalePrice) : null,
          targetAudience: spAudience.trim(),
          uspPoints: splitLines(spUspText),
          pros: splitLines(spProsText),
          cons: splitLines(spConsText),
          buyerPersona: spAudience.trim(),
          compareTarget: spCompareTarget.trim() || undefined,
          destinationUrl: spUrl.trim() || null,
          imageUrls: splitLines(spImagesText),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        onToast(json?.error?.message || 'Không thể lưu sản phẩm.', 'error');
        return;
      }
      setProducts((prev) => [json.data.product, ...prev]);
      setSpName('');
      setSpPrice('');
      setSpSalePrice('');
      setSpAudience('');
      setSpUspText('');
      setSpProsText('');
      setSpConsText('');
      setSpCompareTarget('');
      setSpUrl('');
      setSpImagesText('');
      setIngestLink('');
      onToast('Đã lưu sản phẩm vào Kho Sản Phẩm.', 'success');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await fetch(`/api/v1/products/${id}`, {
      method: 'DELETE',
      headers: { 'x-workspace-id': workspace.id },
      credentials: 'include',
    });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      onToast('Đã xóa sản phẩm.', 'info');
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cdName.trim()) {
      onToast('Vui lòng nhập tên chiến dịch.', 'error');
      return;
    }
    setSavingCampaign(true);
    try {
      const res = await fetch('/api/v1/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': workspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          name: cdName.trim(),
          productId: cdProductId || null,
          goal: cdGoal,
          startDate: cdStart || null,
          endDate: cdEnd || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        onToast(json?.error?.message || 'Không thể tạo chiến dịch.', 'error');
        return;
      }
      setCampaigns((prev) => [json.data.campaign, ...prev]);
      setCdName('');
      onToast('Đã tạo chiến dịch Marketing mới.', 'success');
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    const res = await fetch(`/api/v1/campaigns/${id}`, {
      method: 'DELETE',
      headers: { 'x-workspace-id': workspace.id },
      credentials: 'include',
    });
    if (res.ok) {
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      onToast('Đã xóa chiến dịch.', 'info');
    }
  };

  const handleCreateLandingPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lpTitle.trim() || !lpCtaUrl.trim()) {
      onToast('Vui lòng nhập tiêu đề và đường dẫn nút mua hàng.', 'error');
      return;
    }
    setSavingLanding(true);
    try {
      const res = await fetch('/api/v1/landing-pages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': workspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          title: lpTitle.trim(),
          subtitle: lpSubtitle.trim(),
          productId: lpProductId || null,
          heroImageUrl: lpHeroImage.trim() || null,
          ctaLabel: lpCtaLabel.trim() || 'Xem ưu đãi ngay',
          ctaUrl: lpCtaUrl.trim(),
          themeColor: lpThemeColor,
          highlights: lpHighlightsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          status: 'PUBLISHED',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        onToast(json?.error?.message || 'Không thể tạo trang đích.', 'error');
        return;
      }
      setLandingPages((prev) => [json.data.landingPage, ...prev]);
      setLpTitle('');
      setLpSubtitle('');
      setLpHighlightsText('');
      onToast('Đã xuất bản Trang Đích / Bio Link bán hàng.', 'success');
    } finally {
      setSavingLanding(false);
    }
  };

  const handleDeleteLandingPage = async (id: string) => {
    const res = await fetch(`/api/v1/landing-pages/${id}`, {
      method: 'DELETE',
      headers: { 'x-workspace-id': workspace.id },
      credentials: 'include',
    });
    if (res.ok) {
      setLandingPages((prev) => prev.filter((p) => p.id !== id));
      onToast('Đã xóa trang đích.', 'info');
    }
  };

  const handleCreateShortLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lkTitle.trim() || !lkDestUrl.trim()) {
      onToast('Vui lòng nhập tên gợi nhớ và link đích.', 'error');
      return;
    }
    setSavingLink(true);
    try {
      const selectedCamp = campaigns.find((c) => c.id === lkCampaignId);
      const res = await fetch('/api/v1/short-links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-workspace-id': workspace.id,
        },
        credentials: 'include',
        body: JSON.stringify({
          title: lkTitle.trim(),
          destinationUrl: lkDestUrl.trim(),
          channel: lkChannel,
          campaignId: lkCampaignId || null,
          productId: lkProductId || null,
          utmSource: lkChannel,
          utmMedium: 'social',
          utmCampaign: selectedCamp?.utmCampaign || 'da-kenh',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        onToast(json?.error?.message || 'Không thể tạo link rút gọn.', 'error');
        return;
      }
      setShortLinks((prev) => [json.data.shortLink, ...prev]);
      setLkTitle('');
      onToast('Đã tạo Link Rút Gọn & gắn UTM theo kênh.', 'success');
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteShortLink = async (id: string) => {
    const res = await fetch(`/api/v1/short-links/${id}`, {
      method: 'DELETE',
      headers: { 'x-workspace-id': workspace.id },
      credentials: 'include',
    });
    if (res.ok) {
      setShortLinks((prev) => prev.filter((l) => l.id !== id));
      onToast('Đã xóa liên kết rút gọn.', 'info');
    }
  };

  const copyText = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
    onToast('Đã sao chép đường dẫn.', 'info');
  };

  const sendProductToStudio = (
    product: ProductRecord,
    frameworkId: ContentFrameworkId,
    campaignId?: string | null
  ) => {
    const pricePart = product.salePriceVnd
      ? `Giá ưu đãi ${formatVnd(product.salePriceVnd)} (niêm yết ${formatVnd(product.priceVnd)})`
      : product.priceVnd > 0
        ? `Giá ${formatVnd(product.priceVnd)}`
        : '';
    const lines = [
      product.uspPoints.length > 0 ? `Điểm nổi bật:\n- ${product.uspPoints.join('\n- ')}` : '',
      product.reviewInsights.pros.length > 0
        ? `Ưu điểm thực tế:\n+ ${product.reviewInsights.pros.join('\n+ ')}`
        : '',
      product.reviewInsights.cons.length > 0
        ? `Lưu ý khi chọn mua:\n- ${product.reviewInsights.cons.join('\n- ')}`
        : '',
      product.targetAudience ? `Phù hợp với: ${product.targetAudience}` : '',
      pricePart,
    ]
      .filter(Boolean)
      .join('\n\n');

    onUseProductInStudio({
      productId: product.id,
      campaignId: campaignId ?? null,
      frameworkId,
      title:
        frameworkId === 'product_review'
          ? `Review thực tế ${product.name}${pricePart ? ` (${pricePart})` : ''}`
          : frameworkId === 'pr_article'
            ? `${product.name} — Giải pháp cho ${product.targetAudience || 'người dùng hiện đại'}`
            : `${product.name}${pricePart ? ` - ${pricePart}` : ''}`,
      sourceContent: lines || product.name,
      cta: product.affiliateUrl || product.destinationUrl
        ? `Xem chi tiết ưu đãi ${product.name} tại liên kết kèm theo.`
        : `Nhắn ngay cho ${workspace.brandProfile.shopName} để được tư vấn đúng nhu cầu.`,
      sourceUrl: product.affiliateUrl || product.destinationUrl,
      imageUrls: product.imageUrls,
    });
  };

  return (
    <div className="space-y-4">
      {/* Thanh tab chuyên môn Marketing */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Kho Sản Phẩm, Chiến Dịch & Trang Đích Bán Hàng
          </h3>
          <p className="text-xs text-slate-500">
            Lưu trữ hồ sơ sản phẩm, góc review, chiến dịch, Bio Link bán hàng và link UTM đo chuyển đổi.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'products', label: `Sản phẩm (${products.length})`, icon: Package },
            { id: 'campaigns', label: `Chiến dịch (${campaigns.length})`, icon: Megaphone },
            { id: 'landing', label: `Trang đích (${landingPages.length})`, icon: Globe },
            { id: 'links', label: `Link UTM (${shortLinks.length})`, icon: Link2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Đang tải dữ liệu từ Neon Postgres...</span>
        </div>
      )}

      {!loading && activeTab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Form tạo sản phẩm */}
          <form
            onSubmit={handleCreateProduct}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">Thêm Sản Phẩm / Hồ Sơ Review</h4>
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 space-y-2">
              <label className="block text-[11px] font-semibold text-indigo-950">
                Lấy nhanh thông tin từ Link Sản Phẩm / Bài viết
              </label>
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={ingestLink}
                  onChange={(e) => setIngestLink(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={ingesting || !ingestLink.trim()}
                  onClick={() => void handleIngestProduct()}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {ingesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Trích xuất</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                required
                disabled={!canEdit}
                value={spName}
                onChange={(e) => setSpName(e.target.value)}
                placeholder="Tên sản phẩm (VD: Tinh chất cấp ẩm B5 30ml)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={spCategory}
                  onChange={(e) => setSpCategory(e.target.value)}
                  placeholder="Ngành hàng"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  value={spAudience}
                  onChange={(e) => setSpAudience(e.target.value)}
                  placeholder="Tệp khách hàng (VD: Da nhạy cảm)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  disabled={!canEdit}
                  value={spPrice}
                  onChange={(e) => setSpPrice(e.target.value)}
                  placeholder="Giá niêm yết (VNĐ)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  disabled={!canEdit}
                  value={spSalePrice}
                  onChange={(e) => setSpSalePrice(e.target.value)}
                  placeholder="Giá ưu đãi (nếu có)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={spUspText}
                onChange={(e) => setSpUspText(e.target.value)}
                placeholder="Điểm nổi bật / USP (mỗi dòng 1 ý)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={spProsText}
                  onChange={(e) => setSpProsText(e.target.value)}
                  placeholder="Ưu điểm review (mỗi dòng 1 ý)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={spConsText}
                  onChange={(e) => setSpConsText(e.target.value)}
                  placeholder="Nhược điểm / Lưu ý khách"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                disabled={!canEdit}
                value={spCompareTarget}
                onChange={(e) => setSpCompareTarget(e.target.value)}
                placeholder="Đối thủ / Sản phẩm so sánh (tùy chọn)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="url"
                disabled={!canEdit}
                value={spUrl}
                onChange={(e) => setSpUrl(e.target.value)}
                placeholder="Link sản phẩm / Affiliate (https://...)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                disabled={!canEdit}
                value={spImagesText}
                onChange={(e) => setSpImagesText(e.target.value)}
                placeholder="URL ảnh sản phẩm (mỗi dòng 1 link ảnh HTTPS)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={!canEdit || savingProduct}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {savingProduct ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Lưu vào Kho Sản Phẩm</span>
            </button>
          </form>

          {/* Danh sách sản phẩm */}
          <div className="lg:col-span-7 space-y-3">
            {products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
                <Package className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">Chưa có sản phẩm nào trong kho</p>
                <p className="text-[11px] text-slate-500">
                  Thêm sản phẩm hoặc dán link sản phẩm bên trái để tái sử dụng thông số, USP và góc review khi viết bài đa kênh.
                </p>
              </div>
            ) : (
              products.map((prod) => (
                <div
                  key={prod.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          {prod.category}
                        </span>
                        {prod.salePriceVnd ? (
                          <span className="text-xs font-bold text-emerald-700">
                            {formatVnd(prod.salePriceVnd)}{' '}
                            <span className="line-through text-slate-400 font-normal">
                              {formatVnd(prod.priceVnd)}
                            </span>
                          </span>
                        ) : (
                          prod.priceVnd > 0 && (
                            <span className="text-xs font-bold text-slate-800">
                              {formatVnd(prod.priceVnd)}
                            </span>
                          )
                        )}
                      </div>
                      <h5 className="text-sm font-bold text-slate-900">{prod.name}</h5>
                      {prod.targetAudience && (
                        <p className="text-[11px] text-slate-500">
                          Đối tượng: <strong>{prod.targetAudience}</strong>
                        </p>
                      )}
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(prod.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title="Xóa sản phẩm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {prod.uspPoints.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {prod.uspPoints.slice(0, 4).map((u, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700"
                        >
                          {u}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => sendProductToStudio(prod, 'product_review')}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>Viết bài Review SP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendProductToStudio(prod, 'pr_article')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <span>Viết bài PR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendProductToStudio(prod, 'video_script_3s')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <span>Kịch bản Video 3s</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLpTitle(prod.name);
                        setLpProductId(prod.id);
                        setLpCtaUrl(prod.affiliateUrl || prod.destinationUrl || '');
                        setLpHeroImage(prod.imageUrls[0] || '');
                        setLpHighlightsText(prod.uspPoints.join('\n'));
                        setActiveTab('landing');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Globe className="w-3 h-3" />
                      <span>Tạo Trang Đích</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {!loading && activeTab === 'campaigns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleCreateCampaign}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3"
          >
            <h4 className="text-sm font-bold text-slate-900">Tạo Chiến Dịch Marketing</h4>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={cdName}
              onChange={(e) => setCdName(e.target.value)}
              placeholder="Tên chiến dịch (VD: Chiến dịch 12.12 Serum B5)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              disabled={!canEdit}
              value={cdGoal}
              onChange={(e) => setCdGoal(e.target.value as CampaignGoal)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              {Object.entries(GOAL_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            <select
              disabled={!canEdit}
              value={cdProductId}
              onChange={(e) => setCdProductId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              <option value="">-- Gắn sản phẩm (tùy chọn) --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] font-medium text-slate-600">
                Ngày bắt đầu
                <input
                  type="date"
                  value={cdStart}
                  onChange={(e) => setCdStart(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="text-[11px] font-medium text-slate-600">
                Ngày kết thúc
                <input
                  type="date"
                  value={cdEnd}
                  onChange={(e) => setCdEnd(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={!canEdit || savingCampaign}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {savingCampaign ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Tạo Chiến Dịch</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {campaigns.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                Chưa có chiến dịch nào. Tạo chiến dịch để tự động gắn mã `utm_campaign` cho bài đăng và link rút gọn.
              </div>
            ) : (
              campaigns.map((c) => {
                const linkedProd = products.find((p) => p.id === c.productId);
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {GOAL_LABELS[c.goal]}
                        </span>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                          utm_campaign={c.utmCampaign}
                        </code>
                      </div>
                      <h5 className="text-sm font-bold text-slate-900">{c.name}</h5>
                      <p className="text-[11px] text-slate-500">
                        {linkedProd ? `SP: ${linkedProd.name}` : 'Chưa gắn sản phẩm'}
                        {c.startDate || c.endDate ? ` · ${c.startDate || '...'} → ${c.endDate || '...'}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {linkedProd && (
                        <button
                          type="button"
                          onClick={() =>
                            sendProductToStudio(
                              linkedProd,
                              c.goal === 'pr' ? 'pr_article' : 'product_review',
                              c.id
                            )
                          }
                          className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                        >
                          Lên bài chiến dịch
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCampaign(c.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {!loading && activeTab === 'landing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleCreateLandingPage}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3"
          >
            <h4 className="text-sm font-bold text-slate-900">
              Tạo Trang Đích / Bio Link Bán Hàng
            </h4>
            <p className="text-[11px] text-slate-500">
              Xuất bản ngay trang giới thiệu ngắn gọn tại <code>/trang-dich/ten-trang</code> để gắn vào Bio TikTok, bình luận Facebook hoặc Zalo OA.
            </p>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={lpTitle}
              onChange={(e) => setLpTitle(e.target.value)}
              placeholder="Tiêu đề trang đích"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              disabled={!canEdit}
              value={lpSubtitle}
              onChange={(e) => setLpSubtitle(e.target.value)}
              placeholder="Mô tả ngắn / Ưu đãi nổi bật"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                disabled={!canEdit}
                value={lpCtaLabel}
                onChange={(e) => setLpCtaLabel(e.target.value)}
                placeholder="Chữ trên nút bấm"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="color"
                disabled={!canEdit}
                value={lpThemeColor}
                onChange={(e) => setLpThemeColor(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 p-1 bg-white cursor-pointer"
                title="Màu nút bấm"
              />
            </div>
            <input
              type="url"
              required
              disabled={!canEdit}
              value={lpCtaUrl}
              onChange={(e) => setLpCtaUrl(e.target.value)}
              placeholder="Link đích khi khách bấm nút (TikTok Shop / Zalo / Web)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="url"
              disabled={!canEdit}
              value={lpHeroImage}
              onChange={(e) => setLpHeroImage(e.target.value)}
              placeholder="Link ảnh bìa HTTPS (tùy chọn)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              disabled={!canEdit}
              value={lpHighlightsText}
              onChange={(e) => setLpHighlightsText(e.target.value)}
              placeholder="Các điểm cam kết / ưu đãi (mỗi dòng 1 ý)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!canEdit || savingLanding}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {savingLanding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>Xuất Bản Trang Đích</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {landingPages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                Chưa có trang đích bán hàng nào. Tạo trang đầu tiên ở cột bên trái để lấy link công khai.
              </div>
            ) : (
              landingPages.map((lp) => {
                const publicUrl =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/trang-dich/${lp.slug}`
                    : `/trang-dich/${lp.slug}`;
                return (
                  <div
                    key={lp.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h5 className="text-sm font-bold text-slate-900">{lp.title}</h5>
                        <p className="text-xs text-slate-500">{lp.subtitle || lp.ctaUrl}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700 tabular-nums">
                          {lp.viewsCount} lượt xem · {lp.ctaClicksCount} bấm CTA
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteLandingPage(lp.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      <code className="flex-1 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-indigo-700">
                        {publicUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText(lp.id, publicUrl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {copiedId === lp.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Sao chép</span>
                      </button>
                      <a
                        href={`/trang-dich/${lp.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                      >
                        <span>Mở trang</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {!loading && activeTab === 'links' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleCreateShortLink}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3"
          >
            <h4 className="text-sm font-bold text-slate-900">Tạo Link Rút Gọn & UTM Theo Kênh</h4>
            <p className="text-[11px] text-slate-500">
              Hệ thống tạo link <code>/lien-ket/ma-kenh</code> tự động gắn <code>utm_source</code> theo kênh để đo lượt bấm thật.
            </p>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={lkTitle}
              onChange={(e) => setLkTitle(e.target.value)}
              placeholder="Tên gợi nhớ (VD: Link Bio TikTok Serum B5)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="url"
              required
              disabled={!canEdit}
              value={lkDestUrl}
              onChange={(e) => setLkDestUrl(e.target.value)}
              placeholder="URL đích (https://...)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                disabled={!canEdit}
                value={lkChannel}
                onChange={(e) => setLkChannel(e.target.value as ChannelId)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {ALL_CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {CHANNEL_META[ch].shortLabel}
                  </option>
                ))}
              </select>
              <select
                disabled={!canEdit}
                value={lkCampaignId}
                onChange={(e) => setLkCampaignId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="">-- Chiến dịch --</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <select
              disabled={!canEdit}
              value={lkProductId}
              onChange={(e) => setLkProductId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              <option value="">-- Sản phẩm (tùy chọn) --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!canEdit || savingLink}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {savingLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              <span>Tạo Link Rút Gọn UTM</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {shortLinks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                Chưa có link rút gọn nào. Tạo link gắn UTM để biết kênh nào mang lại lượt bấm nhiều nhất.
              </div>
            ) : (
              shortLinks.map((lnk) => {
                const shortUrl =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/lien-ket/${lnk.code}`
                    : `/lien-ket/${lnk.code}`;
                return (
                  <div
                    key={lnk.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {lnk.channel ? CHANNEL_META[lnk.channel].shortLabel : lnk.utmSource}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            utm_campaign={lnk.utmCampaign}
                          </span>
                        </div>
                        <h5 className="text-sm font-bold text-slate-900 mt-1">{lnk.title}</h5>
                        <p className="text-[11px] text-slate-500 truncate">{lnk.destinationUrl}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700 tabular-nums">
                          {lnk.clicksCount} clicks
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteShortLink(lnk.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1.5 border-t border-slate-100">
                      <code className="flex-1 truncate rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-indigo-700">
                        {shortUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText(lnk.id, shortUrl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {copiedId === lnk.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Sao chép</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
