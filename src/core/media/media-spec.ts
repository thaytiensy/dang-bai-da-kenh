import { z } from 'zod';
import { ChannelId, WatermarkCorner } from '../types';

export type MediaKind = 'image' | 'video';
export type MediaPlacement = 'feed' | 'reels_short' | 'carousel' | 'oa_message';
export type AspectRatioLabel = '9:16' | '4:5' | '1:1' | '16:9' | '4:3' | '1.91:1';

export interface SafeZoneSpec {
  aspectRatio: '9:16';
  canvasWidth: number;
  canvasHeight: number;
  margins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  safeRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  forbiddenBottomRightZone: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export const UNIVERSAL_9_16_SAFE_ZONE: SafeZoneSpec = {
  aspectRatio: '9:16',
  canvasWidth: 1080,
  canvasHeight: 1920,
  margins: {
    top: 220,
    bottom: 520,
    left: 60,
    right: 160,
  },
  safeRect: {
    x: 60,
    y: 220,
    width: 860, // 1080 - 60 - 160
    height: 1180, // 1920 - 220 - 520
  },
  forbiddenBottomRightZone: {
    x: 820,
    y: 1200,
    width: 260,
    height: 720,
  },
};

export const FORBIDDEN_WATERMARK_CORNERS: readonly WatermarkCorner[] = [
  'bottom-right',
] as const;

export const DEFAULT_WATERMARK_9_16 = {
  corner: 'top-left' as WatermarkCorner,
  x: 64,
  y: 190,
} as const;

export interface ChannelMediaSpec {
  channel: ChannelId;
  displayName: string;
  image: {
    supportedMimes: string[];
    preferredMimes: string[];
    warnOnPng: boolean;
    maxFileSizeBytes: number;
    minWidth: number;
    minHeight: number;
    recommendedRatios: AspectRatioLabel[];
    recommendedDimensions: Record<string, { width: number; height: number }>;
  };
  video: {
    supportedMimes: string[];
    maxFileSizeBytes: number;
    minDurationSec: number;
    maxDurationSec: number;
    recommendedDurationSec?: { min: number; max: number };
    minWidth: number;
    minHeight: number;
    recommendedRatios: AspectRatioLabel[];
    recommendedDimensions: { width: number; height: number };
    uses916SafeZone: boolean;
  };
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

export const CHANNEL_MEDIA_SPECS: Record<ChannelId, ChannelMediaSpec> = {
  facebook: {
    channel: 'facebook',
    displayName: 'Facebook (Bảng tin & Thước phim)',
    image: {
      supportedMimes: ['image/jpeg', 'image/png', 'image/webp'],
      preferredMimes: ['image/jpeg', 'image/png'],
      warnOnPng: false,
      maxFileSizeBytes: 10 * MB,
      minWidth: 500,
      minHeight: 500,
      recommendedRatios: ['4:5', '1:1', '1.91:1'],
      recommendedDimensions: {
        '4:5': { width: 1080, height: 1350 },
        '1:1': { width: 1080, height: 1080 },
        '1.91:1': { width: 1200, height: 630 },
      },
    },
    video: {
      supportedMimes: ['video/mp4', 'video/quicktime'],
      maxFileSizeBytes: 1 * GB,
      minDurationSec: 3,
      maxDurationSec: 90, // Thước phim Facebook 3-90 giây
      recommendedDurationSec: { min: 15, max: 60 },
      minWidth: 540,
      minHeight: 960,
      recommendedRatios: ['9:16'],
      recommendedDimensions: { width: 1080, height: 1920 },
      uses916SafeZone: true,
    },
  },
  tiktok: {
    channel: 'tiktok',
    displayName: 'TikTok (Video & Ảnh)',
    image: {
      supportedMimes: ['image/jpeg', 'image/webp', 'image/png'],
      preferredMimes: ['image/jpeg', 'image/webp'],
      warnOnPng: true,
      maxFileSizeBytes: 20 * MB,
      minWidth: 720,
      minHeight: 1280,
      recommendedRatios: ['9:16', '4:5', '1:1'],
      recommendedDimensions: {
        '9:16': { width: 1080, height: 1920 },
        '4:5': { width: 1080, height: 1350 },
      },
    },
    video: {
      supportedMimes: ['video/mp4', 'video/quicktime', 'video/webm'],
      maxFileSizeBytes: 287 * MB,
      minDurationSec: 3,
      maxDurationSec: 600,
      recommendedDurationSec: { min: 15, max: 60 },
      minWidth: 720,
      minHeight: 1280,
      recommendedRatios: ['9:16'],
      recommendedDimensions: { width: 1080, height: 1920 },
      uses916SafeZone: true,
    },
  },
  youtube_shorts: {
    channel: 'youtube_shorts',
    displayName: 'YouTube (Video ngắn)',
    image: {
      supportedMimes: ['image/jpeg', 'image/png'],
      preferredMimes: ['image/jpeg'],
      warnOnPng: false,
      maxFileSizeBytes: 2 * MB,
      minWidth: 720,
      minHeight: 1280,
      recommendedRatios: ['9:16', '16:9'],
      recommendedDimensions: {
        '9:16': { width: 1080, height: 1920 },
        '16:9': { width: 1280, height: 720 },
      },
    },
    video: {
      supportedMimes: ['video/mp4', 'video/quicktime', 'video/webm'],
      maxFileSizeBytes: 2 * GB,
      minDurationSec: 1,
      maxDurationSec: 180, // YouTube Video ngắn <= 180 giây
      recommendedDurationSec: { min: 15, max: 60 },
      minWidth: 720,
      minHeight: 1280,
      recommendedRatios: ['9:16'],
      recommendedDimensions: { width: 1080, height: 1920 },
      uses916SafeZone: true,
    },
  },
  instagram: {
    channel: 'instagram',
    displayName: 'Instagram (Bảng tin, Bộ ảnh & Thước phim)',
    image: {
      supportedMimes: ['image/jpeg', 'image/png'],
      preferredMimes: ['image/jpeg'],
      warnOnPng: true, // Instagram yêu cầu ảnh JPEG khi đăng tự động
      maxFileSizeBytes: 8 * MB,
      minWidth: 600,
      minHeight: 600,
      recommendedRatios: ['4:5', '1:1', '1.91:1'],
      recommendedDimensions: {
        '4:5': { width: 1080, height: 1350 },
        '1:1': { width: 1080, height: 1080 },
        '1.91:1': { width: 1080, height: 566 },
      },
    },
    video: {
      supportedMimes: ['video/mp4', 'video/quicktime'],
      maxFileSizeBytes: 1 * GB,
      minDurationSec: 3,
      maxDurationSec: 90,
      recommendedDurationSec: { min: 15, max: 60 },
      minWidth: 720,
      minHeight: 1280,
      recommendedRatios: ['9:16'],
      recommendedDimensions: { width: 1080, height: 1920 },
      uses916SafeZone: true,
    },
  },
  threads: {
    channel: 'threads',
    displayName: 'Threads',
    image: {
      supportedMimes: ['image/jpeg', 'image/png'],
      preferredMimes: ['image/jpeg'],
      warnOnPng: false,
      maxFileSizeBytes: 8 * MB,
      minWidth: 500,
      minHeight: 500,
      recommendedRatios: ['4:5', '1:1', '9:16'],
      recommendedDimensions: {
        '4:5': { width: 1080, height: 1350 },
        '1:1': { width: 1080, height: 1080 },
      },
    },
    video: {
      supportedMimes: ['video/mp4', 'video/quicktime'],
      maxFileSizeBytes: 1 * GB,
      minDurationSec: 1,
      maxDurationSec: 300,
      minWidth: 540,
      minHeight: 960,
      recommendedRatios: ['9:16', '4:5', '1:1'],
      recommendedDimensions: { width: 1080, height: 1920 },
      uses916SafeZone: true,
    },
  },
  zalo: {
    channel: 'zalo',
    displayName: 'Zalo (Tài khoản doanh nghiệp & Nhật ký)',
    image: {
      supportedMimes: ['image/jpeg', 'image/png'],
      preferredMimes: ['image/jpeg', 'image/png'],
      warnOnPng: false,
      maxFileSizeBytes: 5 * MB,
      minWidth: 500,
      minHeight: 375,
      recommendedRatios: ['4:3', '1:1', '1.91:1'],
      recommendedDimensions: {
        '4:3': { width: 1200, height: 900 },
        '1:1': { width: 1080, height: 1080 },
        '1.91:1': { width: 1200, height: 630 },
      },
    },
    video: {
      supportedMimes: ['video/mp4'],
      maxFileSizeBytes: 100 * MB,
      minDurationSec: 1,
      maxDurationSec: 180,
      minWidth: 540,
      minHeight: 540,
      recommendedRatios: ['1:1', '16:9', '9:16'],
      recommendedDimensions: { width: 1080, height: 1080 },
      uses916SafeZone: false,
    },
  },
};

export const MediaAssetInputSchema = z.object({
  id: z.string().optional(),
  filename: z.string().min(1),
  kind: z.enum(['image', 'video']),
  mimeType: z.string().min(1),
  width: z.number().positive(),
  height: z.number().positive(),
  fileSizeBytes: z.number().nonnegative(),
  durationSec: z.number().nonnegative().optional(),
  placement: z.enum(['feed', 'reels_short', 'carousel', 'oa_message']).optional(),
  overlayRects: z
    .array(
      z.object({
        label: z.string(),
        x: z.number(),
        y: z.number(),
        width: z.number().positive(),
        height: z.number().positive(),
      })
    )
    .optional(),
});

export type MediaAssetInput = z.infer<typeof MediaAssetInputSchema>;

export type ValidationWarningCode =
  | 'UNSUPPORTED_MIME'
  | 'MIME_PNG_TO_JPEG_RECOMMENDED'
  | 'MIN_RESOLUTION_NOT_MET'
  | 'ASPECT_RATIO_MISMATCH'
  | 'DURATION_OUT_OF_RANGE'
  | 'FILE_TOO_LARGE'
  | 'OUTSIDE_SAFE_ZONE';

export interface ValidationWarning {
  code: ValidationWarningCode;
  severity: 'error' | 'warning' | 'info';
  severityLabel: string;
  channel: ChannelId;
  field: 'mimeType' | 'dimensions' | 'aspectRatio' | 'durationSec' | 'fileSizeBytes' | 'safeZone';
  message: string;
  suggestion: string;
  requiresJpegConversion?: boolean;
}

const VALIDATION_SEVERITY_LABELS: Record<'error' | 'warning' | 'info', string> = {
  error: 'Lỗi chặn đăng',
  warning: 'Cảnh báo',
  info: 'Thông tin',
};

const RATIO_VALUES: Record<AspectRatioLabel, number> = {
  '9:16': 9 / 16,
  '4:5': 4 / 5,
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '1.91:1': 1.91,
};

export function getNumericRatio(label: AspectRatioLabel): number {
  return RATIO_VALUES[label];
}

export function isRectInside916SafeZone(rect: {
  x: number;
  y: number;
  width: number;
  height: number;
}): boolean {
  const safe = UNIVERSAL_9_16_SAFE_ZONE.safeRect;
  return (
    rect.x >= safe.x &&
    rect.y >= safe.y &&
    rect.x + rect.width <= safe.x + safe.width &&
    rect.y + rect.height <= safe.y + safe.height
  );
}

export function validateMediaForChannel(
  assetInput: MediaAssetInput,
  channel: ChannelId
): ValidationWarning[] {
  const asset = MediaAssetInputSchema.parse(assetInput);
  const spec = CHANNEL_MEDIA_SPECS[channel];
  const warnings: ValidationWarning[] = [];
  const mimeLower = asset.mimeType.toLowerCase();

  if (asset.kind === 'image') {
    const imgSpec = spec.image;

    if (!imgSpec.supportedMimes.includes(mimeLower)) {
      warnings.push({
        code: 'UNSUPPORTED_MIME',
        severity: 'error',
        severityLabel: VALIDATION_SEVERITY_LABELS.error,
        channel,
        field: 'mimeType',
        message: `${spec.displayName} không hỗ trợ định dạng ảnh ${asset.mimeType}.`,
        suggestion: 'Chuyển đổi ảnh sang định dạng JPEG hoặc PNG.',
      });
    } else if (imgSpec.warnOnPng && mimeLower === 'image/png') {
      warnings.push({
        code: 'MIME_PNG_TO_JPEG_RECOMMENDED',
        severity: 'warning',
        severityLabel: VALIDATION_SEVERITY_LABELS.warning,
        channel,
        field: 'mimeType',
        message: `${spec.displayName} khuyến nghị dùng ảnh JPEG thay cho PNG để hệ thống đăng tự động ổn định.`,
        suggestion: 'Tự động chuyển ảnh PNG sang JPEG (chất lượng 90%) trước khi đăng.',
        requiresJpegConversion: true,
      });
    }

    if (asset.width < imgSpec.minWidth || asset.height < imgSpec.minHeight) {
      warnings.push({
        code: 'MIN_RESOLUTION_NOT_MET',
        severity: 'warning',
        severityLabel: VALIDATION_SEVERITY_LABELS.warning,
        channel,
        field: 'dimensions',
        message: `Độ phân giải ảnh (${asset.width}×${asset.height}) thấp hơn mức khuyến nghị tối thiểu (${imgSpec.minWidth}×${imgSpec.minHeight}) cho ${spec.displayName}.`,
        suggestion: 'Sử dụng ảnh gốc có cạnh ngắn tối thiểu 1080 điểm ảnh.',
      });
    }

    if (asset.fileSizeBytes > imgSpec.maxFileSizeBytes) {
      warnings.push({
        code: 'FILE_TOO_LARGE',
        severity: 'error',
        severityLabel: VALIDATION_SEVERITY_LABELS.error,
        channel,
        field: 'fileSizeBytes',
        message: `Dung lượng ảnh (${(asset.fileSizeBytes / MB).toFixed(2)} MB) vượt quá giới hạn ${(imgSpec.maxFileSizeBytes / MB).toFixed(0)} MB của ${spec.displayName}.`,
        suggestion: 'Nén ảnh JPEG ở chất lượng 85–90% trước khi tải lên.',
      });
    }

    const actualRatio = asset.width / asset.height;
    const expectedRatios =
      asset.placement === 'reels_short' ? (['9:16'] as AspectRatioLabel[]) : imgSpec.recommendedRatios;
    const matchesAny = expectedRatios.some(
      (r) => Math.abs(actualRatio - getNumericRatio(r)) <= 0.08
    );

    if (!matchesAny) {
      warnings.push({
        code: 'ASPECT_RATIO_MISMATCH',
        severity: 'warning',
        severityLabel: VALIDATION_SEVERITY_LABELS.warning,
        channel,
        field: 'aspectRatio',
        message: `Tỷ lệ ảnh (${asset.width}:${asset.height}) chưa khớp chuẩn ${expectedRatios.join(' / ')} của ${spec.displayName}.`,
        suggestion: `Áp dụng chế độ "Căn tâm thông minh" hoặc "Giữ khung + Nền mờ" về tỷ lệ ${expectedRatios[0]}.`,
      });
    }
  } else {
    // Kiểm tra video
    const vidSpec = spec.video;

    if (!vidSpec.supportedMimes.includes(mimeLower)) {
      warnings.push({
        code: 'UNSUPPORTED_MIME',
        severity: 'error',
        severityLabel: VALIDATION_SEVERITY_LABELS.error,
        channel,
        field: 'mimeType',
        message: `${spec.displayName} không hỗ trợ định dạng video ${asset.mimeType}.`,
        suggestion: 'Chuyển đổi video sang định dạng MP4 chuẩn phổ thông.',
      });
    }

    if (asset.width < vidSpec.minWidth || asset.height < vidSpec.minHeight) {
      warnings.push({
        code: 'MIN_RESOLUTION_NOT_MET',
        severity: 'warning',
        severityLabel: VALIDATION_SEVERITY_LABELS.warning,
        channel,
        field: 'dimensions',
        message: `Độ phân giải video (${asset.width}×${asset.height}) thấp hơn mức tối thiểu (${vidSpec.minWidth}×${vidSpec.minHeight}) của ${spec.displayName}.`,
        suggestion: 'Xuất video tối thiểu 1080×1920 cho khung dọc 9:16.',
      });
    }

    if (asset.fileSizeBytes > vidSpec.maxFileSizeBytes) {
      warnings.push({
        code: 'FILE_TOO_LARGE',
        severity: 'error',
        severityLabel: VALIDATION_SEVERITY_LABELS.error,
        channel,
        field: 'fileSizeBytes',
        message: `Dung lượng video (${(asset.fileSizeBytes / MB).toFixed(1)} MB) vượt quá giới hạn của ${spec.displayName}.`,
        suggestion: 'Nén lại video để giảm dung lượng trước khi tải lên.',
      });
    }

    if (typeof asset.durationSec === 'number') {
      if (
        asset.durationSec < vidSpec.minDurationSec ||
        asset.durationSec > vidSpec.maxDurationSec
      ) {
        warnings.push({
          code: 'DURATION_OUT_OF_RANGE',
          severity: 'error',
          severityLabel: VALIDATION_SEVERITY_LABELS.error,
          channel,
          field: 'durationSec',
          message: `Thời lượng video ${asset.durationSec} giây không hợp lệ cho ${spec.displayName} (yêu cầu ${vidSpec.minDurationSec}–${vidSpec.maxDurationSec} giây).`,
          suggestion:
            asset.durationSec > vidSpec.maxDurationSec
              ? `Cắt ngắn video xuống tối đa ${vidSpec.maxDurationSec} giây.`
              : `Kéo dài hoặc ghép thêm đoạn để đạt tối thiểu ${vidSpec.minDurationSec} giây.`,
        });
      }
    }

    const actualRatio = asset.width / asset.height;
    const matchesAny = vidSpec.recommendedRatios.some(
      (r) => Math.abs(actualRatio - getNumericRatio(r)) <= 0.08
    );

    if (!matchesAny) {
      warnings.push({
        code: 'ASPECT_RATIO_MISMATCH',
        severity: 'warning',
        severityLabel: VALIDATION_SEVERITY_LABELS.warning,
        channel,
        field: 'aspectRatio',
        message: `Tỷ lệ video (${asset.width}×${asset.height}) lệch chuẩn ${vidSpec.recommendedRatios.join(' / ')} của ${spec.displayName}.`,
        suggestion:
          'Áp dụng chế độ "Căn tâm thông minh" hoặc "Giữ khung + Nền mờ" về khung 9:16 (1080×1920) an toàn.',
      });
    }

    // Kiểm tra Vùng An Toàn cho các thành phần phủ trên khung dọc 9:16
    if (vidSpec.uses916SafeZone && asset.overlayRects?.length) {
      for (const rect of asset.overlayRects) {
        if (!isRectInside916SafeZone(rect)) {
          warnings.push({
            code: 'OUTSIDE_SAFE_ZONE',
            severity: 'warning',
            severityLabel: VALIDATION_SEVERITY_LABELS.warning,
            channel,
            field: 'safeZone',
            message: `Thành phần "${rect.label}" (tọa độ ngang ${rect.x}, dọc ${rect.y}, kích thước ${rect.width}×${rect.height}) nằm ngoài vùng an toàn khung dọc 9:16 (860×1180 tại x:60, y:220).`,
            suggestion:
              'Di chuyển chữ hoặc nhãn vào trong vùng an toàn (chừa trên 220px, dưới 520px, trái 60px, phải 160px).',
          });
        }
      }
    }
  }

  return warnings;
}

export function validateMediaAcrossChannels(
  asset: MediaAssetInput,
  channels: ChannelId[]
): Record<ChannelId, ValidationWarning[]> {
  const result = {} as Record<ChannelId, ValidationWarning[]>;
  for (const ch of channels) {
    result[ch] = validateMediaForChannel(asset, ch);
  }
  return result;
}
