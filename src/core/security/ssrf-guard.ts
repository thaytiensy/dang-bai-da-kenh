/**
 * SSRF Guard - Bảo vệ chống tấn công Server-Side Request Forgery
 * Kiểm tra và ngăn chặn các URL trỏ vào mạng nội bộ, localhost hoặc metadata services
 */

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '0:0:0:0:0:0:0:0',
  'metadata.google.internal',
  'instance-data',
]);

/**
 * Kiểm tra xem IP có thuộc dải IP riêng / nội bộ không (RFC 1918, RFC 3927, Loopback)
 */
function isPrivateIp(ip: string): boolean {
  // IPv4 Loopback (127.0.0.0/8)
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) return true;

  // RFC 1918 Private Ranges:
  // 10.0.0.0 - 10.255.255.255
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) return true;

  // 172.16.0.0 - 172.31.255.255
  const m172 = ip.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const octet = parseInt(m172[1], 10);
    if (octet >= 16 && octet <= 31) return true;
  }

  // 192.168.0.0 - 192.168.255.255
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(ip)) return true;

  // Link-local / Cloud Metadata (169.254.0.0/16)
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(ip)) return true;

  // Carrier-grade NAT (100.64.0.0/10)
  const m100 = ip.match(/^100\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m100) {
    const octet = parseInt(m100[1], 10);
    if (octet >= 64 && octet <= 127) return true;
  }

  // Zero-address
  if (ip === '0.0.0.0') return true;

  return false;
}

export interface UrlSafetyCheckResult {
  safe: boolean;
  reason?: string;
  normalizedUrl?: string;
}

function rejectedUrlResult(reason: string): UrlSafetyCheckResult {
  return { safe: false, reason };
}

/**
 * Kiểm tra độ an toàn của URL trước khi thực hiện HTTP request ra bên ngoài
 */
export function isSafeInternetUrl(urlStr: string): UrlSafetyCheckResult {
  if (!urlStr || typeof urlStr !== 'string') {
    return rejectedUrlResult('URL không được để trống.');
  }

  let parsed: URL;
  try {
    parsed = new URL(urlStr.trim());
  } catch {
    return rejectedUrlResult('Định dạng URL không hợp lệ.');
  }

  // Chỉ cho phép giao thức http: và https:
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      safe: false,
      reason: `Giao thức ${parsed.protocol} không được hỗ trợ. Chỉ chấp nhận HTTP/HTTPS.`,
    };
  }

  const hostname = parsed.hostname.toLowerCase();

  // Kiểm tra danh sách hostname bị chặn
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    return { safe: false, reason: `Không cho phép truy cập địa chỉ máy cục bộ (${hostname}).` };
  }

  // Chặn domain kết thúc bằng đuôi nội bộ
  if (
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.home') ||
    hostname.endsWith('.lan')
  ) {
    return {
      safe: false,
      reason: `Không cho phép truy cập tên miền mạng nội bộ (${hostname}).`,
    };
  }

  // Kiểm tra nếu hostname là IPv4 trực tiếp
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    if (isPrivateIp(hostname)) {
      return {
        safe: false,
        reason: `Địa chỉ IP ${hostname} thuộc dải mạng nội bộ hoặc máy chủ bảo mật.`,
      };
    }
  }

  // Chặn IPv6 loopback / unique local
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    const rawIpv6 = hostname.slice(1, -1).toLowerCase();
    if (rawIpv6 === '::1' || rawIpv6.startsWith('fc') || rawIpv6.startsWith('fd') || rawIpv6.startsWith('fe80')) {
      return {
        safe: false,
        reason: 'Không cho phép truy cập địa chỉ IPv6 nội bộ.',
      };
    }
  }

  return {
    safe: true,
    normalizedUrl: parsed.toString(),
  };
}

export function assertSafeInternetUrl(urlStr: string): string {
  const result = isSafeInternetUrl(urlStr);
  if (!result.safe) {
    throw new Error(`[Bảo vệ SSRF] ${result.reason ?? 'URL không an toàn.'}`);
  }
  return result.normalizedUrl!;
}
