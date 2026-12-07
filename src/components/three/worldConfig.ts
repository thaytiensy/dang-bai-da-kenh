import type {
  AppSection,
  CalendarPostJob,
  ChannelId,
  Workspace,
} from '@/types/saas';

export type SceneEventType =
  | 'idle'
  | 'optimize_ai'
  | 'media_upload'
  | 'schedule_post'
  | 'publish_now'
  | 'retry_failed'
  | 'run_due_queue'
  | 'approve_post'
  | 'connect_channel'
  | 'disconnect_channel'
  | 'upgrade_plan'
  | 'switch_workspace';

export type WorldActionType =
  | 'new_post'
  | 'optimize_ai'
  | 'focus_media'
  | 'open_quick_pack'
  | 'select_channel_preview'
  | 'approve_next_post'
  | 'run_due_queue'
  | 'retry_failed_top'
  | 'one_click_sandbox'
  | 'connect_channel_sandbox'
  | 'connect_channel_live'
  | 'disconnect_channel'
  | 'toggle_env_mode'
  | 'open_section';

export interface WorldActionCommand {
  type: WorldActionType;
  section?: AppSection;
  channel?: ChannelId;
  postId?: string;
}

export interface CharacterQuickAction {
  id: string;
  label: string;
  tone: 'primary' | 'secondary' | 'amber' | 'emerald' | 'rose';
  disabled?: boolean;
  command: WorldActionCommand;
}

export interface SceneActivityEvent {
  id: number;
  type: SceneEventType;
  label: string;
  channel?: ChannelId;
  timestamp: number;
}

export type CharacterPose =
  | 'typing'
  | 'photographing'
  | 'inspecting'
  | 'greeting'
  | 'discussing'
  | 'celebrating'
  | 'repairing'
  | 'idle';

export interface Room3DDefinition {
  id: AppSection;
  name: string;
  shortName: string;
  realLifeRole: string;
  accentHex: string;
  center: [number, number, number];
  size: [number, number];
  cameraPos: [number, number, number];
  lookAt: [number, number, number];
}

export interface Character3DDefinition {
  id: string;
  name: string;
  roleTitle: string;
  roomId: AppSection;
  position: [number, number, number];
  rotationY: number;
  outfitHex: string;
  accentHex: string;
  hairHex: string;
  skinHex: string;
  accessory: 'headset' | 'camera' | 'clipboard' | 'tablet' | 'visor' | 'blazer';
}

export interface CharacterLiveState {
  id: string;
  name: string;
  roleTitle: string;
  roomId: AppSection;
  pose: CharacterPose;
  statusText: string;
  taskDetail: string;
  isHighlighted: boolean;
}

export const OVERVIEW_CAMERA = {
  cameraPos: [0, 21, 24] as [number, number, number],
  lookAt: [0, 0.5, 0] as [number, number, number],
};

