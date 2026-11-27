import {
  ChannelId,
  WatermarkCorner,
  WorkspaceBrandLogo,
} from '../types';
import {
  CHANNEL_MEDIA_SPECS,
  DEFAULT_WATERMARK_9_16,
  FORBIDDEN_WATERMARK_CORNERS,
  isRectInside916SafeZone,
  MediaAssetInput,
  UNIVERSAL_9_16_SAFE_ZONE,
  validateMediaForChannel,
  ValidationWarning,
} from './media-spec';

export type CropMode = 'smart_focus' | 'pad_blur_bg' | 'manual_crop';

export const CROP_MODE_LABELS: Record<CropMode, string> = {
  smart_focus: 'Căn tâm thông minh',
  pad_blur_bg: 'Giữ khung + Nền mờ',
  manual_crop: 'Cắt thủ công',
};

export const WATERMARK_CORNER_LABELS: Record<WatermarkCorner, string> = {
  'top-left': 'Góc trên bên trái',
  'top-right': 'Góc trên bên phải',
  'bottom-left': 'Góc dưới bên trái',
  'bottom-right': 'Góc dưới bên phải',
};

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropPlanRequest {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  mode: CropMode;
  focalPoint?: { x: number; y: number }; // chuẩn hóa 0..1
  manualRect?: Rect;
  fitInside916SafeZone?: boolean;
}

export interface CropPlanResult {
  mode: CropMode;
  modeLabel: string;
  sourceDimensions: { width: number; height: number };
  targetDimensions: { width: number; height: number };
  sourceCropRect: Rect;
  destDrawRect: Rect;
  padding: { top: number; bottom: number; left: number; right: number };
  backgroundBlur: {
    enabled: boolean;
    blurRadiusPx: number;
    darkenOpacity: number;
  };
}

export interface CoverPickerInput {
  durationSec?: number;
  requestedTimestampSec?: number;
  hookText?: string;
  targetWidth: number;
  targetHeight: number;
  is916?: boolean;
  customTextRect?: Rect;
}

export interface CoverPlanResult {
  timestampSec: number;
  hookText: string;
  textBox: Rect;
  insideSafeZone: boolean;
  adjustedIntoSafeZone: boolean;
  safeZoneSpec: typeof UNIVERSAL_9_16_SAFE_ZONE | null;
}

export interface WatermarkPlanInput {
  logo?: WorkspaceBrandLogo;
  targetWidth: number;
  targetHeight: number;
  is916?: boolean;
  preferredCorner?: WatermarkCorner;
  strictCornerValidation?: boolean;
  maxLogoWidthPx?: number;
}

export interface WatermarkPlanResult {
  enabled: boolean;
  logoUrl?: string;
  corner: WatermarkCorner;
  cornerLabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  forbiddenCornerRejected: boolean;
  warning?: string;
}

