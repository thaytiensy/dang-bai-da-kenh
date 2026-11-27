import { describe, expect, it } from 'vitest';
import {
  AI_CONTENT_ENGINE_CONFIG,
  CHANNEL_IDS,
  CROP_MODE_LABELS,
  getPlatformSeoRule,
  getTonePreset,
  POLICY_MODE_LABELS,
  POLISH_PASS_4_STEPS,
  TONE_IDS,
  TONE_LABELS,
  TONE_PRESETS,
} from '@/core/index';

describe('content-config', () => {
  it('contains all 6 channels in platform_seo_rules and platform_voice_adapters', () => {
    for (const channel of CHANNEL_IDS) {
      const seo = getPlatformSeoRule(channel);
      expect(seo.search_intent).toBeTruthy();
      expect(seo.structure.hook).toBeTruthy();
      expect(AI_CONTENT_ENGINE_CONFIG.platform_voice_adapters[channel]).toBeDefined();
    }
  });

  it('includes 5 tone presets including sharp_opinion (Góc nhìn thẳng)', () => {
    expect(TONE_PRESETS).toHaveLength(5);
    expect(TONE_IDS).toContain('sharp_opinion');

    const sharp = getTonePreset('sharp_opinion');
    expect(sharp.name).toBe('Góc nhìn thẳng');
    expect(sharp.lexical_choices.use.length).toBeGreaterThan(0);
    expect(sharp.lexical_choices.avoid.length).toBeGreaterThan(0);
    expect(sharp.cta_style).toBeTruthy();
  });

  it('includes Trang 4-step polishPassPrompt and pure Vietnamese display labels', () => {
    expect(POLISH_PASS_4_STEPS).toHaveLength(4);
    expect(AI_CONTENT_ENGINE_CONFIG.polishPassPrompt.steps).toHaveLength(4);
    expect(AI_CONTENT_ENGINE_CONFIG.polishPassPrompt.template).toContain('4 bước');

    expect(TONE_LABELS.soft_sell).toBe('Bán hàng khéo léo');
    expect(TONE_LABELS.expert_share).toBe('Chia sẻ chuyên gia');
    expect(TONE_LABELS.sharp_opinion).toBe('Góc nhìn thẳng');
    expect(CROP_MODE_LABELS.smart_focus).toBe('Căn tâm thông minh');
    expect(CROP_MODE_LABELS.pad_blur_bg).toBe('Giữ khung + Nền mờ');
    expect(CROP_MODE_LABELS.manual_crop).toBe('Cắt thủ công');
    expect(POLICY_MODE_LABELS.strict_ecommerce).toBe('Bán hàng nghiêm ngặt');
    expect(POLICY_MODE_LABELS.social_brand).toBe('Thương hiệu mạng xã hội');
  });
});
