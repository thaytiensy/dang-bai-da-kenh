import { ok } from '@/lib/http/response';

export async function GET() {
  return ok({
    service: 'dang-bai-da-kenh',
    mode: process.env.DATABASE_URL ? 'postgres' : 'du-phong',
    status: 'hoat-dong-tot',
  });
}