export interface ChannelMediaProcessingPlan {
  channel: ChannelId;
  sourceAsset: MediaAssetInput;
  targetOutputMime: string;
  requiresJpegConversion: boolean;
  targetDimensions: { width: number; height: number };
  cropPlan: CropPlanResult;
  coverPlan?: CoverPlanResult;
  watermarkPlan: WatermarkPlanResult;
  validationWarnings: ValidationWarning[];
  hasBlockingErrors: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function calculateCropPlan(req: CropPlanRequest): CropPlanResult {
  const { sourceWidth, sourceHeight, targetWidth, targetHeight, mode } = req;
  if (
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    targetWidth <= 0 ||
    targetHeight <= 0
  ) {
    throw new Error('Kích thước ảnh hoặc video nguồn và đích phải lớn hơn 0.');
  }

  const targetAspect = targetWidth / targetHeight;
  const sourceAspect = sourceWidth / sourceHeight;

  if (mode === 'pad_blur_bg') {
    const safeArea =
      req.fitInside916SafeZone &&
      targetWidth === UNIVERSAL_9_16_SAFE_ZONE.canvasWidth &&
      targetHeight === UNIVERSAL_9_16_SAFE_ZONE.canvasHeight
        ? UNIVERSAL_9_16_SAFE_ZONE.safeRect
        : { x: 0, y: 0, width: targetWidth, height: targetHeight };

    const scale = Math.min(
      safeArea.width / sourceWidth,
      safeArea.height / sourceHeight
    );
    const destWidth = Math.round(sourceWidth * scale);
    const destHeight = Math.round(sourceHeight * scale);
    const destX = Math.round(safeArea.x + (safeArea.width - destWidth) / 2);
    const destY = Math.round(safeArea.y + (safeArea.height - destHeight) / 2);

    return {
      mode,
      modeLabel: CROP_MODE_LABELS[mode],
      sourceDimensions: { width: sourceWidth, height: sourceHeight },
      targetDimensions: { width: targetWidth, height: targetHeight },
      sourceCropRect: { x: 0, y: 0, width: sourceWidth, height: sourceHeight },
      destDrawRect: { x: destX, y: destY, width: destWidth, height: destHeight },
      padding: {
        top: destY,
        bottom: targetHeight - (destY + destHeight),
        left: destX,
        right: targetWidth - (destX + destWidth),
      },
      backgroundBlur: {
        enabled: true,
        blurRadiusPx: 24,
        darkenOpacity: 0.25,
      },
    };
  }

  if (mode === 'manual_crop') {
    const manual = req.manualRect ?? {
      x: 0,
      y: 0,
      width: sourceWidth,
      height: sourceHeight,
    };
    const clampedW = clamp(Math.round(manual.width), 1, sourceWidth);
    const clampedH = clamp(Math.round(manual.height), 1, sourceHeight);
    const clampedX = clamp(Math.round(manual.x), 0, sourceWidth - clampedW);
    const clampedY = clamp(Math.round(manual.y), 0, sourceHeight - clampedH);

    return {
      mode,
      modeLabel: CROP_MODE_LABELS[mode],
      sourceDimensions: { width: sourceWidth, height: sourceHeight },
      targetDimensions: { width: targetWidth, height: targetHeight },
      sourceCropRect: {
        x: clampedX,
        y: clampedY,
        width: clampedW,
        height: clampedH,
      },
      destDrawRect: { x: 0, y: 0, width: targetWidth, height: targetHeight },
      padding: { top: 0, bottom: 0, left: 0, right: 0 },
      backgroundBlur: { enabled: false, blurRadiusPx: 0, darkenOpacity: 0 },
    };
  }

  // Chế độ Căn tâm thông minh
  const focalX = clamp(req.focalPoint?.x ?? 0.5, 0, 1);
  const focalY = clamp(req.focalPoint?.y ?? 0.42, 0, 1);

  let cropWidth: number;
  let cropHeight: number;

  if (sourceAspect > targetAspect) {
    // Nguồn rộng hơn -> cắt theo chiều ngang
    cropHeight = sourceHeight;
    cropWidth = Math.round(sourceHeight * targetAspect);
  } else {
    // Nguồn cao hơn -> cắt theo chiều dọc
    cropWidth = sourceWidth;
    cropHeight = Math.round(sourceWidth / targetAspect);
  }

  cropWidth = clamp(cropWidth, 1, sourceWidth);
  cropHeight = clamp(cropHeight, 1, sourceHeight);

  const idealCenterX = focalX * sourceWidth;
  const idealCenterY = focalY * sourceHeight;

  const srcX = clamp(
    Math.round(idealCenterX - cropWidth / 2),
    0,
    sourceWidth - cropWidth
  );
  const srcY = clamp(
    Math.round(idealCenterY - cropHeight / 2),
    0,
    sourceHeight - cropHeight
  );

  return {
    mode: 'smart_focus',
    modeLabel: CROP_MODE_LABELS.smart_focus,
    sourceDimensions: { width: sourceWidth, height: sourceHeight },
    targetDimensions: { width: targetWidth, height: targetHeight },
    sourceCropRect: { x: srcX, y: srcY, width: cropWidth, height: cropHeight },
    destDrawRect: { x: 0, y: 0, width: targetWidth, height: targetHeight },
    padding: { top: 0, bottom: 0, left: 0, right: 0 },
    backgroundBlur: { enabled: false, blurRadiusPx: 0, darkenOpacity: 0 },
  };
}

export function computeCoverPlan(input: CoverPickerInput): CoverPlanResult {
  const duration = Math.max(0, input.durationSec ?? 0);
  const defaultTs =
    duration > 0 ? Number(Math.min(1.5, duration * 0.15).toFixed(2)) : 0;
  const timestampSec =
    typeof input.requestedTimestampSec === 'number'
      ? clamp(Number(input.requestedTimestampSec.toFixed(2)), 0, duration || input.requestedTimestampSec)
      : defaultTs;

  const is916 =
    input.is916 ??
    Math.abs(input.targetWidth / input.targetHeight - 9 / 16) < 0.05;
  const hookText = (input.hookText ?? '').trim();

  if (is916) {
    const scaleX = input.targetWidth / UNIVERSAL_9_16_SAFE_ZONE.canvasWidth;
    const scaleY = input.targetHeight / UNIVERSAL_9_16_SAFE_ZONE.canvasHeight;
    const safe = {
      x: Math.round(UNIVERSAL_9_16_SAFE_ZONE.safeRect.x * scaleX),
      y: Math.round(UNIVERSAL_9_16_SAFE_ZONE.safeRect.y * scaleY),
      width: Math.round(UNIVERSAL_9_16_SAFE_ZONE.safeRect.width * scaleX),
      height: Math.round(UNIVERSAL_9_16_SAFE_ZONE.safeRect.height * scaleY),
    };

    if (input.customTextRect) {
      const normalizedRect = {
        x: Math.round(input.customTextRect.x / scaleX),
        y: Math.round(input.customTextRect.y / scaleY),
        width: Math.round(input.customTextRect.width / scaleX),
        height: Math.round(input.customTextRect.height / scaleY),
      };
      const inside = isRectInside916SafeZone(normalizedRect);
      if (inside) {
        return {
          timestampSec,
          hookText,
          textBox: input.customTextRect,
          insideSafeZone: true,
          adjustedIntoSafeZone: false,
          safeZoneSpec: UNIVERSAL_9_16_SAFE_ZONE,
        };
      }
      // Kéo khung chữ về trong Vùng An Toàn
      const clampedW = Math.min(input.customTextRect.width, safe.width);
      const clampedH = Math.min(input.customTextRect.height, safe.height);
      const clampedX = clamp(
        input.customTextRect.x,
        safe.x,
        safe.x + safe.width - clampedW
      );
      const clampedY = clamp(
        input.customTextRect.y,
        safe.y,
        safe.y + safe.height - clampedH
      );
      return {
        timestampSec,
        hookText,
        textBox: {
          x: clampedX,
          y: clampedY,
          width: clampedW,
          height: clampedH,
        },
        insideSafeZone: true,
        adjustedIntoSafeZone: true,
        safeZoneSpec: UNIVERSAL_9_16_SAFE_ZONE,
      };
    }

    // Đặt khung tiêu đề mặc định ở phần trên Vùng An Toàn
    const boxWidth = Math.round(safe.width * 0.92);
    const boxHeight = Math.round(safe.height * 0.16);
    const boxX = Math.round(safe.x + (safe.width - boxWidth) / 2);
    const boxY = Math.round(safe.y + 80 * scaleY);

    return {
      timestampSec,
      hookText,
      textBox: { x: boxX, y: boxY, width: boxWidth, height: boxHeight },
      insideSafeZone: true,
      adjustedIntoSafeZone: false,
      safeZoneSpec: UNIVERSAL_9_16_SAFE_ZONE,
    };
  }

  // Bố cục ảnh bìa khung ngang/vuông/dọc 4:5
  const marginX = Math.round(input.targetWidth * 0.08);
  const marginY = Math.round(input.targetHeight * 0.08);
  const boxWidth = input.targetWidth - marginX * 2;
  const boxHeight = Math.round(input.targetHeight * 0.22);

  return {
    timestampSec,
    hookText,
    textBox: input.customTextRect ?? {
      x: marginX,
      y: marginY,
      width: boxWidth,
      height: boxHeight,
    },
    insideSafeZone: true,
    adjustedIntoSafeZone: false,
    safeZoneSpec: null,
  };
}

export function computeWatermarkPlan(
  input: WatermarkPlanInput
): WatermarkPlanResult {
  const is916 =
    input.is916 ??
    Math.abs(input.targetWidth / input.targetHeight - 9 / 16) < 0.05;

  if (!input.logo) {
    const fallbackCorner = is916 ? DEFAULT_WATERMARK_9_16.corner : 'top-left';
    return {
      enabled: false,
      corner: fallbackCorner,
      cornerLabel: WATERMARK_CORNER_LABELS[fallbackCorner],
      x: is916 ? DEFAULT_WATERMARK_9_16.x : 32,
      y: is916 ? DEFAULT_WATERMARK_9_16.y : 32,
      width: 0,
      height: 0,
      opacity: 0,
      forbiddenCornerRejected: false,
    };
  }

  const requestedCorner: WatermarkCorner =
    input.preferredCorner ??
    input.logo.preferredCorner ??
    DEFAULT_WATERMARK_9_16.corner;

  let finalCorner: WatermarkCorner = requestedCorner;
  let forbiddenCornerRejected = false;
  let warning: string | undefined;

  if (FORBIDDEN_WATERMARK_CORNERS.includes(requestedCorner)) {
    if (input.strictCornerValidation) {
      throw new Error(
        `Vị trí "${WATERMARK_CORNER_LABELS[requestedCorner]}" bị cấm gắn logo vì đè lên cụm nút tương tác của nền tảng.`
      );
    }
    forbiddenCornerRejected = true;
    finalCorner = 'top-left';
    warning =
      'Góc dưới bên phải bị cấm gắn logo vì trùng vùng nút bấm của nền tảng; đã tự động chuyển về góc trên bên trái.';
  }

  const maxLogoW = input.maxLogoWidthPx ?? Math.round(input.targetWidth * 0.16);
  const scale = Math.min(1, maxLogoW / input.logo.width);
  const drawW = Math.max(24, Math.round(input.logo.width * scale));
  const drawH = Math.max(24, Math.round(input.logo.height * scale));
  const opacity = input.logo.opacity ?? 0.85;

  let x: number;
  let y: number;

  if (is916) {
    const scaleX = input.targetWidth / UNIVERSAL_9_16_SAFE_ZONE.canvasWidth;
    const scaleY = input.targetHeight / UNIVERSAL_9_16_SAFE_ZONE.canvasHeight;

    switch (finalCorner) {
      case 'top-left':
        x = Math.round(DEFAULT_WATERMARK_9_16.x * scaleX); // 64 trên khung 1080x1920
        y = Math.round(DEFAULT_WATERMARK_9_16.y * scaleY); // 190 trên khung 1080x1920
        break;
      case 'top-right':
        x = Math.round(
          (UNIVERSAL_9_16_SAFE_ZONE.safeRect.x +
            UNIVERSAL_9_16_SAFE_ZONE.safeRect.width) *
            scaleX -
            drawW
        );
        y = Math.round(DEFAULT_WATERMARK_9_16.y * scaleY);
        break;
      case 'bottom-left':
        x = Math.round(DEFAULT_WATERMARK_9_16.x * scaleX);
        y = Math.round(
          (UNIVERSAL_9_16_SAFE_ZONE.safeRect.y +
            UNIVERSAL_9_16_SAFE_ZONE.safeRect.height) *
            scaleY -
            drawH
        );
        break;
      case 'bottom-right':
        x = Math.round(DEFAULT_WATERMARK_9_16.x * scaleX);
        y = Math.round(DEFAULT_WATERMARK_9_16.y * scaleY);
        break;
    }
  } else {
    const pad = Math.round(input.targetWidth * 0.03);
    switch (finalCorner) {
      case 'top-left':
        x = pad;
        y = pad;
        break;
      case 'top-right':
        x = input.targetWidth - pad - drawW;
        y = pad;
        break;
      case 'bottom-left':
        x = pad;
        y = input.targetHeight - pad - drawH;
        break;
      case 'bottom-right':
        x = pad;
        y = pad;
        break;
    }
  }

  return {
    enabled: true,
    logoUrl: input.logo.url,
    corner: finalCorner,
    cornerLabel: WATERMARK_CORNER_LABELS[finalCorner],
    x,
    y,
    width: drawW,
    height: drawH,
    opacity,
    forbiddenCornerRejected,
    warning,
  };
}

export function buildChannelMediaPlan(params: {
  asset: MediaAssetInput;
  channel: ChannelId;
  cropMode?: CropMode;
  focalPoint?: { x: number; y: number };
  manualRect?: Rect;
  coverHookText?: string;
  coverTimestampSec?: number;
  logo?: WorkspaceBrandLogo;
  preferredWatermarkCorner?: WatermarkCorner;
}): ChannelMediaProcessingPlan {
  const { asset, channel } = params;
  const spec = CHANNEL_MEDIA_SPECS[channel];
  const validationWarnings = validateMediaForChannel(asset, channel);

  const isVideo = asset.kind === 'video';
  const targetDimensions = isVideo
    ? spec.video.recommendedDimensions
    : channel === 'instagram' || channel === 'facebook' || channel === 'threads'
      ? (spec.image.recommendedDimensions['4:5'] ?? { width: 1080, height: 1350 })
      : channel === 'zalo'
        ? (spec.image.recommendedDimensions['4:3'] ?? { width: 1200, height: 900 })
        : (spec.image.recommendedDimensions['9:16'] ?? { width: 1080, height: 1920 });

  const is916 =
    Math.abs(targetDimensions.width / targetDimensions.height - 9 / 16) < 0.05;

  const cropPlan = calculateCropPlan({
    sourceWidth: asset.width,
    sourceHeight: asset.height,
    targetWidth: targetDimensions.width,
    targetHeight: targetDimensions.height,
    mode: params.cropMode ?? 'smart_focus',
    focalPoint: params.focalPoint,
    manualRect: params.manualRect,
    fitInside916SafeZone: is916,
  });

  const coverPlan = isVideo
    ? computeCoverPlan({
        durationSec: asset.durationSec,
        requestedTimestampSec: params.coverTimestampSec,
        hookText: params.coverHookText,
        targetWidth: targetDimensions.width,
        targetHeight: targetDimensions.height,
        is916,
      })
    : undefined;

  const watermarkPlan = computeWatermarkPlan({
    logo: params.logo,
    targetWidth: targetDimensions.width,
    targetHeight: targetDimensions.height,
    is916,
    preferredCorner: params.preferredWatermarkCorner,
  });

  const requiresJpegConversion = validationWarnings.some(
    (w) => w.requiresJpegConversion
  );
  const targetOutputMime = requiresJpegConversion
    ? 'image/jpeg'
    : asset.mimeType;

  const hasBlockingErrors = validationWarnings.some(
    (w) => w.severity === 'error'
  );

  return {
    channel,
    sourceAsset: asset,
    targetOutputMime,
    requiresJpegConversion,
    targetDimensions,
    cropPlan,
    coverPlan,
    watermarkPlan,
    validationWarnings,
    hasBlockingErrors,
  };
}
