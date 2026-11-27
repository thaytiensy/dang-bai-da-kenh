import { describe, expect, it } from 'vitest';
import {
  CHANNEL_TOWER_CONFIG,
  NHAN_VAT_3D,
  ROOM_3D_LIST,
  deriveWorldSimulationState,
  getCharacterQuickActions,
  getCourierWaypointsForEvent,
} from '@/components/three/worldConfig';
import {
  detectOptimalRenderMode,
  getRenderQualityConfig,
  resolveRenderMode,
} from '@/components/three/renderPreferences';
import type { CalendarPostJob, Workspace } from '@/types/saas';

const sampleWorkspace: Workspace = {
  id: 'ws-test-1',
  name: 'Cửa hàng Mộc Nhiên',
  slug: 'moc-nhien',
  plan: 'PRO',
  role: 'OWNER',
  environmentMode: 'SANDBOX',
  brandProfile: {
    shopName: 'Mộc Nhiên Store',
    handle: '@mocnhien',
    niche: 'Mỹ phẩm',
    watermarkText: '@mocnhien',
    watermarkPosition: 'bottom-right',
    coverThemeColor: '#4f46e5',
    defaultHashtags: ['#MocNhien'],
    tiktokShopProductTitle: 'Sữa rửa mặt dịu nhẹ',
    tiktokShopPriceVnd: 189000,
  },
  usage: {
    channelsUsed: 4,
    postsThisMonth: 12,
    aiGenerationsThisMonth: 18,
    membersCount: 3,
  },
  members: [
    {
      id: 'm1',
      userId: 'u1',
      name: 'Nguyễn Văn A',
      email: 'a@mocnhien.vn',
      role: 'OWNER',
      joinedAt: '2026-11-20',
      status: 'ACTIVE',
    },
  ],
  channels: [
    {
      id: 'c1',
      workspaceId: 'ws-test-1',
      channel: 'facebook',
      displayName: 'FB Test',
      handle: '@mocnhien',
      status: 'SANDBOX',
      mode: 'SANDBOX',
      accountType: 'Facebook',
    },
    {
      id: 'c2',
      workspaceId: 'ws-test-1',
      channel: 'tiktok',
      displayName: 'TikTok Test',
      handle: '@mocnhien',
      status: 'DISCONNECTED',
      mode: 'SANDBOX',
      accountType: 'TikTok',
    },
  ],
};

const sampleJobs: CalendarPostJob[] = [
  {
    id: 'job-1',
    workspaceId: 'ws-test-1',
    idempotencyKey: 'key-1',
    title: 'Bài test lỗi',
    masterExcerpt: 'Nội dung test',
    scheduledAtUtc7: '2026-11-27 19:30',
    dayLabel: '27/11/2026',
    status: 'PARTIAL_FAILED',
    mode: 'SANDBOX',
    policyMode: 'strict_ecommerce',
    tone: 'soft_sell',
    channelResults: [],
    logs: [],
    createdBy: 'Nguyễn Văn A',
  },
];