export const ROOM_3D_MAP: Record<AppSection, Room3DDefinition> = {
  studio: {
    id: 'studio',
    name: 'Xưởng Nội Dung & Chụp Quay',
    shortName: 'Xưởng Nội Dung',
    realLifeRole: 'Biên tập kịch bản, lọc từ khóa cấm & chụp ảnh sản phẩm',
    accentHex: '#4f46e5',
    center: [-9.2, 0, -5.2],
    size: [9.4, 8.2],
    cameraPos: [-12.5, 6.2, 3.8],
    lookAt: [-9.2, 1.3, -5.2],
  },
  calendar: {
    id: 'calendar',
    name: 'Phòng Điều Phối & Lịch Đăng',
    shortName: 'Lịch Đăng Bài',
    realLifeRole: 'Xếp khung giờ vàng, duyệt bài & chuẩn bị hàng đợi',
    accentHex: '#0284c7',
    center: [0, 0, -6.2],
    size: [8.4, 7.6],
    cameraPos: [0, 6.6, 3.6],
    lookAt: [0, 1.4, -6.2],
  },
  channels: {
    id: 'channels',
    name: 'Trạm Kết Nối & Phát Sóng 6 Kênh',
    shortName: 'Kết Nối Kênh',
    realLifeRole: 'Vận hành 6 cột sóng Facebook, TikTok, YouTube, IG, Threads, Zalo',
    accentHex: '#059669',
    center: [9.2, 0, -4.6],
    size: [9.6, 8.8],
    cameraPos: [13.2, 6.8, 4.6],
    lookAt: [9.2, 1.5, -4.6],
  },
  logs: {
    id: 'logs',
    name: 'Trung Tâm Giám Sát & Nhật Ký',
    shortName: 'Nhật Ký Đăng',
    realLifeRole: 'Theo dõi dòng thời gian, khóa chống trùng & sửa lỗi kênh',
    accentHex: '#d97706',
    center: [6.8, 0, 5.8],
    size: [9.2, 7.6],
    cameraPos: [10.6, 6.2, 14.2],
    lookAt: [6.8, 1.3, 5.8],
  },
  billing: {
    id: 'billing',
    name: 'Văn Phòng Điều Hành & Đội Ngũ',
    shortName: 'Đội Ngũ & Gói',
    realLifeRole: 'Quản lý thành viên, phân quyền cửa hàng & nâng cấp gói',
    accentHex: '#7c3aed',
    center: [-6.8, 0, 5.8],
    size: [9.2, 7.6],
    cameraPos: [-10.8, 6.2, 14.2],
    lookAt: [-6.8, 1.3, 5.8],
  },
  products: {
    id: 'products',
    name: 'Sản Phẩm & Chiến Dịch',
    shortName: 'Sản Phẩm',
    realLifeRole: 'Kho sản phẩm, góc review, trang đích & link UTM',
    accentHex: '#4f46e5',
    center: [-9.2, 0, -5.2],
    size: [11.5, 8.6],
    cameraPos: [-14.2, 9.2, 4.6],
    lookAt: [-9.2, 1.1, -5.2],
  },
  analytics: {
    id: 'analytics',
    name: 'Hiệu Quả & Chỉ Số',
    shortName: 'Hiệu Quả',
    realLifeRole: 'Theo dõi lượt click UTM và chỉ số OAuth thực tế',
    accentHex: '#0284c7',
    center: [-9.2, 0, 5.2],
    size: [11.5, 8.6],
    cameraPos: [-14.2, 9.8, 15.2],
    lookAt: [-9.2, 1.0, 5.2],
  },
};

export const ROOM_3D_LIST: Room3DDefinition[] = [
  ROOM_3D_MAP.studio,
  ROOM_3D_MAP.calendar,
  ROOM_3D_MAP.channels,
  ROOM_3D_MAP.logs,
  ROOM_3D_MAP.billing,
];

export const CHANNEL_TOWER_CONFIG: {
  channel: ChannelId;
  label: string;
  colorHex: string;
  localOffset: [number, number];
}[] = [
  { channel: 'facebook', label: 'Facebook', colorHex: '#1877f2', localOffset: [-2.8, -2.2] },
  { channel: 'tiktok', label: 'TikTok', colorHex: '#00d2c6', localOffset: [0, -2.8] },
  { channel: 'youtube', label: 'YouTube', colorHex: '#ef4444', localOffset: [2.8, -2.2] },
  { channel: 'instagram', label: 'Instagram', colorHex: '#e1306c', localOffset: [-2.8, 1.4] },
  { channel: 'threads', label: 'Threads', colorHex: '#334155', localOffset: [0, 2.2] },
  { channel: 'zalo', label: 'Zalo', colorHex: '#0068ff', localOffset: [2.8, 1.4] },
];

