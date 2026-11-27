import { describe, expect, it } from 'vitest';
import {
  generateMultiChannelContent,
  generateQuickPostPack,
  WorkspaceBrandContext,
} from '@/core/index';

const WORKSPACE: WorkspaceBrandContext = {
  workspaceId: 'ws_demo_shop',
  brandName: 'Gia Dụng Xanh',
  defaultTone: 'soft_sell',
  brandHashtag: '#GiaDungXanh',
  websiteOrShopUrl: 'https://giadungxanh.vn/binh-500ml',
  logo: {
    url: 'https://cdn.giadungxanh.vn/logo.png',
    width: 240,
    height: 80,
  },
};

describe('quick-post-pack', () => {
  it('generates pure Vietnamese JSON and Markdown pack files (goi-dang-nhanh.json & goi-dang-nhanh-<kenh>.md)', async () => {
    const gen = await generateMultiChannelContent({
      rawInput:
        'Bình giữ nhiệt inox 304 500ml giữ đá 12 tiếng giá 189.000đ. Xem thêm https://giadungxanh.vn/binh-500ml',
      workspaceBrandContext: WORKSPACE,
      preferFallback: true,
    });

    const output = generateQuickPostPack({
      workspaceBrandContext: WORKSPACE,
      generationResult: gen,
      mediaAssets: [
        {
          id: 'vid_1',
          filename: 'review-binh-500ml.mp4',
          downloadUrl: 'https://r2.giadungxanh.vn/review-binh-500ml.mp4',
          kind: 'video',
          mimeType: 'video/mp4',
          width: 1080,
          height: 1920,
          fileSizeBytes: 18 * 1024 * 1024,
          durationSec: 25,
        },
      ],
    });

    expect(output.jsonFileName).toBe('goi-dang-nhanh.json');
    expect(output.markdownFileName).toBe('goi-dang-nhanh.md');
    expect(Object.keys(output.channelFiles)).toEqual([
      'goi-dang-nhanh-nhom-facebook.md',
      'goi-dang-nhanh-facebook-ca-nhan.md',
      'goi-dang-nhanh-zalo-ca-nhan.md',
      'goi-dang-nhanh-tiktok-gio-hang.md',
    ]);

    expect(output.pack.workspaceId).toBe('ws_demo_shop');
    expect(output.pack.toneLabel).toBe('Bán hàng khéo léo');
    expect(output.pack.items.map((i) => i.channel)).toEqual([
      'fb_group',
      'fb_personal',
      'zalo_personal',
      'tiktok_shop_cart',
    ]);

    const fbGroup = output.pack.items.find((i) => i.channel === 'fb_group');
    expect(fbGroup?.channelLabel).toBe('Nhóm Facebook');
    expect(fbGroup?.markdownFileName).toBe('goi-dang-nhanh-nhom-facebook.md');
    expect(fbGroup?.firstCommentText).toContain('https://giadungxanh.vn/binh-500ml');
    expect(fbGroup?.captionReadyToCopy).not.toContain('https://giadungxanh.vn/binh-500ml');

    const tiktokShop = output.pack.items.find(
      (i) => i.channel === 'tiktok_shop_cart'
    );
    expect(tiktokShop?.channelLabel).toBe('TikTok gắn giỏ hàng');
    expect(tiktokShop?.policyMode).toBe('strict_ecommerce');
    expect(tiktokShop?.policyModeLabel).toBe('Bán hàng nghiêm ngặt');
    expect(tiktokShop?.script).toBeTruthy();
    expect(tiktokShop?.mediaFiles[0]?.processingPlan.watermarkPlan.x).toBe(64);
    expect(tiktokShop?.mediaFiles[0]?.processingPlan.watermarkPlan.y).toBe(190);

    // Kiểm tra đầu ra thuần tiếng Việt, không lẫn nhãn tiếng Anh thừa
    const parsedJson = JSON.parse(output.json);
    expect(parsedJson.brandName).toBe('Gia Dụng Xanh');
    expect(output.markdown).toContain('# Gói Đăng Nhanh — Gia Dụng Xanh');
    expect(output.markdown).toContain('### Nội dung sao chép nhanh');
    expect(output.markdown).toContain('### Danh sách tải ảnh và video');
    expect(output.markdown).toContain('### Các bước thực hiện');
    expect(output.markdown).toContain('https://r2.giadungxanh.vn/review-binh-500ml.mp4');
    expect(output.markdown).not.toMatch(
      /Quick-Post Pack|Pack ID|Workspace|Text-on-screen|First Comment|Alt Text|Checklist|auto-convert/
    );

    const singleChannelMd = output.channelFiles['goi-dang-nhanh-tiktok-gio-hang.md'];
    expect(singleChannelMd).toContain('# Gói Đăng Nhanh — TikTok gắn giỏ hàng (Gia Dụng Xanh)');
    expect(singleChannelMd).toContain('Bán hàng nghiêm ngặt');
  });
});
