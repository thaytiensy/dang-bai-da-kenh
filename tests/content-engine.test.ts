import { describe, expect, it } from 'vitest';
import {
  CHANNEL_IDS,
  generateMultiChannelContent,
  splitIntoThreads,
  TONE_IDS,
  WorkspaceBrandContext,
} from '@/core/index';

const TENANT_A: WorkspaceBrandContext = {
  workspaceId: 'ws_bep_nha_an',
  brandName: 'Bếp Nhà An',
  defaultTone: 'soft_sell',
  brandKeywords: ['đồ gia dụng inox 304', 'bình giữ nhiệt văn phòng'],
  brandHashtag: '#BepNhaAn',
  websiteOrShopUrl: 'https://bepnhaan.vn/binh-giu-nhiet-500ml',
};

const TENANT_B: WorkspaceBrandContext = {
  workspaceId: 'ws_tech_minimal',
  brandName: 'Minimal Gear',
  defaultTone: 'sharp_opinion',
  brandKeywords: ['bình giữ nhiệt minimal'],
  brandHashtag: '#MinimalGear',
};

const SAMPLE_RAW_INPUT =
  'Trong thế giới hiện đại ngày nay, Bình giữ nhiệt inox 304 dung tích 500ml là giải pháp hoàn hảo. Test bỏ đá từ 7h sáng tới 7h tối (12 tiếng) vẫn còn đá lách tách. Nắp có gioăng silicone bỏ balo không rỉ nước. Giá 189.000đ. Xem thêm tại https://bepnhaan.vn/binh-giu-nhiet-500ml. Còn chần chờ gì nữa!';

