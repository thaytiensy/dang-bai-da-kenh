import net from 'node:net';
import { describe, expect, it } from 'vitest';
import { findAvailablePort } from '../scripts/launch-safe.mjs';

describe('launch-safe port scanner', () => {
  it('selects a free port in range 4410-4499 and skips occupied ports', async () => {
    const firstPort = await findAvailablePort(4410);
    expect(firstPort).toBeGreaterThanOrEqual(4410);
    expect(firstPort).toBeLessThanOrEqual(4499);

    const blocker = net.createServer();
    await new Promise<void>((resolve) => {
      blocker.listen({ port: firstPort, host: '0.0.0.0' }, () => resolve());
    });

    try {
      const nextPort = await findAvailablePort(firstPort);
      expect(nextPort).not.toBe(firstPort);
      expect(nextPort).toBeGreaterThanOrEqual(4410);
      expect(nextPort).toBeLessThanOrEqual(4499);
    } finally {
      await new Promise<void>((resolve) => blocker.close(() => resolve()));
    }
  });
});