export const NHAN_VAT_3D: Character3DDefinition[] = [
  {
    id: 'minh-anh',
    name: 'Minh Anh',
    roleTitle: 'Biên Tập Viên AI',
    roomId: 'studio',
    position: [-10.8, 0, -5.8],
    rotationY: 0.35,
    outfitHex: '#4f46e5',
    accentHex: '#a5b4fc',
    hairHex: '#1e1b4b',
    skinHex: '#f5cba7',
    accessory: 'headset',
  },
  {
    id: 'hoang-nam',
    name: 'Hoàng Nam',
    roleTitle: 'Nhiếp Ảnh & Dựng Hình',
    roomId: 'studio',
    position: [-6.8, 0, -4.4],
    rotationY: -0.6,
    outfitHex: '#0f766e',
    accentHex: '#5eead4',
    hairHex: '#1f2937',
    skinHex: '#e5b88b',
    accessory: 'camera',
  },
  {
    id: 'thu-ha',
    name: 'Thu Hà',
    roleTitle: 'Điều Phối Lịch Đăng',
    roomId: 'calendar',
    position: [-1.4, 0, -6.5],
    rotationY: 0.25,
    outfitHex: '#0284c7',
    accentHex: '#7dd3fc',
    hairHex: '#27272a',
    skinHex: '#f5cba7',
    accessory: 'clipboard',
  },
  {
    id: 'tuan-kiet',
    name: 'Tuấn Kiệt',
    roleTitle: 'Chuyên Viên Hàng Đợi',
    roomId: 'calendar',
    position: [1.6, 0, -5.5],
    rotationY: -0.45,
    outfitHex: '#2563eb',
    accentHex: '#93c5fd',
    hairHex: '#0f172a',
    skinHex: '#ebb88a',
    accessory: 'tablet',
  },
  {
    id: 'duc-huy',
    name: 'Đức Huy',
    roleTitle: 'Kỹ Sư Trạm Kênh',
    roomId: 'channels',
    position: [9.2, 0, -4.4],
    rotationY: 0.1,
    outfitHex: '#059669',
    accentHex: '#6ee7b7',
    hairHex: '#111827',
    skinHex: '#e5b88b',
    accessory: 'tablet',
  },
  {
    id: 'ngoc-lan',
    name: 'Ngọc Lan',
    roleTitle: 'Giám Sát & Sửa Lỗi',
    roomId: 'logs',
    position: [6.5, 0, 5.4],
    rotationY: 0.2,
    outfitHex: '#d97706',
    accentHex: '#fcd34d',
    hairHex: '#292524',
    skinHex: '#f5cba7',
    accessory: 'visor',
  },
  {
    id: 'quoc-bao',
    name: 'Quốc Bảo',
    roleTitle: 'Quản Lý Cửa Hàng',
    roomId: 'billing',
    position: [-8.0, 0, 5.2],
    rotationY: 0.4,
    outfitHex: '#6d28d9',
    accentHex: '#c4b5fd',
    hairHex: '#18181b',
    skinHex: '#e8b98f',
    accessory: 'blazer',
  },
  {
    id: 'thao-vy',
    name: 'Thảo Vy',
    roleTitle: 'Nhân Sự & Gói Cước',
    roomId: 'billing',
    position: [-5.2, 0, 6.3],
    rotationY: -0.5,
    outfitHex: '#be185d',
    accentHex: '#f9a8d4',
    hairHex: '#1f2937',
    skinHex: '#f5cba7',
    accessory: 'clipboard',
  },
];

export function getCourierWaypointsForEvent(
  eventType: SceneEventType
): [number, number, number][] {
  switch (eventType) {
    case 'optimize_ai':
      return [
        [-9.2, 0.2, -5.2],
        [-4.5, 0.2, -5.6],
        [0, 0.2, -5.8],
      ];
    case 'schedule_post':
      return [
        [-9.2, 0.2, -4.8],
        [0, 0.2, -5.6],
        [6.8, 0.2, 4.8],
      ];
    case 'publish_now':
      return [
        [-9.2, 0.2, -4.8],
        [0, 0.2, -5.4],
        [9.2, 0.2, -4.6],
        [6.8, 0.2, 5.2],
      ];
    case 'retry_failed':
      return [
        [6.8, 0.2, 5.4],
        [8.5, 0.2, 0.4],
        [9.2, 0.2, -4.6],
        [6.8, 0.2, 5.4],
      ];
    case 'run_due_queue':
      return [
        [0, 0.2, -5.8],
        [9.2, 0.2, -4.6],
        [6.8, 0.2, 5.4],
        [0, 0.2, -5.8],
      ];
    case 'approve_post':
      return [
        [-9.2, 0.2, -5.2],
        [0, 0.2, -5.8],
        [9.2, 0.2, -4.6],
      ];
    case 'connect_channel':
    case 'disconnect_channel':
      return [
        [-6.8, 0.2, 5.2],
        [0, 0.2, 0],
        [9.2, 0.2, -4.6],
      ];
    case 'upgrade_plan':
      return [
        [-6.8, 0.2, 5.4],
        [0, 0.2, 0],
        [-9.2, 0.2, -5.2],
      ];
    default:
      return [
        [-6.5, 0.2, 0],
        [0, 0.2, -2.5],
        [6.5, 0.2, 0],
        [0, 0.2, 2.5],
      ];
  }
}

