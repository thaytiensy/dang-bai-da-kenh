import crypto from 'node:crypto';
import { put } from '@vercel/blob';
import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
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

    const assetId = crypto.randomUUID();
    const safeName = fileEntry.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'tep-media';
    const objectKey = `khong-gian/${tenant.ctx.workspace.id}/phuong-tien/${assetId}-${safeName}`;

    const blob = await put(objectKey, fileEntry, {
      access: 'public',
      token: blobToken,
      contentType: mimeType,
      addRandomSuffix: false,
    });

    const plan = appRuntime.buildMediaProcessingPlan({
      fileName: safeName,
      contentType: mimeType,
      sizeBytes: fileEntry.size,
      cropMode,
      width: Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : undefined,
      height: Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : undefined,
      durationSec: Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : undefined,
      watermarkImageUrl: blob.url,
    });

    return ok(
      {
        assetId,
        workspaceId: tenant.ctx.workspace.id,
        objectKey: blob.pathname,
        publicUrl: blob.url,
        width: plan.width,
        height: plan.height,
        durationSec: plan.durationSec,
        cropMode: plan.cropMode,
        safeZoneSpec: plan.safeZoneSpec,
        processingPlan: plan.processingPlan,
      },
      { status: 201, workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
