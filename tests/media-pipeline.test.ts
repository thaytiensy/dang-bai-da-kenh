import { describe, expect, it } from 'vitest';
import {
  buildChannelMediaPlan,
  calculateCropPlan,
  computeCoverPlan,
  computeWatermarkPlan,
  DEFAULT_WATERMARK_9_16,
  isRectInside916SafeZone,
  UNIVERSAL_9_16_SAFE_ZONE,
  validateMediaForChannel,
} from '@/core/index';

describe('media-spec & media-processor', () => {
  it('defines exact Universal 9:16 Safe Zone (1080x1920 -> 860x1180)', () => {
    expect(UNIVERSAL_9_16_SAFE_ZONE.canvasWidth).toBe(1080);
    expect(UNIVERSAL_9_16_SAFE_ZONE.canvasHeight).toBe(1920);
    expect(UNIVERSAL_9_16_SAFE_ZONE.margins).toEqual({
      top: 220,
      bottom: 520,
      left: 60,
      right: 160,
    });
    expect(UNIVERSAL_9_16_SAFE_ZONE.safeRect).toEqual({
      x: 60,
      y: 220,
      width: 860,
      height: 1180,
    });
  });

  it('warns PNG -> JPEG conversion on Instagram & TikTok in pure Vietnamese', () => {
    const pngAsset = {
      filename: 'product-shot.png',
      kind: 'image' as const,
      mimeType: 'image/png',
      width: 1080,
      height: 1350,
      fileSizeBytes: 2 * 1024 * 1024,
    };

    const igWarnings = validateMediaForChannel(pngAsset, 'instagram');
    const igPngWarn = igWarnings.find(
      (w) => w.code === 'MIME_PNG_TO_JPEG_RECOMMENDED' && w.requiresJpegConversion
    );
    expect(igPngWarn).toBeDefined();
    expect(igPngWarn?.severityLabel).toBe('Cảnh báo');
    expect(igPngWarn?.message).toContain('khuyến nghị dùng ảnh JPEG thay cho PNG');

    const ttWarnings = validateMediaForChannel(
      { ...pngAsset, width: 1080, height: 1920 },
      'tiktok'
    );
    expect(
      ttWarnings.some(
        (w) => w.code === 'MIME_PNG_TO_JPEG_RECOMMENDED' && w.requiresJpegConversion
      )
    ).toBe(true);
  });

  it('validates video duration limits (FB Reels 3-90s, YT Shorts <= 180s) and aspect ratio', () => {
    const longReel = {
      filename: 'demo.mp4',
      kind: 'video' as const,
      mimeType: 'video/mp4',
      width: 1920,
      height: 1080,
      fileSizeBytes: 25 * 1024 * 1024,
      durationSec: 120,
    };

    const fbWarnings = validateMediaForChannel(longReel, 'facebook');
    const durErr = fbWarnings.find(
      (w) => w.code === 'DURATION_OUT_OF_RANGE' && w.severity === 'error'
    );
    expect(durErr).toBeDefined();
    expect(durErr?.severityLabel).toBe('Lỗi chặn đăng');
    expect(durErr?.message).toContain('giây không hợp lệ');
    expect(fbWarnings.some((w) => w.code === 'ASPECT_RATIO_MISMATCH')).toBe(
      true
    );

    const ytOkWarnings = validateMediaForChannel(longReel, 'youtube_shorts');
    expect(ytOkWarnings.some((w) => w.code === 'DURATION_OUT_OF_RANGE')).toBe(
      false
    );

    const ytTooLong = validateMediaForChannel(
      { ...longReel, durationSec: 190 },
      'youtube_shorts'
    );
    expect(
      ytTooLong.some(
        (w) => w.code === 'DURATION_OUT_OF_RANGE' && w.severity === 'error'
      )
    ).toBe(true);

    const fbTooShort = validateMediaForChannel(
      { ...longReel, width: 1080, height: 1920, durationSec: 2 },
      'facebook'
    );
    expect(
      fbTooShort.some(
        (w) => w.code === 'DURATION_OUT_OF_RANGE' && w.severity === 'error'
      )
    ).toBe(true);
  });

  it('catches overlay elements outside Universal 9:16 Safe Zone with Vietnamese message', () => {
    const videoWithBadOverlay = {
      filename: 'short.mp4',
      kind: 'video' as const,
      mimeType: 'video/mp4',
      width: 1080,
      height: 1920,
      fileSizeBytes: 15 * 1024 * 1024,
      durationSec: 30,
      overlayRects: [
        { label: 'Tiêu đề hợp lệ', x: 100, y: 300, width: 700, height: 120 },
        { label: 'Chữ đè cụm nút dưới', x: 100, y: 1500, width: 700, height: 120 },
        { label: 'Nhãn đè nút phải', x: 850, y: 800, width: 180, height: 150 },
      ],
    };

    const warnings = validateMediaForChannel(videoWithBadOverlay, 'tiktok');
    const safeZoneWarnings = warnings.filter(
      (w) => w.code === 'OUTSIDE_SAFE_ZONE'
    );
    expect(safeZoneWarnings).toHaveLength(2);
    expect(safeZoneWarnings[0]?.message).toContain('nằm ngoài vùng an toàn khung dọc 9:16');
  });

  it('calculates Crop coordinates and Vietnamese mode labels for all 3 modes', () => {
    const smart = calculateCropPlan({
      sourceWidth: 1920,
      sourceHeight: 1080,
      targetWidth: 1080,
      targetHeight: 1920,
      mode: 'smart_focus',
      focalPoint: { x: 0.5, y: 0.5 },
    });
    expect(smart.modeLabel).toBe('Căn tâm thông minh');
    expect(smart.sourceCropRect.height).toBe(1080);
    expect(smart.sourceCropRect.width).toBe(608);
    expect(smart.sourceCropRect.x).toBe(656);
    expect(smart.backgroundBlur.enabled).toBe(false);

    const padBlur = calculateCropPlan({
      sourceWidth: 1920,
      sourceHeight: 1080,
      targetWidth: 1080,
      targetHeight: 1920,
      mode: 'pad_blur_bg',
      fitInside916SafeZone: true,
    });
    expect(padBlur.modeLabel).toBe('Giữ khung + Nền mờ');
    expect(padBlur.backgroundBlur.enabled).toBe(true);
    expect(padBlur.destDrawRect.width).toBe(860);
    expect(isRectInside916SafeZone(padBlur.destDrawRect)).toBe(true);

    const manual = calculateCropPlan({
      sourceWidth: 1920,
      sourceHeight: 1080,
      targetWidth: 1080,
      targetHeight: 1350,
      mode: 'manual_crop',
      manualRect: { x: 1500, y: 100, width: 800, height: 1000 },
    });
    expect(manual.modeLabel).toBe('Cắt thủ công');
    expect(manual.sourceCropRect.x + manual.sourceCropRect.width).toBeLessThanOrEqual(
      1920
    );
    expect(manual.sourceCropRect.y + manual.sourceCropRect.height).toBeLessThanOrEqual(
      1080
    );
  });

  it('places Cover hook text strictly inside 9:16 Safe Zone and clamps out-of-bounds custom rects', () => {
    const coverDefault = computeCoverPlan({
      durationSec: 45,
      hookText: 'Test bình giữ nhiệt 12 tiếng',
      targetWidth: 1080,
      targetHeight: 1920,
    });
    expect(coverDefault.timestampSec).toBe(1.5);
    expect(isRectInside916SafeZone(coverDefault.textBox)).toBe(true);

    const coverClamped = computeCoverPlan({
      durationSec: 45,
      requestedTimestampSec: 12,
      hookText: 'Tiêu đề ảnh bìa',
      targetWidth: 1080,
      targetHeight: 1920,
      customTextRect: { x: 100, y: 1650, width: 800, height: 150 },
    });
    expect(coverClamped.timestampSec).toBe(12);
    expect(coverClamped.adjustedIntoSafeZone).toBe(true);
    expect(isRectInside916SafeZone(coverClamped.textBox)).toBe(true);
  });

  it('places 9:16 watermark at default top-left (x:64, y:190) and forbids bottom-right', () => {
    const logo = {
      url: 'https://cdn.example.com/logo.png',
      width: 300,
      height: 100,
      opacity: 0.9,
    };

    const defaultWm = computeWatermarkPlan({
      logo,
      targetWidth: 1080,
      targetHeight: 1920,
      is916: true,
    });
    expect(defaultWm.corner).toBe(DEFAULT_WATERMARK_9_16.corner);
    expect(defaultWm.cornerLabel).toBe('Góc trên bên trái');
    expect(defaultWm.x).toBe(64);
    expect(defaultWm.y).toBe(190);
    expect(defaultWm.forbiddenCornerRejected).toBe(false);

    const relocatedWm = computeWatermarkPlan({
      logo,
      targetWidth: 1080,
      targetHeight: 1920,
      is916: true,
      preferredCorner: 'bottom-right',
    });
    expect(relocatedWm.forbiddenCornerRejected).toBe(true);
    expect(relocatedWm.corner).toBe('top-left');
    expect(relocatedWm.x).toBe(64);
    expect(relocatedWm.y).toBe(190);
    expect(relocatedWm.warning).toContain('Góc dưới bên phải bị cấm');

    expect(() =>
      computeWatermarkPlan({
        logo,
        targetWidth: 1080,
        targetHeight: 1920,
        is916: true,
        preferredCorner: 'bottom-right',
        strictCornerValidation: true,
      })
    ).toThrow();
  });

  it('builds complete channel media processing plan with auto JPEG flag for Instagram PNG', () => {
    const plan = buildChannelMediaPlan({
      asset: {
        filename: 'anh-san-pham.png',
        kind: 'image',
        mimeType: 'image/png',
        width: 1200,
        height: 1500,
        fileSizeBytes: 3 * 1024 * 1024,
      },
      channel: 'instagram',
      logo: {
        url: 'https://cdn.example.com/shop-logo.png',
        width: 200,
        height: 80,
      },
    });

    expect(plan.requiresJpegConversion).toBe(true);
    expect(plan.targetOutputMime).toBe('image/jpeg');
    expect(plan.hasBlockingErrors).toBe(false);
    expect(plan.watermarkPlan.enabled).toBe(true);
  });
});