export function deriveWorldSimulationState(params: {
  activeSection: AppSection;
  workspace: Workspace;
  calendarJobs: CalendarPostJob[];
  sceneEvent: SceneActivityEvent | null;
  nowMs?: number;
}): {
  characters: CharacterLiveState[];
  courierActive: boolean;
  courierLabel: string;
} {
  const { activeSection, workspace, calendarJobs, sceneEvent, nowMs = Date.now() } = params;
  const wsJobs = calendarJobs.filter((j) => j.workspaceId === workspace.id);
  const scheduledCount = wsJobs.filter((j) => j.status === 'SCHEDULED').length;
  const inReviewCount = wsJobs.filter((j) => j.status === 'IN_REVIEW').length;
  const publishedCount = wsJobs.filter((j) => j.status === 'PUBLISHED').length;
  const errorCount = wsJobs.filter(
    (j) => j.status === 'PARTIAL_FAILED' || j.status === 'FAILED'
  ).length;
  const connectedChannels = workspace.channels.filter(
    (c) => c.status !== 'DISCONNECTED'
  ).length;
  const isEventFresh =
    sceneEvent !== null && nowMs - sceneEvent.timestamp < 9000;

  const characters: CharacterLiveState[] = NHAN_VAT_3D.map((char) => {
    let pose: CharacterPose = 'idle';
    let statusText = 'Sẵn sàng nhận việc';
    let taskDetail = ROOM_3D_MAP[char.roomId].realLifeRole;

    if (char.id === 'minh-anh') {
      if (isEventFresh && sceneEvent?.type === 'optimize_ai') {
        pose = 'celebrating';
        statusText = 'Đang chạy AI 3 lớp cho 6 kênh!';
        taskDetail = 'Chuyển thể văn phong, lọc từ khóa cấm & tạo hashtag.';
      } else {
        pose = 'typing';
        statusText = `Đang biên tập cho ${workspace.brandProfile.shopName}`;
        taskDetail = `Đã dùng ${workspace.usage.aiGenerationsThisMonth} lượt AI trong tháng.`;
      }
    } else if (char.id === 'hoang-nam') {
      if (isEventFresh && sceneEvent?.type === 'media_upload') {
        pose = 'celebrating';
        statusText = 'Vừa đóng khung 9:16 & đóng dấu ảnh!';
        taskDetail = 'Đã kiểm tra Vùng An Toàn 860×1180 cho TikTok & Reels.';
      } else {
        pose = 'photographing';
        statusText = 'Đang căn góc chụp & khung 9:16';
        taskDetail = `Đóng dấu bản quyền ${workspace.brandProfile.watermarkText}.`;
      }
    } else if (char.id === 'thu-ha') {
      if (isEventFresh && sceneEvent?.type === 'schedule_post') {
        pose = 'celebrating';
        statusText = 'Đã chốt lịch khung giờ vàng!';
        taskDetail = sceneEvent.label;
      } else if (inReviewCount > 0) {
        pose = 'inspecting';
        statusText = `Có ${inReviewCount} bài đang chờ duyệt`;
        taskDetail = 'Đang kiểm tra nội dung trước khi xếp lịch đăng.';
      } else {
        pose = 'discussing';
        statusText = `Đang giữ ${scheduledCount} bài hẹn lịch`;
        taskDetail = 'Phân bổ giãn cách thông minh theo múi giờ Việt Nam.';
      }
    } else if (char.id === 'tuan-kiet') {
      if (isEventFresh && sceneEvent?.type === 'publish_now') {
        pose = 'celebrating';
        statusText = 'Đang đẩy gói tin sang Trạm Kênh!';
        taskDetail = 'Đã gắn mã chống đăng trùng cho 6 kênh.';
      } else {
        pose = 'typing';
        statusText = `Hàng đợi: ${wsJobs.length} chiến dịch`;
        taskDetail =
          workspace.environmentMode === 'SANDBOX'
            ? 'Chạy qua tuyến Thử nghiệm an toàn.'
            : 'Kết nối hàng đợi Chạy Thực tế.';
      }
    } else if (char.id === 'duc-huy') {
      if (
        isEventFresh &&
        (sceneEvent?.type === 'connect_channel' ||
          sceneEvent?.type === 'disconnect_channel')
      ) {
        pose = 'repairing';
        statusText = sceneEvent.label;
        taskDetail = 'Đang đồng bộ khóa kết nối mã hóa AES-256 cho cửa hàng.';
      } else {
        pose = 'inspecting';
        statusText = `Đang bật ${connectedChannels}/6 cột sóng kênh`;
        taskDetail =
          connectedChannels === 6
            ? 'Cả 6 trạm Facebook, TikTok, YouTube, IG, Threads, Zalo đều sáng.'
            : `Còn ${6 - connectedChannels} trạm kênh đang chờ đấu nối.`;
      }
    } else if (char.id === 'ngoc-lan') {
      if (isEventFresh && sceneEvent?.type === 'retry_failed') {
        pose = 'repairing';
        statusText = 'Đang bắn lại gói lỗi chống trùng!';
        taskDetail = 'Chỉ gửi lại đúng kênh thất bại, giữ nguyên kênh đã đăng.';
      } else if (errorCount > 0) {
        pose = 'repairing';
        statusText = `Cảnh báo: ${errorCount} bài có kênh lỗi`;
        taskDetail = 'Bấm "Thử lại chỉ các kênh lỗi" để xử lý ngay.';
      } else {
        pose = 'inspecting';
        statusText = `Giám sát ${publishedCount} bài hoàn tất`;
        taskDetail = 'Tất cả đường truyền và nhật ký đều ổn định.';
      }
    } else if (char.id === 'quoc-bao') {
      if (isEventFresh && sceneEvent?.type === 'upgrade_plan') {
        pose = 'celebrating';
        statusText = 'Vừa nâng cấp gói cửa hàng!';
        taskDetail = sceneEvent.label;
      } else {
        pose = 'discussing';
        statusText = `Điều hành ${workspace.name}`;
        taskDetail = `Bạn đang giữ vai trò ${workspace.role === 'OWNER' ? 'Chủ sở hữu' : workspace.role === 'ADMIN' ? 'Quản trị viên' : workspace.role === 'EDITOR' ? 'Biên tập viên' : 'Người xem'}.`;
      }
    } else if (char.id === 'thao-vy') {
      pose = 'typing';
      statusText = `Đội ngũ: ${workspace.members.length} thành viên`;
      taskDetail = `Đang theo dõi hạn mức gói ${workspace.plan}.`;
    }

    return {
      id: char.id,
      name: char.name,
      roleTitle: char.roleTitle,
      roomId: char.roomId,
      pose,
      statusText,
      taskDetail,
      isHighlighted: char.roomId === activeSection,
    };
  });

  return {
    characters,
    courierActive: isEventFresh && sceneEvent?.type !== 'idle',
    courierLabel: isEventFresh && sceneEvent ? sceneEvent.label : 'Giao Liên Dữ Liệu',
  };
}

