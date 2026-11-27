import { describe, expect, it } from 'vitest';
import { AppError, CryptoVault, sanitizeForLog } from '@/core/backend-index';

describe('CryptoVault AES-256-GCM & sanitizeForLog', () => {
  it('encrypts/decrypts OAuth tokens with key_version and supports key rotation', () => {
    const vaultV1 = new CryptoVault({
      activeKeyVersion: 'v1',
      keys: {
        v1: 'super-secret-master-key-version-1',
        v2: 'super-secret-master-key-version-2',
      },
    });

    const plainToken = 'EAAGm0PX4ZCpsBAJ_secret_oauth_token_12345';
    const enc = vaultV1.encrypt(plainToken, 'ws_lumina');

    expect(enc.keyVersion).toBe('v1');
    expect(enc.ciphertext.startsWith('v1:')).toBe(true);
    expect(enc.ciphertext).not.toContain(plainToken);

    const dec = vaultV1.decrypt(enc.ciphertext, 'ws_lumina');
    expect(dec).toBe(plainToken);

    // Rotate to v2
    const vaultV2 = new CryptoVault({
      activeKeyVersion: 'v2',
      keys: {
        v1: 'super-secret-master-key-version-1',
        v2: 'super-secret-master-key-version-2',
      },
    });
    const rotated = vaultV2.rotate(enc.ciphertext, 'ws_lumina');
    expect(rotated.keyVersion).toBe('v2');
    expect(rotated.ciphertext.startsWith('v2:')).toBe(true);
    expect(vaultV2.decrypt(rotated.ciphertext, 'ws_lumina')).toBe(plainToken);
  });

  it('prevents cross-tenant ciphertext transplant via AAD binding and detects tampering', () => {
    const vault = new CryptoVault({
      keys: { v1: 'tenant-aad-test-key' },
    });

    const enc = vault.encrypt('secret_token_tenant_a', 'ws_tenant_a');

    // Trying to decrypt under tenant B AAD must fail
    expect(() => vault.decrypt(enc.ciphertext, 'ws_tenant_b')).toThrowError(AppError);

    // Tampered auth tag or ciphertext must fail
    const parts = enc.ciphertext.split(':');
    const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:AAAA${parts[3]!.slice(4)}`;
    expect(() => vault.decrypt(tampered, 'ws_tenant_a')).toThrowError(AppError);
  });

  it('sanitizes all tokens, secrets, headers, and ciphertexts from log payloads without mutation', () => {
    const rawPayload = {
      workspaceId: 'ws_demo_a',
      channel: 'facebook',
      access_token: 'EAAG_RAW_SECRET_ACCESS',
      refreshToken: 'rt_raw_secret_refresh',
      headers: {
        Authorization: 'Bearer my_super_secret_jwt_token',
        'x-api-key': 'sk-live-99999999999999',
        'content-type': 'application/json',
      },
      nested: {
        password: 'MyPassword123',
        message: 'Calling API with Bearer abc.def.ghi and encrypted v1:abc_iv:def_tag:ghi_cipher',
      },
    };

    const sanitized = sanitizeForLog(rawPayload);

    // Original object untouched
    expect(rawPayload.access_token).toBe('EAAG_RAW_SECRET_ACCESS');

    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain('EAAG_RAW_SECRET_ACCESS');
    expect(serialized).not.toContain('rt_raw_secret_refresh');
    expect(serialized).not.toContain('my_super_secret_jwt_token');
    expect(serialized).not.toContain('sk-live-99999999999999');
    expect(serialized).not.toContain('MyPassword123');
    expect(serialized).not.toContain('abc.def.ghi');
    expect(serialized).not.toContain('v1:abc_iv:def_tag:ghi_cipher');
    expect(sanitized.workspaceId).toBe('ws_demo_a');
    expect(sanitized.headers['content-type']).toBe('application/json');
  });
});
