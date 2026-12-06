import { fail, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function GET() {
  try {
    const health = await appRuntime.checkHealth();
    return ok(health);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Không thể kết nối tới cơ sở dữ liệu.';
    return fail(503, 'DATABASE_UNAVAILABLE', message);
  }
}
