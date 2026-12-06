import crypto from 'node:crypto';
import { put } from '@vercel/blob';
import { NextRequest } from 'next/server';
import {
  DEFAULT_WATERMARK_9_16,
  UNIVERSAL_9_16_SAFE_ZONE,
  buildChannelMediaPlan,
  calculateCropPlan,
  computeCoverPlan,
  computeWatermarkPlan,
  validateMediaForChannel,
} from '@/core/index';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, ok } from '@/lib/http/response';
import type { MediaCropMode } from '@/types/omni';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (!blobToken) {
      return fail(
        503,
        'BLOB_NOT_CONFIGURED',
        'Chưa cấu hình kho lưu trữ tệp Vercel Blob (BLOB_READ_WRITE_TOKEN).',
        { workspaceId: tenant.ctx.workspace.id }
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return fail(400, 'INVALID_FORM_DATA', 'Dữ liệu tải tệp phải ở định dạng multipart/form-data.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    const fileEntry = formData.get('file');
    if (!(fileEntry instanceof File) || fileEntry.size <= 0) {
      return fail(400, 'MISSING_FILE', 'Vui lòng chọn tệp ảnh hoặc video hợp lệ để tải lên.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    if (fileEntry.size > MAX_UPLOAD_BYTES) {
      return fail(400, 'FILE_TOO_LARGE', 'Dung lượng tệp vượt quá giới hạn 50 MB.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    const mimeType = fileEntry.type || 'application/octet-stream';
    const isImage = mimeType.startsWith('image/');
    const isVideo = mimeType.startsWith('video/');
    if (!isImage && !isVideo) {
      return fail(
        400,
        'UNSUPPORTED_MEDIA_TYPE',
        'Chỉ hỗ trợ tải lên tệp ảnh (image/*) hoặc video (video/*).',
        { workspaceId: tenant.ctx.workspace.id }
      );
    }

    const rawCropMode = String(formData.get('cropMode') || 'smart_focus');
    const cropMode: MediaCropMode =
      rawCropMode === 'pad_blur' || rawCropMode === 'manual_crop'
        ? rawCropMode
        : rawCropMode === 'manual'
          ? 'manual_crop'
          : 'smart_focus';

    const rawWidth = Number(formData.get('width'));
    const rawHeight = Number(formData.get('height'));
    const rawDuration = Number(formData.get('durationSec'));
    const width = Number.isFinite(rawWidth) && rawWidth > 0 ? Math.round(rawWidth) : 1080;
    const height = Number.isFinite(rawHeight) && rawHeight > 0 ? Math.round(rawHeight) : 1920;
    const durationSec =
      isVideo && Number.isFinite(rawDuration) && rawDuration > 0 ? Math.round(rawDuration) : undefined;

    const assetId = crypto.randomUUID();
    const safeName = fileEntry.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'tep-media';
    const objectKey = `khong-gian/${tenant.ctx.workspace.id}/phuong-tien/${assetId}-${safeName}`;

    const blob = await put(objectKey, fileEntry, {
      access: 'public',
      token: blobToken,
      contentType: mimeType,
      addRandomSuffix: false,
    });

    const mediaSpecAsset = {
      filename: safeName,
      kind: (isVideo ? 'video' : 'image') as 'video' | 'image',
      mimeType,
      width,
      height,
      fileSizeBytes: fileEntry.size,
      durationSec,
    };

    const aiCropMode =
      cropMode === 'pad_blur'
        ? 'pad_blur_bg'
        : cropMode === 'manual_crop'
          ? 'manual_crop'
          : 'smart_focus';

    const cropPlan = calculateCropPlan({
      sourceWidth: width,
      sourceHeight: height,
      targetWidth: UNIVERSAL_9_16_SAFE_ZONE.canvasWidth,
      targetHeight: UNIVERSAL_9_16_SAFE_ZONE.canvasHeight,
      mode: aiCropMode,
      fitInside916SafeZone: true,
    });

    const coverPlan = computeCoverPlan({
      durationSec: durationSec ?? 5,
      hookText: safeName,
      targetWidth: 1080,
      targetHeight: 1920,
    });

    const watermarkPlan = computeWatermarkPlan({
      logo: { url: blob.url, width: 200, height: 80, opacity: 0.9 },
      targetWidth: 1080,
      targetHeight: 1920,
      is916: true,
      preferredCorner: DEFAULT_WATERMARK_9_16.corner,
    });

    const mediaPlan = buildChannelMediaPlan({
      asset: mediaSpecAsset,
      channel: 'tiktok',
      cropMode: aiCropMode,
    });
    const tiktokWarnings = validateMediaForChannel(mediaSpecAsset, 'tiktok');

    return ok(
      {
        assetId,
        workspaceId: tenant.ctx.workspace.id,
        objectKey: blob.pathname,
        publicUrl: blob.url,
        width,
        height,
        durationSec,
        cropMode,
        safeZoneSpec: {
          frameWidth: UNIVERSAL_9_16_SAFE_ZONE.canvasWidth,
          frameHeight: UNIVERSAL_9_16_SAFE_ZONE.canvasHeight,
          safeWidth: UNIVERSAL_9_16_SAFE_ZONE.safeRect.width,
          safeHeight: UNIVERSAL_9_16_SAFE_ZONE.safeRect.height,
          margins: UNIVERSAL_9_16_SAFE_ZONE.margins,
        },
        processingPlan: {
          cropPlan,
          coverPlan,
          watermarkPlan,
          mediaPlan,
          warnings: tiktokWarnings,
        },
      },
      { status: 201, workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