describe('content-engine', () => {
  it('generates all 6 platform variants via deterministicFallbackGenerator with Brand Context & AI quota', async () => {
    const res = await generateMultiChannelContent({
      rawInput: SAMPLE_RAW_INPUT,
      workspaceBrandContext: TENANT_A,
      preferFallback: true,
    });

    expect(res.providerMode).toBe('deterministic_fallback');
    expect(res.workspaceId).toBe(TENANT_A.workspaceId);
    expect(res.brandName).toBe(TENANT_A.brandName);
    expect(res.toneId).toBe('soft_sell');
    expect(res.aiCreditsUsed).toBe(1);
    expect(res.usageTokens.totalTokens).toBeGreaterThan(0);

    for (const ch of CHANNEL_IDS) {
      const v = res.variants[ch];
      expect(v).toBeDefined();
      expect(v.workspaceId).toBe(TENANT_A.workspaceId);
      // Preserves original numbers/prices
      const fullText = `${v.content} ${v.script ?? ''} ${v.titleOrCover ?? ''}`;
      expect(fullText).toContain('500ml');
      expect(fullText).toContain('189.000đ');
      // Strips AI clichés
      expect(fullText).not.toContain('Trong thế giới hiện đại ngày nay');
      expect(fullText).not.toContain('giải pháp hoàn hảo');
      expect(fullText).not.toContain('Còn chần chờ gì nữa');
    }

    // Facebook & Instagram must move external URL to First Comment, not inside body
    expect(res.variants.facebook.content).not.toContain('https://bepnhaan.vn');
    expect(res.variants.facebook.extraSeoFields.firstComment).toContain(
      'https://bepnhaan.vn/binh-giu-nhiet-500ml'
    );
    expect(res.variants.instagram.content).not.toContain('https://bepnhaan.vn');
    expect(res.variants.instagram.extraSeoFields.altText).toContain('Bếp Nhà An');

    // TikTok strict_ecommerce clean & avoids spam tags
    expect(res.variants.tiktok.policyMode).toBe('strict_ecommerce');
    expect(res.variants.tiktok.policyCheck.passed).toBe(true);
    expect(res.variants.tiktok.hashtags).not.toContain('#fyp');
    expect(res.variants.tiktok.hashtags).not.toContain('#xuhuong');
    expect(res.variants.tiktok.extraSeoFields.textOnScreen).toBeTruthy();

    // YouTube Shorts title <= 60 chars and includes #shorts
    expect((res.variants.youtube_shorts.titleOrCover ?? '').length).toBeLessThanOrEqual(
      60
    );
    expect(res.variants.youtube_shorts.hashtags).toContain('#shorts');
  });

  it('isolates Brand Context across workspaces and supports all 5 tones including sharp_opinion', async () => {
    const resB = await generateMultiChannelContent({
      rawInput:
        'Bình giữ nhiệt inox 304 500ml giữ đá 12 tiếng, nắp gioăng silicone kín nước, giá 189.000đ.',
      workspaceBrandContext: TENANT_B,
      preferFallback: true,
    });

    expect(resB.workspaceId).toBe('ws_tech_minimal');
    expect(resB.toneId).toBe('sharp_opinion');
    expect(resB.variants.facebook.content).toContain('Minimal Gear');
    expect(resB.variants.facebook.content).toContain('Nói thẳng là');
    expect(resB.variants.facebook.hashtags).toContain('#MinimalGear');

    // Verify all 5 tones run cleanly
    for (const tone of TONE_IDS) {
      const r = await generateMultiChannelContent({
        rawInput: 'Áo thun cotton 250gsm form boxy giá 220.000đ.',
        workspaceBrandContext: TENANT_B,
        toneId: tone,
        platforms: ['facebook'],
        preferFallback: true,
      });
      expect(r.variants.facebook.toneId).toBe(tone);
      expect(r.variants.facebook.content.length).toBeGreaterThan(30);
    }
  });

  it('auto-splits Threads posts exceeding 500 characters into clean threadParts <= 500 chars each', async () => {
    const longInput =
      'Bình giữ nhiệt inox 304 dung tích 500ml giá 189.000đ. ' +
      'Sáng 7h mình bỏ đầy đá viên mang đi làm tới 7h tối về mở ra vẫn còn đá lách tách đủ 12 tiếng. ' +
      'Phần nắp làm có gioăng silicone cực khít nên bỏ chung trong balo với laptop và sổ tay cả ngày vẫn khô ráo không rỉ một giọt nước nào. ' +
      'Vỏ ngoài phủ sơn nhám cầm chắc tay, không bị đọng hơi nước ra bàn làm việc gây ướt giấy tờ. ' +
      'Miệng bình đủ rộng để bỏ vừa đá viên cỡ lớn và dễ cọ rửa bằng cọ thông thường sau khi uống cà phê hay trà sữa. ' +
      'Trọng lượng bình khoảng 290g nên mang đi tập gym, đi học hay đi công tác đều gọn nhẹ.';

    const res = await generateMultiChannelContent({
      rawInput: longInput,
      workspaceBrandContext: TENANT_A,
      platforms: ['threads'],
      preferFallback: true,
    });

    const threads = res.variants.threads;
    expect(threads.threadParts).toBeDefined();
    expect((threads.threadParts ?? []).length).toBeGreaterThan(1);
    for (const part of threads.threadParts ?? []) {
      expect(part.length).toBeLessThanOrEqual(500);
    }
    expect(threads.content.length).toBeLessThanOrEqual(500);
  });

  it('splitIntoThreads splits long single-paragraph text safely under 500 chars', () => {
    const longText = Array.from({ length: 20 }, (_, i) =>
      `Đoạn kiểm thử thực tế số ${i + 1} với thông số 500ml và giá 189.000đ.`
    ).join(' ');
    const parts = splitIntoThreads(longText, 500);
    expect(parts.length).toBeGreaterThan(2);
    for (const p of parts) {
      expect(p.length).toBeLessThanOrEqual(500);
    }
  });

  it('uses injected LLM completer when available and falls back cleanly on error', async () => {
    const failingCompleter = async () => {
      throw new Error('Simulated rate limit');
    };
    const fallbackRes = await generateMultiChannelContent({
      rawInput: 'Bình giữ nhiệt 500ml giá 189.000đ.',
      workspaceBrandContext: TENANT_A,
      platforms: ['facebook'],
      llmCompleter: failingCompleter,
    });
    expect(fallbackRes.providerMode).toBe('deterministic_fallback');
    expect(fallbackRes.variants.facebook.content).toContain('500ml');

    const mockCompleter = async ({ systemPrompt }: { systemPrompt: string }) => {
      if (systemPrompt.includes('Extract facts')) {
        return {
          text: JSON.stringify({
            core_topic: 'Bình giữ nhiệt inox 304 500ml',
            primary_keyword: 'bình giữ nhiệt inox 304',
            secondary_keywords: ['bình 500ml'],
            facts: ['Dung tích 500ml', 'Giá 189.000đ'],
            price_or_offer: '189.000đ',
            target_audience: 'nhân viên văn phòng',
          }),
          usageTokens: { promptTokens: 50, completionTokens: 40, totalTokens: 90 },
        };
      }
      return {
        text: JSON.stringify({
          hook: 'Bình giữ nhiệt inox 304 500ml gọn nhẹ cho dân văn phòng.',
          content:
            'Bình giữ nhiệt inox 304 dung tích 500ml giá 189.000đ, bỏ balo đi làm rất tiện.',
          hashtags: ['#binhgiunhietinox304', '#BepNhaAn'],
        }),
        usageTokens: { promptTokens: 80, completionTokens: 60, totalTokens: 140 },
      };
    };

    const llmRes = await generateMultiChannelContent({
      rawInput: 'Bình giữ nhiệt inox 304 500ml giá 189.000đ.',
      workspaceBrandContext: TENANT_A,
      platforms: ['facebook'],
      llmCompleter: mockCompleter,
    });
    expect(llmRes.providerMode).toBe('llm');
    expect(llmRes.aiCreditsUsed).toBe(1);
    expect(llmRes.usageTokens.totalTokens).toBeGreaterThan(200);
    expect(llmRes.variants.facebook.content).toContain('189.000đ');
  });
});
