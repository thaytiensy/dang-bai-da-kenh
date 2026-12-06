import { describe, expect, it } from 'vitest';
import {
  SYSTEM_BOTS,
  computeBotFleetFromStats,
  getBotById,
  getTotalSystemTokensSaved,
} from '@/core/app-builder/bot-registry';
import {
  createInitialSpec,
  detectIndustryFromText,
  processConsultationDialogue,
} from '@/core/app-builder/consultant-engine';
import { generateApplicationSources } from '@/core/app-builder/app-generator';
import { buildCampaignFromGeneratedApp } from '@/core/app-builder/campaign-linker';
import type { Workspace } from '@/types/saas';

const sampleWorkspace: Workspace = {
  id: 'ws-test-app',
  name: 'Cửa Hàng Xopart',
  slug: 'xopart',
  plan: 'PRO',
  role: 'OWNER',
  environmentMode: 'SANDBOX',
  brandProfile: {
    shopName: 'Xopart Decor',
    handle: '@xopart',
    niche: 'Đồ gia dụng & App',
    watermarkText: '@xopart',
    watermarkPosition: 'bottom-right',
    coverThemeColor: '#4f46e5',
    defaultHashtags: ['#Xopart', '#TạoApp'],
    tiktokShopProductTitle: 'App Quản Lý Tiệm Bánh',
    tiktokShopPriceVnd: 1890000,
  },
  usage: {
    channelsUsed: 6,
    postsThisMonth: 15,
    aiGenerationsThisMonth: 30,
    membersCount: 4,
  },
  members: [],
  channels: [],
};

describe('Hệ Thống 7 Bot AI & Xưởng Tạo App Tự Động', () => {
  it('quản lý đầy đủ 7 bot chuyên trách với nhiệm vụ và chỉ số tiết kiệm token', () => {
    expect(SYSTEM_BOTS).toHaveLength(7);

    const minh = getBotById('minh');
    const thao = getBotById('thao');
    const thuat = getBotById('thuat');
    const phong = getBotById('phong');

    expect(minh?.name).toBe('Minh');
    expect(minh?.title).toContain('Tổng Điều Hành');
    expect(thao?.name).toBe('Thảo');
    expect(thao?.title).toContain('Tư Vấn Khách Hàng');
    expect(thuat?.name).toBe('Thuật');
    expect(thuat?.title).toContain('Viết App');
    expect(phong?.name).toBe('Phong');
    expect(phong?.title).toContain('Đăng Bài Đa Kênh');

    const initialStats = getTotalSystemTokensSaved();
    expect(initialStats.totalTokensSaved).toBe(0);
    expect(initialStats.activeBotsCount).toBe(7);

    const populatedBots = computeBotFleetFromStats({
      generatedAppsCount: 2,
      postsCount: 4,
      postsWithMediaCount: 3,
      variantsCount: 12,
      succeededJobsCount: 5,
      aiGenerationsCount: 6,
      publishedDestinationsCount: 1,
    });
    const realStats = getTotalSystemTokensSaved(populatedBots);
    expect(realStats.totalTokensSaved).toBeGreaterThan(0);
    expect(realStats.averageSavingsPercent).toBe(68);
  });

  it('nhận diện chính xác ngành nghề kinh doanh từ hội thoại tự nhiên', () => {
    expect(detectIndustryFromText('Tôi cần làm app cho tiệm bánh ngọt có menu')).toBe('fnb');
    expect(detectIndustryFromText('Làm shop mỹ phẩm bán hàng trên TikTok Shop')).toBe('ecommerce');
    expect(detectIndustryFromText('Làm ứng dụng luyện thi toán cho học sinh')).toBe('education');
    expect(detectIndustryFromText('Ứng dụng đặt lịch hẹn spa làm móng')).toBe('beauty_spa');
    expect(detectIndustryFromText('Sổ ghi chép bán lẻ quản lý tồn kho')).toBe('retail_inventory');
    expect(detectIndustryFromText('Hệ thống đặc thù riêng')).toBe('custom');
  });

  it('xử lý đối thoại tư vấn của Thảo và trích xuất đặc tả kỹ thuật (Spec)', () => {
    const res1 = processConsultationDialogue('Tôi muốn làm app quản lý tiệm bánh ngọt có đặt món');
    expect(res1.message.sender).toBe('thao');
    expect(res1.updatedSpec.industry).toBe('fnb');
    expect(res1.updatedSpec.features.length).toBeGreaterThanOrEqual(4);
    expect(res1.tokensOptimized.savedPercent).toBe(68);

    const res2 = processConsultationDialogue('Chốt, làm đi em', res1.updatedSpec, 3);
    expect(res2.isReadyToBuild).toBe(true);
    expect(res2.message.text).toContain('Thuật');
  });

  it('sinh mã nguồn HTML5, React và Live Sandbox hoàn chỉnh từ Spec', () => {
    const spec = createInitialSpec('fnb', 'Tiệm Bánh Hạnh Phúc');
    const app = generateApplicationSources(spec, 'ws-test-app');

    expect(app.status).toBe('READY');
    expect(app.htmlSource).toContain('<!DOCTYPE html>');
    expect(app.htmlSource).toContain('Tiệm Bánh Hạnh Phúc');
    expect(app.htmlSource).toContain('renderList');
    expect(app.reactSource).toContain('export default function');
    expect(app.tokenStats.savingsPercent).toBeGreaterThanOrEqual(60);
    expect(app.previewUrl).toContain('data:text/html');
  });

  it('chuyển đổi App vừa tạo thành chiến dịch bài đăng 6 kênh tự động', () => {
    const spec = createInitialSpec('fnb', 'Tiệm Bánh Hạnh Phúc');
    const app = generateApplicationSources(spec, 'ws-test-app');
    const campaign = buildCampaignFromGeneratedApp(app, sampleWorkspace);

    expect(campaign.title).toContain('Tiệm Bánh Hạnh Phúc');
    expect(campaign.variants.facebook.enabled).toBe(true);
    expect(campaign.variants.tiktok.enabled).toBe(true);
    expect(campaign.variants.youtube.enabled).toBe(true);
    expect(campaign.variants.instagram.enabled).toBe(true);
    expect(campaign.variants.threads.enabled).toBe(true);
    expect(campaign.variants.zalo.enabled).toBe(true);
    expect(campaign.assignedBots.channelPublisher).toContain('Phong');
    expect(campaign.assignedBots.seoAuditor).toContain('Nam');
  });
});
