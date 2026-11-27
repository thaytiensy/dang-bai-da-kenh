import type { ChannelId, PolicyMode } from '../types';
import {
  ANTI_AI_HUMANIZER,
  POLICY_GUARD_CONFIG,
  POLICY_MODE_LABELS,
} from './content-config';

export type PolicyCategory =
  | 'absolute_overclaims'
  | 'medical_biological_claims'
  | 'copyright_counterfeit'
  | 'off_platform_redirection'
  | 'engagement_bait_and_spam'
  | 'workspace_custom_ban';

export type PolicySeverity = 'blocking' | 'warning';

export const POLICY_SEVERITY_LABELS: Record<PolicySeverity, string> = {
  blocking: 'Chặn đăng',
  warning: 'Cảnh báo',
};

export interface PolicyWarning {
  id: string;
  category: PolicyCategory;
  severity: PolicySeverity;
  severityLabel: string;
  matchedText: string;
  normalizedTerm: string;
  index: number;
  length: number;
  message: string;
  reason: string;
  suggestedReplacement?: string;
}

export interface PolicyGuardOptions {
  mode?: PolicyMode;
  platform?: ChannelId;
  isCommerce?: boolean;
  bannedCustomTerms?: string[];
}

export interface PolicyGuardResult {
  passed: boolean;
  mode: PolicyMode;
  modeLabel: string;
  platform?: ChannelId;
  warnings: PolicyWarning[];
  blockingCount: number;
  warningCount: number;
  safe_replacements: Record<string, string>;
  sanitizedText: string;
  detectedExternalUrls: string[];
}

const CATEGORY_REASONS: Record<PolicyCategory, string> = {
  absolute_overclaims:
    'Từ khóa tuyệt đối hóa hoặc cam kết quá đà dễ bị quét vi phạm chính sách quảng cáo và sàn thương mại điện tử.',
  medical_biological_claims:
    'Từ khóa y tế hoặc công dụng sinh học quá mức bị hạn chế nghiêm ngặt (đặc biệt với mỹ phẩm và thực phẩm bảo vệ sức khỏe).',
  copyright_counterfeit:
    'Từ khóa liên quan đến hàng nhái hoặc vi phạm bản quyền (bị chặn tuyệt đối trên mọi nền tảng).',
  off_platform_redirection:
    'Nội dung có dấu hiệu điều hướng giao dịch ra ngoài nền tảng (số điện thoại, Zalo, sàn khác, liên kết ngoài, mã QR).',
  engagement_bait_and_spam:
    'Mẫu câu lôi kéo tương tác gượng ép làm giảm khả năng phân phối tự nhiên.',
  workspace_custom_ban:
    'Từ khóa nằm trong danh sách hạn chế riêng của không gian làm việc.',
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildUnicodeTermRegex(term: string): RegExp {
  const escaped = escapeRegExp(term.trim()).replace(/\s+/g, '\\s+');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
}

export function resolvePolicyMode(
  platform?: ChannelId,
  isCommerce?: boolean
): PolicyMode {
  if (isCommerce) {
    return 'strict_ecommerce';
  }
  if (platform === 'tiktok') {
    return 'strict_ecommerce';
  }
  return 'social_brand';
}

function findSafeReplacement(term: string): string | undefined {
  const lower = term.toLowerCase().trim();
  const map = POLICY_GUARD_CONFIG.safe_replacements;
  if (map[lower] !== undefined) {
    return map[lower];
  }
  for (const [key, value] of Object.entries(map)) {
    if (key.toLowerCase() === lower) {
      return value;
    }
  }
  return undefined;
}

export function applySafeReplacements(
  text: string,
  warnings: PolicyWarning[],
  options?: { onlyBlocking?: boolean }
): string {
  // Chọn các đoạn thay thế không chồng lấn, ưu tiên cụm từ dài hơn
  const candidates = warnings
    .filter((w) => {
      if (w.suggestedReplacement === undefined) return false;
      if (options?.onlyBlocking && w.severity !== 'blocking') return false;
      return true;
    })
    .sort((a, b) => {
      if (b.length !== a.length) return b.length - a.length;
      return a.index - b.index;
    });

  const selected: PolicyWarning[] = [];
  for (const cand of candidates) {
    const candStart = cand.index;
    const candEnd = cand.index + cand.length;
    const overlaps = selected.some((s) => {
      const sStart = s.index;
      const sEnd = s.index + s.length;
      return candStart < sEnd && candEnd > sStart;
    });
    if (!overlaps) {
      selected.push(cand);
    }
  }

  // Thay thế từ phải sang trái để giữ nguyên vị trí chỉ mục
  selected.sort((a, b) => b.index - a.index);

  let result = text;
  for (const w of selected) {
    const end = w.index + w.length;
    const replacement = w.suggestedReplacement!;
    result = result.slice(0, w.index) + replacement + result.slice(end);
  }

  return result
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .trim();
}

export function extractExternalUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s"'<>)\]]+/gi) ?? [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;!?]+$/, ''))));
}