describe('3D World Simulation & Room Mapping', () => {
  it('defines all 5 Vietnamese rooms and 6 channel towers', () => {
    expect(ROOM_3D_LIST.map((r) => r.id)).toEqual([
      'studio',
      'calendar',
      'channels',
      'logs',
      'billing',
    ]);
    expect(CHANNEL_TOWER_CONFIG).toHaveLength(6);
    expect(NHAN_VAT_3D).toHaveLength(8);
  });

  it('derives live character poses and Vietnamese status bubbles from workspace state', () => {
    const now = 1_700_000_000_000;
    const sim = deriveWorldSimulationState({
      activeSection: 'studio',
      workspace: sampleWorkspace,
      calendarJobs: sampleJobs,
      sceneEvent: {
        id: 1,
        type: 'optimize_ai',
        label: 'Tối ưu AI 3 lớp cho 6 kênh',
        timestamp: now - 1000,
      },
      nowMs: now,
    });

    const minhAnh = sim.characters.find((c) => c.id === 'minh-anh');
    const ngocLan = sim.characters.find((c) => c.id === 'ngoc-lan');

    expect(minhAnh?.pose).toBe('celebrating');
    expect(minhAnh?.isHighlighted).toBe(true);
    expect(ngocLan?.pose).toBe('repairing');
    expect(ngocLan?.statusText).toContain('1 bài có kênh lỗi');
    expect(sim.courierActive).toBe(true);
  });

  it('returns multi-room courier waypoints for real-time publishing & retry events', () => {
    expect(getCourierWaypointsForEvent('publish_now').length).toBeGreaterThanOrEqual(4);
    expect(getCourierWaypointsForEvent('retry_failed').length).toBeGreaterThanOrEqual(4);
    expect(getCourierWaypointsForEvent('run_due_queue').length).toBeGreaterThanOrEqual(4);
    expect(getCourierWaypointsForEvent('approve_post').length).toBeGreaterThanOrEqual(3);
  });

  it('generates role-aware Vietnamese quick actions for characters in 3D/2D scenes', () => {
    const ownerActionsMinhAnh = getCharacterQuickActions({
      characterId: 'minh-anh',
      workspace: sampleWorkspace,
      calendarJobs: sampleJobs,
    });
    expect(ownerActionsMinhAnh.map((a) => a.command.type)).toEqual([
      'optimize_ai',
      'new_post',
      'open_quick_pack',
    ]);
    expect(ownerActionsMinhAnh[0]?.disabled).toBe(false);

    const ownerActionsNgocLan = getCharacterQuickActions({
      characterId: 'ngoc-lan',
      workspace: sampleWorkspace,
      calendarJobs: sampleJobs,
    });
    expect(ownerActionsNgocLan.some((a) => a.command.type === 'retry_failed_top')).toBe(
      true
    );

    const viewerWorkspace: Workspace = { ...sampleWorkspace, role: 'VIEWER' };
    const viewerActionsMinhAnh = getCharacterQuickActions({
      characterId: 'minh-anh',
      workspace: viewerWorkspace,
      calendarJobs: sampleJobs,
    });
    expect(viewerActionsMinhAnh.find((a) => a.command.type === 'optimize_ai')?.disabled).toBe(
      true
    );

    const viewerActionsQuocBao = getCharacterQuickActions({
      characterId: 'quoc-bao',
      workspace: viewerWorkspace,
      calendarJobs: sampleJobs,
    });
    expect(viewerActionsQuocBao.map((a) => a.command.type)).toEqual(['open_section']);
  });

  it('auto-detects optimal 3D/2D render mode and enforces WebGL fallback safely', () => {
    expect(
      detectOptimalRenderMode({
        viewportWidth: 1440,
        hardwareConcurrency: 8,
        deviceMemory: 8,
        prefersReducedMotion: false,
        webglSupported: true,
      })
    ).toBe('3d-high');

    expect(
      detectOptimalRenderMode({
        viewportWidth: 390,
        hardwareConcurrency: 8,
        deviceMemory: 8,
        prefersReducedMotion: false,
        webglSupported: true,
      })
    ).toBe('3d-lite');

    expect(
      detectOptimalRenderMode({
        viewportWidth: 1440,
        hardwareConcurrency: 2,
        deviceMemory: 4,
        prefersReducedMotion: false,
        webglSupported: true,
      })
    ).toBe('3d-lite');

    expect(
      detectOptimalRenderMode({
        viewportWidth: 1440,
        hardwareConcurrency: 8,
        deviceMemory: 8,
        prefersReducedMotion: true,
        webglSupported: true,
      })
    ).toBe('2d-classic');

    expect(
      resolveRenderMode('3d-high', {
        viewportWidth: 1440,
        hardwareConcurrency: 8,
        deviceMemory: 8,
        prefersReducedMotion: false,
        webglSupported: false,
      })
    ).toBe('2d-classic');

    const liteCfg = getRenderQualityConfig('3d-lite');
    expect(liteCfg.shadows).toBe(false);
    expect(liteCfg.targetFps).toBe(30);
    expect(liteCfg.maxPixelRatio).toBe(1);
  });
});
