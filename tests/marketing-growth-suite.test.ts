import { describe, expect, it } from 'vitest';
import {
  CONTENT_FRAMEWORKS,
  generateMultiChannelContent,
} from '../src/core/index';
import { appRuntime, resetRuntimeForTests } from '../src/lib/services/app-runtime';

describe('Bộ công cụ PR, Marketing, Review SP, Link UTM & Trang đích', () => {
  it('sinh nội dung theo khung Bài PR (5W1H), Review SP và 3 phương án Hook A/B/C', async () => {
    const reviewRes = await generateMultiChannelContent({
      rawInput: 'Tinh chất cấp ẩm B5 30ml giá 249.000đ giúp dịu da nhạy cảm.',
      workspaceBrandContext: {
        workspaceId: 'ws_test',
        brandName: 'Mộc Nhiên',
      },
      toneId: 'expert_share',
      frameworkId: 'product_review',
      productContext: {
        name: 'Tinh chất B5 30ml',
        priceVnd: 249000,
        pros: ['Thấm nhanh không bết dính', 'Dịu da sau 1 tuần'],
        cons: ['Dung tích 30ml hơi nhỏ với người dùng nhiều'],
        buyerPersona: 'Da nhạy cảm',
      },
      preferFallback: true,
    });

    expect(CONTENT_FRAMEWORKS.product_review.label).toContain('Review');
    expect(reviewRes.frameworkId).toBe('product_review');
    expect(reviewRes.abHooks).toHaveLength(3);
    expect(reviewRes.variants.facebook.content).toContain('[Ưu điểm thực tế]');
    expect(reviewRes.variants.facebook.content).toContain('[Điểm cần cân nhắc]');

    const prRes = await generateMultiChannelContent({
      rawInput: 'Ra mắt dòng sản phẩm mới giá 350.000đ cho dân văn phòng.',
      workspaceBrandContext: {
        workspaceId: 'ws_test',
        brandName: 'Mộc Nhiên',
      },
      toneId: 'soft_sell',
      frameworkId: 'pr_article',
      preferFallback: true,
    });
    expect(prRes.variants.facebook.content).toContain('Mộc Nhiên');
  });

  it('quản lý Kho Sản Phẩm, Chiến Dịch, Trang Đích, Link Rút Gọn UTM & Chỉ Số Hiệu Quả', async () => {
    resetRuntimeForTests();
    const { workspace } = await appRuntime.registerUser({
      email: 'marketing-test@dangbaidakenh.vn',
      password: 'Password123!',
      fullName: 'Chuyên viên Marketing',
      workspaceName: 'Cửa hàng Thử nghiệm',
    });

    const product = await appRuntime.createProduct(workspace.id, {
      name: 'Kem chống nắng Mộc Nhiên 50ml',
      priceVnd: 320000,
      salePriceVnd: 269000,
      uspPoints: ['Nâng tông tự nhiên', 'Không vón cục dưới lớp nền'],
      pros: ['Nhẹ mặt'],
      cons: ['Cần tẩy trang kỹ cuối ngày'],
      targetAudience: 'Nhân viên văn phòng',
      destinationUrl: 'https://shop.example.com/kcn-50ml',
    });
    expect(product.id).toMatch(/^sp_/);

    const campaign = await appRuntime.createCampaign(workspace.id, {
      productId: product.id,
      name: 'Chiến dịch Mùa Hè 2026',
      goal: 'review',
    });
    expect(campaign.utmCampaign).toBe('chien-dich-mua-he-2026');

    const landing = await appRuntime.createLandingPage(workspace.id, {
      productId: product.id,
      campaignId: campaign.id,
      title: 'Ưu đãi Kem chống nắng Mộc Nhiên',
      subtitle: 'Giảm còn 269.000đ hôm nay',
      ctaLabel: 'Đặt mua ngay',
      ctaUrl: 'https://shop.example.com/kcn-50ml',
      highlights: ['Chính hãng 100% nguyên seal', 'Đổi trả trong 7 ngày'],
    });
    expect(landing.slug).toContain('uu-dai-kem-chong-nang-moc-nhien');

    const publicView = await appRuntime.getPublicLandingPageBySlug(landing.slug, true);
    expect(publicView?.viewsCount).toBe(1);
    await appRuntime.trackLandingPageCtaClick(landing.slug);

    const shortLink = await appRuntime.createShortLink(workspace.id, {
      title: 'Link Facebook Review KCN',
      destinationUrl: `https://dangbaidakenh.vn/trang-dich/${landing.slug}`,
      channel: 'facebook',
      campaignId: campaign.id,
      productId: product.id,
    });
    const tracked = await appRuntime.resolveAndTrackShortLink(shortLink.code, {
      referrer: 'https://facebook.com',
    });
    expect(tracked?.targetUrl).toContain('utm_source=facebook');
    expect(tracked?.targetUrl).toContain('utm_campaign=chien-dich-mua-he-2026');

    const overview = await appRuntime.getAnalyticsOverview(workspace.id);
    expect(overview.summary.totalShortLinkClicks).toBe(1);
    expect(overview.summary.totalLandingViews).toBe(1);
    expect(overview.summary.totalLandingCtaClicks).toBe(1);
  });
});