export function evaluatePolicyGuard(
  text: string,
  options: PolicyGuardOptions = {}
): PolicyGuardResult {
  const mode: PolicyMode =
    options.mode ?? resolvePolicyMode(options.platform, options.isCommerce);
  const modeRules = POLICY_GUARD_CONFIG.modes[mode];
  const warnings: PolicyWarning[] = [];
  const safeReplacementsMap: Record<string, string> = {};
  const detectedExternalUrls = extractExternalUrls(text);

  const pushWarning = (
    category: PolicyCategory,
    severity: PolicySeverity,
    matchedText: string,
    normalizedTerm: string,
    index: number,
    suggestedReplacement?: string,
    customReason?: string
  ) => {
    const id = `${category}:${index}:${normalizedTerm}`;
    const reason = customReason ?? CATEGORY_REASONS[category];
    const message = suggestedReplacement
      ? `Phát hiện cụm từ "${matchedText}": ${reason} Gợi ý thay bằng: "${suggestedReplacement}".`
      : `Phát hiện cụm từ "${matchedText}": ${reason}`;

    warnings.push({
      id,
      category,
      severity,
      severityLabel: POLICY_SEVERITY_LABELS[severity],
      matchedText,
      normalizedTerm,
      index,
      length: matchedText.length,
      message,
      reason,
      suggestedReplacement,
    });
    if (suggestedReplacement !== undefined) {
      safeReplacementsMap[matchedText] = suggestedReplacement;
    }
  };

  // 1. Nhóm từ tuyệt đối hóa
  if (modeRules.block_absolute_claims) {
    for (const term of POLICY_GUARD_CONFIG.banned_categories
      .absolute_overclaims.terms) {
      const regex = buildUnicodeTermRegex(term);
      for (const match of text.matchAll(regex)) {
        const matched = match[0];
        const idx = match.index ?? 0;
        pushWarning(
          'absolute_overclaims',
          'blocking',
          matched,
          term,
          idx,
          findSafeReplacement(term)
        );
      }
    }
  }

  // 2. Nhóm từ y tế / sinh học quá mức
  if (modeRules.block_medical_claims) {
    for (const term of POLICY_GUARD_CONFIG.banned_categories
      .medical_biological_claims.terms) {
      const regex = buildUnicodeTermRegex(term);
      for (const match of text.matchAll(regex)) {
        const matched = match[0];
        const idx = match.index ?? 0;
        pushWarning(
          'medical_biological_claims',
          'blocking',
          matched,
          term,
          idx,
          findSafeReplacement(term)
        );
      }
    }
  }

  // 3. Nhóm hàng nhái / bản quyền (chặn cứng)
  if (modeRules.block_counterfeit_terms) {
    for (const term of POLICY_GUARD_CONFIG.banned_categories
      .copyright_counterfeit.terms) {
      const regex = buildUnicodeTermRegex(term);
      for (const match of text.matchAll(regex)) {
        const matched = match[0];
        const idx = match.index ?? 0;
        pushWarning(
          'copyright_counterfeit',
          'blocking',
          matched,
          term,
          idx,
          undefined
        );
      }
    }
  }

  // 4. Nhóm câu tương tác gượng ép
  if (modeRules.block_engagement_bait) {
    for (const term of POLICY_GUARD_CONFIG.banned_categories
      .engagement_bait_and_spam.terms) {
      const regex = buildUnicodeTermRegex(term);
      for (const match of text.matchAll(regex)) {
        const matched = match[0];
        const idx = match.index ?? 0;
        pushWarning(
          'engagement_bait_and_spam',
          'blocking',
          matched,
          term,
          idx,
          findSafeReplacement(term)
        );
      }
    }
  }

  // 5. Nhóm điều hướng ngoài nền tảng
  const offPlatformTerms =
    POLICY_GUARD_CONFIG.banned_categories.off_platform_redirection.terms;
  const phoneRegex = /(?<![\p{N}.])(?:0|\+84)(?:[\s.-]?\d){8,10}(?![\p{N}])/gu;
  const nonTiktokUrlRegex = /https?:\/\/(?!.*tiktok\.com)[^\s"'<>)\]]+/giu;

  if (modeRules.block_off_platform_redirect) {
    for (const term of offPlatformTerms) {
      const regex = buildUnicodeTermRegex(term);
      for (const match of text.matchAll(regex)) {
        const matched = match[0];
        const idx = match.index ?? 0;
        pushWarning(
          'off_platform_redirection',
          'blocking',
          matched,
          term,
          idx,
          'xem chi tiết trong giỏ hàng hoặc phần mô tả trên sàn'
        );
      }
    }
    for (const match of text.matchAll(phoneRegex)) {
      const matched = match[0];
      const idx = match.index ?? 0;
      pushWarning(
        'off_platform_redirection',
        'blocking',
        matched,
        'so_dien_thoai',
        idx,
        '[đã ẩn số điện thoại]'
      );
    }
    for (const match of text.matchAll(nonTiktokUrlRegex)) {
      const matched = match[0].replace(/[.,;!?]+$/, '');
      const idx = match.index ?? 0;
      pushWarning(
        'off_platform_redirection',
        'blocking',
        matched,
        'lien_ket_ngoai',
        idx,
        ''
      );
    }
  } else {
    // Chế độ thương hiệu mạng xã hội: không chặn SĐT/Zalo, nhưng cảnh báo liên kết trần trong thân bài Facebook/Instagram
    if (
      options.platform === 'facebook' ||
      options.platform === 'instagram' ||
      !options.platform
    ) {
      const urlRegex = /https?:\/\/[^\s"'<>)\]]+/giu;
      for (const match of text.matchAll(urlRegex)) {
        const matched = match[0].replace(/[.,;!?]+$/, '');
        const idx = match.index ?? 0;
        pushWarning(
          'off_platform_redirection',
          'warning',
          matched,
          'lien_ket_ngoai',
          idx,
          '',
          'Không nên đặt liên kết trần trong phần nội dung bài viết Facebook/Instagram để tránh giảm lượt tiếp cận; hãy chuyển liên kết xuống bình luận đầu tiên.'
        );
      }
    }
  }

  // 6. Từ khóa hạn chế riêng của không gian làm việc
  if (options.bannedCustomTerms?.length) {
    for (const customTerm of options.bannedCustomTerms) {
      if (!customTerm.trim()) continue;
      const regex = buildUnicodeTermRegex(customTerm);
      for (const match of text.matchAll(regex)) {
        const matched = match[0];
        const idx = match.index ?? 0;
        pushWarning(
          'workspace_custom_ban',
          'blocking',
          matched,
          customTerm.trim(),
          idx,
          ''
        );
      }
    }
  }

  warnings.sort((a, b) => a.index - b.index);
  const blockingCount = warnings.filter(
    (w) => w.severity === 'blocking'
  ).length;
  const warningCount = warnings.filter((w) => w.severity === 'warning').length;
  const sanitizedText = applySafeReplacements(text, warnings, {
    onlyBlocking: true,
  });

  return {
    passed: blockingCount === 0,
    mode,
    modeLabel: POLICY_MODE_LABELS[mode],
    platform: options.platform,
    warnings,
    blockingCount,
    warningCount,
    safe_replacements: safeReplacementsMap,
    sanitizedText,
    detectedExternalUrls,
  };
}

export function scanAiCliches(text: string): string[] {
  const found: string[] = [];
  const allPhrases = [
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.openers,
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.transitions,
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.empty_fluff,
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.cliche_closers,
  ];
  for (const phrase of allPhrases) {
    const regex = buildUnicodeTermRegex(phrase);
    if (regex.test(text)) {
      found.push(phrase);
    }
  }
  return found;
}

export function scrubAiCliches(text: string): string {
  let cleaned = text;
  const allPhrases = [
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.openers,
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.transitions,
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.empty_fluff,
    ...ANTI_AI_HUMANIZER.banned_phrases_vi.cliche_closers,
  ];
  for (const phrase of allPhrases) {
    const regex = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(phrase)}[,:;!?.\\s]*`,
      'giu'
    );
    cleaned = cleaned.replace(regex, '');
  }
  return cleaned
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
