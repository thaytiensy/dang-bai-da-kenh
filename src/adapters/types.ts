import {
  ChannelId,
  ConnectedAccount,
  MediaItem,
} from '../core/types/backend';
import { CryptoVault } from '../core/security/crypto-vault';

export type MockScenario =
  | 'SUCCESS'
  | 'TOKEN_EXPIRED_401'
  | 'RATE_LIMIT_429'
  | 'TRANSIENT_500';

export interface AdapterPublishPayload {
  workspaceId: string;
  postId: string;
  variantId: string;
  channel: ChannelId;
  title?: string;
  caption: string;
  hashtags: string[];
  mediaItems: MediaItem[];
  firstComment?: string | null;
  platformOptions?: Record<string, unknown>;
  scheduledAt?: string | null;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  normalized?: Record<string, unknown>;
}

export interface HttpRequest {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH';
  headers?: Record<string, string>;
  body?: unknown;
}

export interface HttpResponse {
  status: number;
  headers: Record<string, string>;
  data: Record<string, unknown>;
}

export interface HttpClient {
  request(req: HttpRequest): Promise<HttpResponse>;
}

export interface AdapterContext {
  vault: CryptoVault;
  httpClient?: HttpClient;
  now?: Date;
  mockScenario?: MockScenario;
  retryAfterSeconds?: number;
}

export interface TokenRefreshResult {
  accessToken: string;
  refreshed: boolean;
  newEncryptedAccessToken?: string;
  newEncryptedRefreshToken?: string | null;
  newKeyVersion?: string;
  newExpiresAt?: string | null;
}

export interface AdapterPublishResult {
  ok: boolean;
  sandbox: boolean;
  httpStatus: number;
  externalPostId?: string;
  externalUrl?: string;
  errorCode?: string;
  errorMessage?: string;
  retryable: boolean;
  retryAfterSeconds?: number;
  metadata?: Record<string, unknown>;
}

export interface AdapterStatusResult {
  externalPostId: string;
  status: 'PUBLISHED' | 'PROCESSING' | 'FAILED' | 'UNKNOWN';
  sandbox: boolean;
  raw?: Record<string, unknown>;
}

export interface ChannelAdapter {
  readonly channel: ChannelId;
  validatePayload(payload: AdapterPublishPayload): ValidationResult;
  ensureFreshToken(
    account: ConnectedAccount,
    vault: CryptoVault,
    ctx?: Pick<AdapterContext, 'httpClient' | 'now'>
  ): Promise<TokenRefreshResult>;
  publish(
    payload: AdapterPublishPayload,
    account: ConnectedAccount,
    ctx: AdapterContext
  ): Promise<AdapterPublishResult>;
  getStatus(
    externalPostId: string,
    account: ConnectedAccount,
    ctx: AdapterContext
  ): Promise<AdapterStatusResult>;
}

export function isHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s)]+/gi);
  return matches ?? [];
}

export function getAspectRatio(item: MediaItem): number | null {
  if (!item.width || !item.height || item.height <= 0) return null;
  return item.width / item.height;
}

export function getExtensionFromUrl(url: string): string {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    const dot = pathname.lastIndexOf('.');
    return dot >= 0 ? pathname.slice(dot + 1) : '';
  } catch {
    return '';
  }
}

const graphemeSegmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const EMOJI_PATTERN = /\p{Extended_Pictographic}|\u200D|\uFE0F/u;

/**
 * Threads counts regular characters as 1, while emoji/ZWJ/flag clusters
 * count by their UTF-8 byte length (e.g., 4 bytes for standard emoji, 8+ for flags/ZWJ).
 */
export function measureThreadsLength(text: string): number {
  let total = 0;
  for (const { segment } of graphemeSegmenter.segment(text)) {
    const firstCp = segment.codePointAt(0) ?? 0;
    if (firstCp > 0xffff || EMOJI_PATTERN.test(segment)) {
      total += Buffer.byteLength(segment, 'utf8');
    } else {
      total += segment.length;
    }
  }
  return total;
}

export function splitThreadsText(text: string, maxUnits = 500): string[] {
  if (measureThreadsLength(text) <= maxUnits) {
    return [text];
  }
  const chunks: string[] = [];
  const words = text.split(/\s+/);
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureThreadsLength(candidate) <= maxUnits) {
      current = candidate;
      continue;
    }

    if (current) {
      chunks.push(current);
      current = '';
    }

    if (measureThreadsLength(word) <= maxUnits) {
      current = word;
    } else {
      // Split oversized token by grapheme boundaries
      let piece = '';
      for (const { segment } of graphemeSegmenter.segment(word)) {
        if (measureThreadsLength(piece + segment) > maxUnits) {
          if (piece) chunks.push(piece);
          piece = segment;
        } else {
          piece += segment;
        }
      }
      current = piece;
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

export const defaultFetchHttpClient: HttpClient = {
  async request(req: HttpRequest): Promise<HttpResponse> {
    const res = await fetch(req.url, {
      method: req.method,
      headers: {
        'Content-Type': 'application/json',
        ...(req.headers ?? {}),
      },
      body: req.body !== undefined && req.method !== 'GET' ? JSON.stringify(req.body) : undefined,
    });
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v;
    });
    let data: Record<string, unknown> = {};
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      data = {};
    }
    return { status: res.status, headers, data };
  },
};
