import crypto from 'node:crypto';
import type { PlanTier } from '@/types/omni';

export function createSignedCopilotCode(seedSegment: string, secret: string): string {
  const cleanSeed = seedSegment.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'PRO1';
  const body = cleanSeed.padEnd(4, 'X');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`PRO-${body}`)
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
  return `PRO-${body}-${sig}`;
}

export function createSignedPlanCode(
  planTier: Exclude<PlanTier, 'FREE'>,
  seedSegment: string,
  secret: string
): string {
  const cleanSeed = seedSegment.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'TEAM';
  const body = cleanSeed.padEnd(4, 'X');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`PLAN-${planTier}-${body}`)
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
  return `PLAN-${planTier}-${body}-${sig}`;
}

export function verifyCopilotActivationCodeServer(rawCode: string): {
  ok: boolean;
  billingCycle: 'monthly' | 'yearly';
  code: string;
} {
  const code = (rawCode || '').trim().toUpperCase();
  if (!code) {
    return { ok: false, billingCycle: 'monthly', code: '' };
  }

  const configuredCodes = (process.env.PRO_ACTIVATION_CODES || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  if (configuredCodes.includes(code)) {
    const billingCycle = code.includes('-YR') || code.includes('YEAR') || code.endsWith('Y')
      ? 'yearly'
      : 'monthly';
    return { ok: true, billingCycle, code };
  }

  const serverSecret = process.env.PRO_LICENSE_SECRET?.trim();
  if (serverSecret) {
    const parts = code.split('-');
    if (parts.length === 3 && parts[0] === 'PRO' && parts[1] && parts[2]) {
      const expected = crypto
        .createHmac('sha256', serverSecret)
        .update(`PRO-${parts[1]}`)
        .digest('hex')
        .slice(0, 4)
        .toUpperCase();
      if (
        expected.length === parts[2].length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2]))
      ) {
        const billingCycle = parts[1].endsWith('Y') || parts[1].startsWith('Y') ? 'yearly' : 'monthly';
        return { ok: true, billingCycle, code };
      }
    }
  }

  return { ok: false, billingCycle: 'monthly', code };
}

export function verifyWorkspacePlanActivationCodeServer(
  rawCode: string,
  expectedTier: Exclude<PlanTier, 'FREE'>
): { ok: boolean; code: string } {
  const code = (rawCode || '').trim().toUpperCase();
  if (!code) {
    return { ok: false, code: '' };
  }

  const configuredCodes = (process.env.BILLING_ACTIVATION_CODES || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  if (configuredCodes.includes(code) || configuredCodes.includes(`${expectedTier}:${code}`)) {
    return { ok: true, code };
  }

  const secret =
    process.env.BILLING_LICENSE_SECRET?.trim() || process.env.PRO_LICENSE_SECRET?.trim();
  if (secret) {
    const parts = code.split('-');
    if (
      parts.length === 4 &&
      parts[0] === 'PLAN' &&
      parts[1] === expectedTier &&
      parts[2] &&
      parts[3]
    ) {
      const expected = crypto
        .createHmac('sha256', secret)
        .update(`PLAN-${expectedTier}-${parts[2]}`)
        .digest('hex')
        .slice(0, 4)
        .toUpperCase();
      if (
        expected.length === parts[3].length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[3]))
      ) {
        return { ok: true, code };
      }
    }
  }

  return { ok: false, code };
}
