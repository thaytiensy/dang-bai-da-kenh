import { describe, expect, it } from 'vitest';
import {
  CHANNEL_TOWER_CONFIG,
  NHAN_VAT_3D,
  ROOM_3D_LIST,
  deriveWorldSimulationState,
  getCourierWaypointsForEvent,
} from '@/components/three/worldConfig';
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
  });
});
