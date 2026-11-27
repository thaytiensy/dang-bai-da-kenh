import type { PolicyMode, PolicyViolation } from '@/types/saas';

interface RulePattern {
  id: string;
  regex: RegExp;
  termLabel: string;
  category: PolicyViolation['category'];
  strictSeverity: 'blocking' | 'warning';
  socialSeverity: 'blocking' | 'warning';
  reason: string;
  replacement: string;
}

const POLICY_PATTERNS: RulePattern[] = [
  {
    id: 'abs-100',
    regex: /100%/gi,
    termLabel: '100%',
    category: 'absolute_claim',
    strictSeverity: 'blocking',
    socialSeverity: 'warning',
    reason: 'Cam kết tuyệt đối "100%" dễ bị TikTok Shop và Facebook gắn cờ vi phạm quảng cáo quá mức.',
    replacement: 'chính hãng',
  },
  {
    id: 'abs-nhat',
    regex: /\b(tốt nhất|số 1|rẻ nhất|hàng đầu|duy nhất|tuyệt đối)\b/gi,
    termLabel: 'Từ khẳng định tuyệt đối (tốt nhất / số 1 / rẻ nhất)',
    category: 'absolute_claim',
    strictSeverity: 'blocking',
    socialSeverity: 'warning',
    reason: 'Nhóm từ so sánh nhất không có chứng cứ dễ bị hạn chế hiển thị hoặc đình chỉ sản phẩm.',
    replacement: 'được ưa chuộng',
  },
  {
    id: 'abs-camket',
    regex: /\b(cam kết khỏi hẳn|trị dứt điểm|vĩnh viễn|không tái phát|bảo hành trọn đời)\b/gi,
    termLabel: 'Cam kết hiệu quả vĩnh viễn',
    category: 'absolute_claim',
    strictSeverity: 'blocking',
    socialSeverity: 'blocking',
    reason: 'Cam kết kết quả tuyệt đối vi phạm chính sách thương mại điện tử trên TikTok Shop và Facebook.',
    replacement: 'hỗ trợ cải thiện rõ rệt',
  },
  {
    id: 'med-claims',
    regex: /\b(điều trị|chữa bệnh|thuốc|kháng viêm|diệt khuẩn 100%|tái tạo tế bào|trắng da tức thì|giảm cân cấp tốc|đốt mỡ)\b/gi,
    termLabel: 'Từ khóa y tế / tác dụng sinh học quá mức',
    category: 'medical_claim',
    strictSeverity: 'blocking',
    socialSeverity: 'warning',
    reason: 'Mỹ phẩm và thực phẩm bảo vệ sức khỏe không được dùng ngôn ngữ điều trị y tế hoặc tác dụng tức thì.',
    replacement: 'giúp làm dịu và chăm sóc dịu nhẹ',
  },
  {
    id: 'counterfeit',
    regex: /\b(rep 1:1|like auth|super fake|hàng loại 1|inspired by)\b/gi,
    termLabel: 'Từ khóa hàng nhái / phân loại nhạy cảm',
    category: 'counterfeit',
    strictSeverity: 'blocking',
    socialSeverity: 'blocking',
    reason: 'Từ khóa liên quan hàng nhái hoặc bản quyền có nguy cơ bị khóa gian hàng.',
    replacement: 'thiết kế cao cấp chính hãng',
  },
  {
    id: 'off-platform-zalo-shopee',
    regex: /\b(zalo|facebook|fb cá nhân|shopee|lazada|tiki|nhắn riêng|chuyển khoản ngoài|ib riêng)\b/gi,
    termLabel: 'Điều hướng giao dịch ngoài sàn',
    category: 'off_platform',
    strictSeverity: 'blocking',
    socialSeverity: 'warning',
    reason: 'Nghiêm cấm điều hướng khách ra khỏi TikTok Shop bằng tên nền tảng khác hoặc nhắn riêng.',
    replacement: 'nhấn vào giỏ hàng bên dưới',
  },
  {
    id: 'off-platform-phone',
    regex: /(?:\+84|0)(?:3|5|7|8|9)[0-9.\s-]{7,10}\b/g,
    termLabel: 'Số điện thoại công khai',
    category: 'off_platform',
    strictSeverity: 'blocking',
    socialSeverity: 'warning',
    reason: 'Số điện thoại trong mô tả dễ bị tính là điều hướng giao dịch ngoài sàn.',
    replacement: '[đã ẩn số điện thoại - xem thông tin cửa hàng]',
  },
];

export function scanPolicyViolations(
  text: string,
  mode: PolicyMode
): PolicyViolation[] {
  if (!text.trim()) return [];
  const violations: PolicyViolation[] = [];

  for (const rule of POLICY_PATTERNS) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      const uniqueMatches = Array.from(new Set(matches.map((m) => m.trim())));
      for (const matched of uniqueMatches) {
        violations.push({
          id: `${rule.id}:${matched.toLowerCase()}`,
          term: matched,
          category: rule.category,
          severity: mode === 'strict_ecommerce' ? rule.strictSeverity : rule.socialSeverity,
          reason: rule.reason,
          replacement: rule.replacement,
          channelScope: mode === 'strict_ecommerce' ? 'tiktok' : 'all',
        });
      }
    }
  }

  return violations;
}

export function applySingleReplacement(
  text: string,
  term: string,
  replacement: string
): string {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escaped, 'gi'), replacement);
}

export function applyAllSafeReplacements(
  text: string,
  violations: PolicyViolation[]
): string {
  let updated = text;
  for (const v of violations) {
    updated = applySingleReplacement(updated, v.term, v.replacement);
  }
  return updated;
}
