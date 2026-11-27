import { NextResponse } from 'next/server';
import type { ZodError } from 'zod';
import type { ApiMeta, ApiResponse } from '@/types/omni';

function buildMeta(options?: {
  workspaceId?: string;
  requestId?: string;
  pagination?: ApiMeta['pagination'];
}): ApiMeta {
  return {
    timestamp: new Date().toISOString(),
    ...(options?.workspaceId ? { workspaceId: options.workspaceId } : {}),
    ...(options?.requestId ? { requestId: options.requestId } : {}),
    ...(options?.pagination ? { pagination: options.pagination } : {}),
  };
}

export function ok<T>(
  data: T,
  options?: {
    status?: number;
    workspaceId?: string;
    requestId?: string;
    pagination?: ApiMeta['pagination'];
  }
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      ok: true,
      data,
      meta: buildMeta(options),
    },
    { status: options?.status ?? 200 }
  );
}

export function fail(
  status: number,
  code: string,
  message: string,
  options?: {
    details?: unknown;
    workspaceId?: string;
    requestId?: string;
  }
): NextResponse<ApiResponse<never>> {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(options?.details !== undefined ? { details: options.details } : {}),
      },
      meta: buildMeta(options),
    },
    { status }
  );
}

export function fromZodError(
  error: ZodError,
  options?: { workspaceId?: string; requestId?: string }
): NextResponse<ApiResponse<never>> {
  return fail(400, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ.', {
    details: error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
    ...options,
  });
}
