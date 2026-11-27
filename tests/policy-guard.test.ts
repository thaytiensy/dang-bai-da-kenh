import { describe, expect, it } from 'vitest';
import { evaluatePolicyGuard, resolvePolicyMode } from '@/core/index';

describe('policy-guard', () => {
  it('resolves strict_ecommerce for TikTok and social_brand for Facebook/Zalo/IG/Threads/YT', () => {
    expect(resolvePolicyMode('tiktok')).toBe('strict_ecommerce');
    expect(resolvePolicyMode('facebook')).toBe('social_brand');
    expect(resolvePolicyMode('facebook', true)).toBe('strict_ecommerce');
    expect(resolvePolicyMode('zalo')).toBe('social_brand');
    expect(resolvePolicyMode('instagram')).toBe('social_brand');
    expect(resolvePolicyMode('threads')).toBe('social_brand');
    expect(resolvePolicyMode('youtube_shorts')).toBe('social_brand');
  });

  it('blocks all 5 banned categories in strict_ecommerce with pure Vietnamese messages', () => {
    const sample =
      'Siêu phẩm số 1 thị trường, diệt khuẩn 100% và điều trị dứt điểm. Hàng rep 1:1. Nhắn zalo 0912345678 hoặc vào https://myshop.vn/deal để chốt, chấm hóng ngay.';

    const res = evaluatePolicyGuard(sample, {
      mode: 'strict_ecommerce',
      platform: 'tiktok',
    });

    expect(res.passed).toBe(false);
    expect(res.modeLabel).toBe('Bán hàng nghiêm ngặt');
    expect(res.blockingCount).toBeGreaterThanOrEqual(5);

    const categories = new Set(res.warnings.map((w) => w.category));
    expect(categories.has('absolute_overclaims')).toBe(true);
    expect(categories.has('medical_biological_claims')).toBe(true);
    expect(categories.has('copyright_counterfeit')).toBe(true);
    expect(categories.has('off_platform_redirection')).toBe(true);
    expect(categories.has('engagement_bait_and_spam')).toBe(true);

    for (const w of res.warnings) {
      expect(w.message).toContain('Phát hiện cụm từ');
      expect(w.severityLabel).toBe('Chặn đăng');
      expect(w.reason).not.toMatch(/hard block|engagement bait|Workspace/i);
    }

    expect(res.safe_replacements['số 1']).toBeDefined();
    expect(res.safe_replacements['điều trị']).toBeDefined();
    expect(res.sanitizedText).not.toContain('0912345678');
    expect(res.sanitizedText).not.toContain('https://myshop.vn/deal');
    expect(res.sanitizedText).toContain('[đã ẩn số điện thoại]');
  });

  it('does not block off-platform phone/Zalo in social_brand but warns on naked URL in Facebook caption', () => {
    const fbPost =
      'Bình giữ nhiệt inox 304 dung tích 500ml giá 189.000đ. Nhắn zalo 0912345678 hoặc xem tại https://shop.example.com/binh';

    const res = evaluatePolicyGuard(fbPost, {
      mode: 'social_brand',
      platform: 'facebook',
    });

    expect(res.passed).toBe(true);
    expect(res.modeLabel).toBe('Thương hiệu mạng xã hội');
    expect(res.blockingCount).toBe(0);
    expect(res.warningCount).toBeGreaterThanOrEqual(1);
    expect(res.warnings[0]?.severity).toBe('warning');
    expect(res.warnings[0]?.severityLabel).toBe('Cảnh báo');
    expect(res.warnings[0]?.message).toContain('bình luận đầu tiên');
    expect(res.detectedExternalUrls).toContain('https://shop.example.com/binh');
  });

  it('blocks counterfeit terms even in social_brand mode without safe replacement', () => {
    const res = evaluatePolicyGuard('Túi hàng rep 1:1 like auth giá rẻ', {
      mode: 'social_brand',
      platform: 'facebook',
    });

    expect(res.passed).toBe(false);
    expect(res.warnings.some((w) => w.category === 'copyright_counterfeit')).toBe(
      true
    );
  });

  it('enforces workspace-specific custom banned terms', () => {
    const res = evaluatePolicyGuard('Sản phẩm đối thủ ABC dùng rất chán', {
      mode: 'social_brand',
      bannedCustomTerms: ['đối thủ ABC'],
    });

    expect(res.passed).toBe(false);
    expect(res.warnings.some((w) => w.category === 'workspace_custom_ban')).toBe(
      true
    );
  });
});
