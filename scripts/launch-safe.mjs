#!/usr/bin/env node
import net from 'node:net';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT_MIN = 4410;
const PORT_MAX = 4499;

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });
    server.listen({ port, host: '0.0.0.0' });
  });
}

export async function findAvailablePort(preferredPort = Number(process.env.PORT) || PORT_MIN) {
  const candidates = [];
  if (Number.isInteger(preferredPort) && preferredPort >= PORT_MIN && preferredPort <= PORT_MAX) {
    candidates.push(preferredPort);
  }
  for (let p = PORT_MIN; p <= PORT_MAX; p += 1) {
    if (p !== preferredPort) {
      candidates.push(p);
    }
  }

  for (const port of candidates) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }

  throw new Error(`Không tìm thấy cổng trống trong dải ${PORT_MIN}-${PORT_MAX}.`);
}

async function main() {
  const args = process.argv.slice(2);
  const isDev = args.includes('--dev');
  const checkOnly = args.includes('--check-only');

  const port = await findAvailablePort();
  if (checkOnly) {
    console.log(JSON.stringify({ port, range: `${PORT_MIN}-${PORT_MAX}` }));
    return;
  }

  const nextMode = isDev ? 'dev' : 'start';
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const projectRoot = path.resolve(__dirname, '..');
  const nextBin = path.join(projectRoot, 'node_modules', '.bin', process.platform === 'win32' ? 'next.cmd' : 'next');

  console.log(`[launch-safe] Đã chọn cổng trống: ${port} (dải ${PORT_MIN}-${PORT_MAX}) | Chế độ: next ${nextMode}`);

  const child = spawn(nextBin, [nextMode, '-p', String(port)], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: String(port),
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || `http://localhost:${port}`,
    },
  });

  const forwardSignal = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };

  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));

  child.on('exit', (code, signal) => {
    if (signal) {
      process.exit(1);
    }
    process.exit(code ?? 0);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[launch-safe] Lỗi khởi chạy:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
