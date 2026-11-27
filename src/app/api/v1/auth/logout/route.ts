import { clearSessionCookies } from '@/lib/auth/session';
import { ok } from '@/lib/http/response';

export async function POST() {
  const response = ok({ loggedOut: true });
  return clearSessionCookies(response);
}
