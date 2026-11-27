import crypto from 'node:crypto';
import { AppError } from '../types/backend';

const SENSITIVE_KEY_PATTERN =
  /(^|[_-])(access[-_]?token|refresh[-_]?token|id[-_]?token|token|secret|password|passwd|authorization|auth[-_]?header|api[-_]?key|private[-_]?key|client[-_]?secret|cookie|session[-_]?token|credential|signature)/i;

const BEARER_PATTERN = /(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi;
const VAULT_CIPHERTEXT_PATTERN = /\bv\d+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+\b/g;
const KNOWN_TOKEN_PREFIX_PATTERN = /\b(EAA[A-Za-z0-9]{10,}|ya29\.[A-Za-z0-9_-]{10,}|ghp_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9_-]{10,}|act\.[A-Za-z0-9._-]{10,})\b/g;

export interface CryptoVaultOptions {
  activeKeyVersion?: string;
  keys?: Record<string, string | Buffer>;
  strictEnv?: boolean;
}

export interface EncryptedTokenResult {
  ciphertext: string;
  keyVersion: string;
}

function normalizeKeyMaterial(raw: string | Buffer): Buffer {
  if (Buffer.isBuffer(raw)) {
    if (raw.length === 32) return raw;
    return crypto.createHash('sha256').update(raw).digest();
  }
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  try {
    const b64 = Buffer.from(trimmed, 'base64');
    if (b64.length === 32 && b64.toString('base64') === trimmed) {
      return b64;
    }
  } catch {
    // fallback sang sha256
  }
  return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
}

export class CryptoVault {
  private readonly activeKeyVersion: string;
  private readonly keyRing = new Map<string, Buffer>();

  constructor(options: CryptoVaultOptions = {}) {
    this.activeKeyVersion = options.activeKeyVersion ?? process.env.CRYPTO_KEY_VERSION ?? 'v1';

    if (options.keys) {
      for (const [version, material] of Object.entries(options.keys)) {
        this.keyRing.set(version, normalizeKeyMaterial(material));
      }
    }

    const envKeysJson = process.env.CRYPTO_KEYS_JSON;
    if (envKeysJson) {
      try {
        const parsed = JSON.parse(envKeysJson) as Record<string, string>;
        for (const [version, material] of Object.entries(parsed)) {
          if (typeof material === 'string' && material.length > 0) {
            this.keyRing.set(version, normalizeKeyMaterial(material));
          }
        }
      } catch {
        throw new AppError(500, 'INTERNAL_ERROR', 'Cấu hình khóa mã hóa CRYPTO_KEYS_JSON không hợp lệ');
      }
    }

    const masterKey = process.env.CRYPTO_MASTER_KEY;
    if (masterKey && !this.keyRing.has(this.activeKeyVersion)) {
      this.keyRing.set(this.activeKeyVersion, normalizeKeyMaterial(masterKey));
    }

    if (!this.keyRing.has(this.activeKeyVersion)) {
      if (options.strictEnv || process.env.NODE_ENV === 'production') {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          `Thiếu khóa mã hóa cho phiên bản "${this.activeKeyVersion}" ở môi trường vận hành`
        );
      }
      // Khóa tạm an toàn cho môi trường thử nghiệm nội bộ
      this.keyRing.set(this.activeKeyVersion, crypto.randomBytes(32));
    }
  }

  public getActiveKeyVersion(): string {
    return this.activeKeyVersion;
  }

  public encrypt(plaintext: string, aad?: string, keyVersion?: string): EncryptedTokenResult {
    if (!plaintext) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Không thể mã hóa chuỗi token rỗng');
    }
    const version = keyVersion ?? this.activeKeyVersion;
    const key = this.keyRing.get(version);
    if (!key) {
      throw new AppError(500, 'INTERNAL_ERROR', `Không tìm thấy phiên bản khóa mã hóa: ${version}`);
    }

    const iv = crypto.randomBytes(12); // Chuẩn 96-bit IV cho AES-256-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    if (aad) {
      cipher.setAAD(Buffer.from(aad, 'utf8'));
    }

    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    const packed = [
      version,
      iv.toString('base64url'),
      authTag.toString('base64url'),
      encrypted.toString('base64url'),
    ].join(':');

    return { ciphertext: packed, keyVersion: version };
  }

  public decrypt(ciphertext: string, aad?: string): string {
    const parts = ciphertext.split(':');
    if (parts.length !== 4) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Định dạng dữ liệu token đã mã hóa không hợp lệ');
    }

    const [version, ivB64, tagB64, dataB64] = parts as [string, string, string, string];
    const key = this.keyRing.get(version);
    if (!key) {
      throw new AppError(500, 'INTERNAL_ERROR', `Không tìm thấy phiên bản khóa giải mã: ${version}`);
    }

    try {
      const iv = Buffer.from(ivB64, 'base64url');
      const authTag = Buffer.from(tagB64, 'base64url');
      const data = Buffer.from(dataB64, 'base64url');

      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      if (aad) {
        decipher.setAAD(Buffer.from(aad, 'utf8'));
      }

      const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      throw new AppError(403, 'FORBIDDEN', 'Giải mã hoặc xác thực toàn vẹn token thất bại');
    }
  }

  public rotate(ciphertext: string, aad?: string): EncryptedTokenResult {
    const plaintext = this.decrypt(ciphertext, aad);
    return this.encrypt(plaintext, aad, this.activeKeyVersion);
  }
}

export function sanitizeString(value: string): string {
  return value
    .replace(BEARER_PATTERN, '$1[DA_AN]')
    .replace(VAULT_CIPHERTEXT_PATTERN, '[DA_AN_MA_HOA]')
    .replace(KNOWN_TOKEN_PREFIX_PATTERN, '[DA_AN_TOKEN]');
}

export function sanitizeForLog<T>(input: T, seen = new WeakSet<object>()): T {
  if (input === null || input === undefined) {
    return input;
  }

  if (typeof input === 'string') {
    return sanitizeString(input) as unknown as T;
  }

  if (typeof input !== 'object') {
    return input;
  }

  if (input instanceof Date) {
    return new Date(input.getTime()) as unknown as T;
  }

  if (input instanceof Error) {
    return {
      name: input.name,
      message: sanitizeString(input.message),
    } as unknown as T;
  }

  if (seen.has(input)) {
    return '[VongLap]' as unknown as T;
  }
  seen.add(input);

  if (Array.isArray(input)) {
    return input.map((item) => sanitizeForLog(item, seen)) as unknown as T;
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = '[DA_AN]';
    } else {
      out[key] = sanitizeForLog(val, seen);
    }
  }

  return out as T;
}