export function getCharacterQuickActions(params: {
  characterId: string;
  workspace: Workspace;
  calendarJobs: CalendarPostJob[];
}): CharacterQuickAction[] {
  const { characterId, workspace, calendarJobs } = params;
  const wsJobs = calendarJobs.filter((j) => j.workspaceId === workspace.id);
  const canEdit = workspace.role !== 'VIEWER';
  const canAdmin = workspace.role === 'OWNER' || workspace.role === 'ADMIN';

  const firstReviewJob = wsJobs.find((j) => j.status === 'IN_REVIEW');
  const dueScheduledCount = wsJobs.filter((j) => j.status === 'SCHEDULED').length;
  const firstFailedJob = wsJobs.find(
    (j) => j.status === 'PARTIAL_FAILED' || j.status === 'FAILED'
  );
  const connectedCount = workspace.channels.filter(
    (c) => c.status !== 'DISCONNECTED'
  ).length;

  switch (characterId) {
    case 'minh-anh':
      return [
        {
          id: 'optimize-now',
          label: 'Kích hoạt AI 3 lớp ngay',
          tone: 'primary',
          disabled: !canEdit,
          command: { type: 'optimize_ai', section: 'studio' },
        },
        {
          id: 'new-draft',
          label: 'Soạn bài viết mới',
          tone: 'secondary',
          disabled: !canEdit,
          command: { type: 'new_post', section: 'studio' },
        },
        {
          id: 'quick-pack',
          label: 'Xuất Gói Đăng Nhanh',
          tone: 'emerald',
          command: { type: 'open_quick_pack', section: 'studio' },
        },
      ];
    case 'hoang-nam':
      return [
        {
          id: 'focus-media',
          label: 'Mở Lưới Vùng An Toàn 9:16',
          tone: 'primary',
          command: { type: 'focus_media', section: 'studio' },
        },
        {
          id: 'open-studio',
          label: 'Vào Xưởng Nội Dung',
          tone: 'secondary',
          command: { type: 'open_section', section: 'studio' },
        },
      ];
    case 'thu-ha':
      return [
        ...(firstReviewJob && canAdmin
          ? [
              {
                id: 'approve-next',
                label: 'Duyệt nhanh bài chờ',
                tone: 'emerald' as const,
                command: {
                  type: 'approve_next_post' as const,
                  postId: firstReviewJob.id,
                },
              },
            ]
          : []),
        {
          id: 'open-calendar',
          label: 'Mở Lịch Khung Giờ Vàng',
          tone: 'primary',
          command: { type: 'open_section', section: 'calendar' },
        },
      ];
    case 'tuan-kiet':
      return [
        {
          id: 'run-due',
          label:
            dueScheduledCount > 0
              ? `Chạy hàng đợi (${dueScheduledCount} lịch)`
              : 'Quét hàng đợi đến hạn',
          tone: 'primary',
          disabled: !canEdit,
          command: { type: 'run_due_queue', section: 'calendar' },
        },
        {
          id: 'open-cal-list',
          label: 'Xem Lịch & Hàng Đợi',
          tone: 'secondary',
          command: { type: 'open_section', section: 'calendar' },
        },
      ];
    case 'duc-huy':
      return [
        ...(canAdmin && connectedCount < 6
          ? [
              {
                id: 'sandbox-all',
                label: 'Bật Thử nghiệm 1 chạm',
                tone: 'amber' as const,
                command: { type: 'one_click_sandbox' as const },
              },
            ]
          : []),
        {
          id: 'open-channels',
          label: `Quản lý ${connectedCount}/6 Trạm Kênh`,
          tone: 'primary',
          command: { type: 'open_section', section: 'channels' },
        },
      ];
    case 'ngoc-lan':
      return [
        ...(firstFailedJob && canEdit
          ? [
              {
                id: 'retry-failed',
                label: 'Thử lại chỉ các kênh lỗi',
                tone: 'rose' as const,
                command: {
                  type: 'retry_failed_top' as const,
                  postId: firstFailedJob.id,
                },
              },
            ]
          : []),
        {
          id: 'open-logs',
          label: 'Mở Trung Tâm Nhật Ký',
          tone: 'primary',
          command: { type: 'open_section', section: 'logs' },
        },
      ];
    case 'quoc-bao':
      return [
        ...(canAdmin
          ? [
              {
                id: 'toggle-env',
                label:
                  workspace.environmentMode === 'SANDBOX'
                    ? 'Chuyển sang Chạy Thực tế'
                    : 'Về chế độ Thử nghiệm',
                tone:
                  workspace.environmentMode === 'SANDBOX'
                    ? ('emerald' as const)
                    : ('amber' as const),
                command: { type: 'toggle_env_mode' as const },
              },
            ]
          : []),
        {
          id: 'open-billing',
          label: 'Mở Văn Phòng Điều Hành',
          tone: 'primary' as const,
          command: { type: 'open_section' as const, section: 'billing' as const },
        },
      ];
    case 'thao-vy':
      return [
        {
          id: 'open-team-billing',
          label: 'Quản lý Đội ngũ & Gói cước',
          tone: 'primary',
          command: { type: 'open_section', section: 'billing' },
        },
      ];
    default:
      return [];
  }
}
