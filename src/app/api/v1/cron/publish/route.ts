import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { fail, ok } from '@/lib/http/response';
import { fallbackStore } from '@/lib/services/fallback-store';

function isAuthorizedCron(request: NextRequest): boolean {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) {
    return process.env.NODE_ENV !== 'production';
  }
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
    return false;
  }
  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configuredSecret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return fail(401, 'UNAUTHORIZED_CRON', 'Thiếu hoặc sai mã bảo mật chạy lịch tự động.');
  }
  const result = fallbackStore.runDueCronJobs();
  return ok(result);
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return fail(401, 'UNAUTHORIZED_CRON', 'Thiếu hoặc sai mã bảo mật chạy lịch tự động.');
  }
  const result = fallbackStore.runDueCronJobs();
  return ok(result);
}
