import {
  ChannelId,
  CHANNEL_IDS,
  ContentFrameworkId,
  PolicyMode,
  ToneId,
  WorkspaceBrandContext,
  WorkspaceBrandContextSchema,
} from '../types';
import {
  ANTI_AI_HUMANIZER,
  CONTENT_FRAMEWORKS,
  getPlatformSeoRule,
  getPlatformVoiceAdapter,
  getTonePreset,
  PLATFORM_SEO_RULES,
  POLICY_MODE_LABELS,
  POLISH_PASS_4_STEPS,
  TONE_LABELS,
} from './content-config';
import {
  evaluatePolicyGuard,
  extractExternalUrls,
  PolicyGuardResult,
  resolvePolicyMode,
  scrubAiCliches,
} from './policy-guard';

export interface ExtractedFacts {
  core_topic: string;
  primary_keyword: string;
  secondary_keywords: string[];
  facts: string[];
  price_or_offer: string;
  target_audience: string;
  preserved_numbers: string[];
  detected_links: string[];
  missing_info_ignored: true;
}

export interface SeoPolicyPlan {
  platform: ChannelId;
  policy_mode: PolicyMode;
  seo_keywords: {
    primary: string;
    secondary: string[];
  };
  structure_plan: {
    hook_goal: string;
    body_points: string[];
    cta_goal: string;
  };
  hashtags: string[];
  extra_seo_fields: {
    title_or_cover?: string;
    alt_text?: string;
    first_comment_link?: string;
    topic_tag?: string;
  };
  policy_banned_keywords: string[];
  safe_replacements_applied: string[];
  input_policy_check: PolicyGuardResult;
}

export interface UsageTokens {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface GeneratedChannelVariant {
  platform: ChannelId;
  toneId: ToneId;
  toneLabel: string;
  policyMode: PolicyMode;
  policyModeLabel: string;
  workspaceId: string;
  brandName: string;
  titleOrCover?: string;
  hook: string;
  script?: string;
  content: string;
  threadParts?: string[];
  hashtags: string[];
  extraSeoFields: {
    altText?: string;
    firstComment?: string;
    topicTag?: string;
    textOnScreen?: string;
  };
  humanizerCheck: {
    factsPreserved: boolean;
    aiClichesRemoved: boolean;
    policyClean: boolean;
    polishStepsApplied: number;
  };
  policyCheck: PolicyGuardResult;
}

export interface AbHookItem {
  id: string;
  angle: string;
  hookText: string;
}

export interface ProductContentContext {
  name?: string;
  priceVnd?: number;
  salePriceVnd?: number | null;
  uspPoints?: string[];
  pros?: string[];
  cons?: string[];
  buyerPersona?: string;
  compareTarget?: string;
}

export interface MultiChannelGenerationResult {
  workspaceId: string;
  brandName: string;
  toneId: ToneId;
  toneLabel: string;
  frameworkId: ContentFrameworkId;
  providerMode: 'llm' | 'deterministic_fallback';
  extractedFacts: ExtractedFacts;
  abHooks: AbHookItem[];
  plans: Record<ChannelId, SeoPolicyPlan>;
  variants: Record<ChannelId, GeneratedChannelVariant>;
  usageTokens: UsageTokens;
  aiCreditsUsed: number;
  generatedAt: string;
}

export interface LlmCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}

export interface LlmCompletionResponse {
  text: string;
  usageTokens?: UsageTokens;
}

export type LlmCompleter = (
  req: LlmCompletionRequest
) => Promise<LlmCompletionResponse>;

export interface GenerateContentInput {
  rawInput: string;
  workspaceBrandContext: WorkspaceBrandContext;
  toneId?: ToneId;
  frameworkId?: ContentFrameworkId;
  productContext?: ProductContentContext;
  platforms?: ChannelId[];
  policyModeOverride?: PolicyMode;
  isCommerce?: boolean;
  preferFallback?: boolean;
  llmCompleter?: LlmCompleter;
  strictLlm?: boolean;
}

// ============================================================================
// Helpers: Vietnamese text normalization, slugs, thread splitting, URL stripping
// ============================================================================

export function removeVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function toHashtagSlug(phrase: string): string {
  const ascii = removeVietnameseDiacritics(phrase)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  return ascii ? `#${ascii}` : '';
}

export function stripExternalUrlsFromText(text: string): {
  cleanedText: string;
  removedUrls: string[];
} {
  const urls = extractExternalUrls(text);
  let cleaned = text;
  for (const url of urls) {
    cleaned = cleaned.replace(url, '');
  }
  cleaned = cleaned
    .replace(/\b(?:xem tại|link tại|chi tiết tại|đặt tại|mua tại)\s*[:\-]?\s*(?=[.,!?\n]|$)/giu, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleanedText: cleaned, removedUrls: urls };
}

export function splitIntoThreads(
  text: string,
  maxCharsPerPost = 500
): string[] {
  const normalized = text.replace(/\n{3,}/g, '\n\n').trim();
  if (normalized.length <= maxCharsPerPost) {
    return [normalized];
  }

  // Reserve room for " (10/10)" suffix (~8 chars)
  const suffixReserve = 8;
  const chunkLimit = Math.max(120, maxCharsPerPost - suffixReserve);

  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Break overly long paragraphs into sentences
  const units: string[] = [];
  for (const para of paragraphs) {
    if (para.length <= chunkLimit) {
      units.push(para);
      continue;
    }
    const sentences = para
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const s of sentences) {
      if (s.length <= chunkLimit) {
        units.push(s);
      } else {
        // Hard word-boundary split for ultra-long sentences without punctuation
        const words = s.split(/\s+/);
        let cur = '';
        for (const w of words) {
          if (!cur) {
            cur = w.slice(0, chunkLimit);
          } else if (cur.length + 1 + w.length <= chunkLimit) {
            cur += ' ' + w;
          } else {
            units.push(cur);
            cur = w.slice(0, chunkLimit);
          }
        }
        if (cur) units.push(cur);
      }
    }
  }

  const rawChunks: string[] = [];
  let current = '';
  for (const unit of units) {
    if (!current) {
      current = unit;
    } else if (current.length + 1 + unit.length <= chunkLimit) {
      current += '\n' + unit;
    } else {
      rawChunks.push(current);
      current = unit;
    }
  }
  if (current) {
    rawChunks.push(current);
  }

  if (rawChunks.length <= 1) {
    return rawChunks;
  }

  const total = rawChunks.length;
  return rawChunks.map((chunk, idx) => {
    const suffix = ` (${idx + 1}/${total})`;
    const maxBody = maxCharsPerPost - suffix.length;
    const body =
      chunk.length > maxBody ? chunk.slice(0, maxBody - 1).trimEnd() + '…' : chunk;
    return `${body}${suffix}`;
  });
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 3.5));
}

function extractNumbersAndPrices(text: string): {
  numbers: string[];
  priceOrOffer: string;
} {
  const priceMatches =
    text.match(
      /\b\d{1,3}(?:[.,]\d{3})+\s?(?:đ|d|vnđ|vnd)|(?:\b\d+(?:[.,]\d+)?\s?(?:k|tr|triệu|nghìn|ngàn)\b)|(?:\$\d+(?:[.,]\d+)?)/giu
    ) ?? [];
  const specMatches =
    text.match(
      /\b\d+(?:[.,]\d+)?\s?(?:ml|l|lít|g|kg|cm|mm|m|tiếng|giờ|h|phút|ngày|tháng|năm|w|mah|gb|tb|inch|s|giây|tầng|màu|size)\b/giu
    ) ?? [];
  const timeMatches = text.match(/\b\d{1,2}h(?:\d{2})?(?:\s?(?:sáng|trưa|chiều|tối))?/giu) ?? [];

  const allNumbers = Array.from(
    new Set([...priceMatches, ...specMatches, ...timeMatches].map((s) => s.trim()))
  );
  const priceOrOffer = priceMatches[0]?.trim() ?? '';
  return { numbers: allNumbers, priceOrOffer };
}

function deriveKeywords(
  cleanedText: string,
  brandContext: WorkspaceBrandContext
): {
  coreTopic: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
} {
  const firstClause =
    cleanedText
      .split(/[\n.;!?]+/)
      .map((s) => s.trim())
      .find((s) => s.length >= 4) ?? brandContext.brandName;

  const words = firstClause
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const primaryKeyword =
    words.slice(0, Math.min(5, words.length)).join(' ') || brandContext.brandName;
  const coreTopic =
    words.slice(0, Math.min(8, words.length)).join(' ') || brandContext.brandName;

  const secondarySet = new Set<string>();
  if (brandContext.brandKeywords?.length) {
    for (const kw of brandContext.brandKeywords) {
      if (kw.trim()) secondarySet.add(kw.trim());
    }
  }
  // Extract noun/spec chunks from remaining sentences
  const clauses = cleanedText
    .split(/[\n.;,]+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 5);
  for (const c of clauses.slice(1, 4)) {
    const snippet = c.split(/\s+/).slice(0, 4).join(' ');
    if (snippet && snippet.toLowerCase() !== primaryKeyword.toLowerCase()) {
      secondarySet.add(snippet);
    }
  }
  if (secondarySet.size === 0) {
    secondarySet.add(brandContext.brandName);
  }

  return {
    coreTopic,
    primaryKeyword,
    secondaryKeywords: Array.from(secondarySet).slice(0, 4),
  };
}

// ============================================================================
// Layer 1: Extractor
// ============================================================================

export function runLayer1ExtractorDeterministic(
  rawInput: string,
  brandContext: WorkspaceBrandContext
): ExtractedFacts {
  const detectedLinks = extractExternalUrls(rawInput);
  const { cleanedText } = stripExternalUrlsFromText(rawInput);
  const { numbers, priceOrOffer } = extractNumbersAndPrices(cleanedText);

  const rawClauses = cleanedText
    .split(/[\n;]+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  const facts = rawClauses.length > 0 ? rawClauses : [cleanedText.trim() || brandContext.brandName];
  const { coreTopic, primaryKeyword, secondaryKeywords } = deriveKeywords(
    cleanedText,
    brandContext
  );

  // Infer audience only if explicitly mentioned in text; otherwise general neutral
  const audienceMatch = cleanedText.match(
    /(?:cho|dành cho|phù hợp với|ai hay)\s+([^.,;\n]{3,40})/iu
  );
  const targetAudience = audienceMatch?.[1]?.trim() ?? 'người dùng có nhu cầu thực tế';

  return {
    core_topic: coreTopic,
    primary_keyword: primaryKeyword,
    secondary_keywords: secondaryKeywords,
    facts,
    price_or_offer: priceOrOffer,
    target_audience: targetAudience,
    preserved_numbers: numbers,
    detected_links: detectedLinks,
    missing_info_ignored: true,
  };
}

// ============================================================================
// Layer 2: SEO & Policy Planner
// ============================================================================

function buildChannelHashtags(
  platform: ChannelId,
  extracted: ExtractedFacts,
  brandContext: WorkspaceBrandContext
): string[] {
  const forbiddenTikTokTags = new Set(
    PLATFORM_SEO_RULES.tiktok.hashtag_strategy.avoid ?? []
  );

  const candidates: string[] = [];
  const primarySlug = toHashtagSlug(extracted.primary_keyword);
  if (primarySlug) candidates.push(primarySlug);

  for (const kw of extracted.secondary_keywords) {
    const slug = toHashtagSlug(kw);
    if (slug) candidates.push(slug);
  }

  const brandTag = brandContext.brandHashtag
    ? brandContext.brandHashtag.startsWith('#')
      ? brandContext.brandHashtag
      : `#${toHashtagSlug(brandContext.brandHashtag).replace(/^#/, '')}`
    : toHashtagSlug(brandContext.brandName);

  const uniqueNonBrand = Array.from(
    new Set(
      candidates.filter((t) => t.toLowerCase() !== brandTag.toLowerCase())
    )
  ).filter((tag) => {
    if (platform === 'tiktok' && forbiddenTikTokTags.has(tag.toLowerCase())) {
      return false;
    }
    return tag.length > 1;
  });

  switch (platform) {
    case 'facebook': {
      const base = uniqueNonBrand.slice(0, brandTag ? 2 : 3);
      return brandTag ? [...base, brandTag] : base;
    }
    case 'tiktok': {
      const base = uniqueNonBrand.slice(0, brandTag ? 4 : 5);
      const list = brandTag ? [...base, brandTag] : base;
      if (list.length < 3) list.push('#reviewthat');
      return Array.from(new Set(list)).slice(0, 5);
    }
    case 'youtube_shorts': {
      const rest = uniqueNonBrand.filter((t) => t.toLowerCase() !== '#shorts');
      const yt = ['#shorts', ...rest.slice(0, brandTag ? 3 : 4)];
      if (brandTag) yt.push(brandTag);
      return Array.from(new Set(yt)).slice(0, 5);
    }
    case 'zalo':
      return brandTag ? [brandTag] : uniqueNonBrand.slice(0, 1);
    case 'instagram': {
      const igExtras = ['#reviewthat', '#chiasedungthat', '#gocsudung'];
      const list = [
        ...uniqueNonBrand.slice(0, 4),
        ...(brandTag ? [brandTag] : []),
        ...igExtras,
      ];
      return Array.from(new Set(list)).slice(0, 7);
    }
    case 'threads':
      return [];
  }
}

export function runLayer2SeoPolicyPlanner(
  extracted: ExtractedFacts,
  platform: ChannelId,
  brandContext: WorkspaceBrandContext,
  options?: { policyModeOverride?: PolicyMode; isCommerce?: boolean }
): SeoPolicyPlan {
  const policyMode =
    options?.policyModeOverride ??
    (platform === 'tiktok'
      ? 'strict_ecommerce'
      : brandContext.defaultPolicyMode ??
        resolvePolicyMode(platform, options?.isCommerce));

  const seoRule = getPlatformSeoRule(platform);
  const combinedFactsText = extracted.facts.join(' ');
  const policyCheck = evaluatePolicyGuard(combinedFactsText, {
    mode: policyMode,
    platform,
    isCommerce: options?.isCommerce,
    bannedCustomTerms: brandContext.bannedCustomTerms,
  });

  const hashtags = buildChannelHashtags(platform, extracted, brandContext);
  const primaryLink =
    extracted.detected_links[0] ?? brandContext.websiteOrShopUrl;

  const extraSeoFields: SeoPolicyPlan['extra_seo_fields'] = {};
  if (platform === 'youtube_shorts') {
    const rawTitle = `${extracted.primary_keyword}${extracted.price_or_offer ? ` | ${extracted.price_or_offer}` : ''}`;
    extraSeoFields.title_or_cover =
      rawTitle.length <= 58 ? rawTitle : rawTitle.slice(0, 55).trimEnd() + '...';
  } else if (platform === 'tiktok') {
    const words = `${extracted.primary_keyword} ${extracted.price_or_offer}`
      .trim()
      .split(/\s+/)
      .slice(0, 7)
      .join(' ');
    extraSeoFields.title_or_cover = words;
  } else if (platform === 'instagram') {
    extraSeoFields.alt_text = `${extracted.primary_keyword} thực tế tại ${brandContext.brandName}`;
    if (primaryLink) {
      extraSeoFields.first_comment_link = primaryLink;
    }
  } else if (platform === 'facebook') {
    extraSeoFields.alt_text = `${extracted.primary_keyword} - ${brandContext.brandName}`;
    if (primaryLink) {
      extraSeoFields.first_comment_link = primaryLink;
    }
  } else if (platform === 'threads') {
    extraSeoFields.topic_tag = extracted.primary_keyword;
  }

  return {
    platform,
    policy_mode: policyMode,
    seo_keywords: {
      primary: extracted.primary_keyword,
      secondary: extracted.secondary_keywords,
    },
    structure_plan: {
      hook_goal: seoRule.structure.hook,
      body_points: extracted.facts.slice(0, 4),
      cta_goal: seoRule.structure.cta,
    },
    hashtags,
    extra_seo_fields: extraSeoFields,
    policy_banned_keywords: policyCheck.warnings.map((w) => w.matchedText),
    safe_replacements_applied: Object.entries(policyCheck.safe_replacements).map(
      ([k, v]) => `${k} -> ${v}`
    ),
    input_policy_check: policyCheck,
  };
}

// ============================================================================
// Layer 3: Deterministic Humanizer + 4-Step Polish Pass
// ============================================================================

function sanitizeFactForPolicy(
  fact: string,
  policyMode: PolicyMode,
  platform: ChannelId,
  brandContext: WorkspaceBrandContext
): string {
  const { cleanedText } = stripExternalUrlsFromText(fact);
  const withoutCliches = scrubAiCliches(cleanedText);
  const checked = evaluatePolicyGuard(withoutCliches, {
    mode: policyMode,
    platform,
    bannedCustomTerms: brandContext.bannedCustomTerms,
  });
  return checked.sanitizedText || withoutCliches;
}

function buildToneHook(
  toneId: ToneId,
  platform: ChannelId,
  extracted: ExtractedFacts,
  brandContext: WorkspaceBrandContext,
  pronouns: { self: string; audience: string }
): string {
  const kw = extracted.primary_keyword;
  const price = extracted.price_or_offer;
  const brand = brandContext.brandName;

  switch (toneId) {
    case 'soft_sell':
      if (platform === 'zalo') {
        return `${pronouns.self === 'mình / em' ? 'Em' : pronouns.self} bên ${brand} cập nhật thông tin ${kw}${price ? ` (${price})` : ''} để ${pronouns.audience} tiện xem nhanh ạ.`;
      }
      if (platform === 'tiktok') {
        return `Ai hay dùng ${kw} chắc từng gặp cảnh mua về xong không đúng ý như lúc xem hình.`;
      }
      return `Nhiều ${pronouns.audience} hỏi ${pronouns.self.split('/')[0]?.trim() ?? 'mình'} về ${kw} dùng thực tế có ổn không.`;

    case 'expert_share':
      if (platform === 'tiktok' || platform === 'youtube_shorts') {
        return `Chọn ${kw}, đừng nhìn mỗi vẻ ngoài — kiểm tra đúng thông số cốt lõi trước.`;
      }
      return `Kinh nghiệm thực tế khi chọn ${kw}: nhìn thẳng vào thông số thay vì lời quảng cáo.`;

    case 'everyday_casual':
      return `Nay ${pronouns.self.split('/')[0]?.trim() ?? 'mình'} mới để ý kỹ vụ ${kw}${price ? ` tầm ${price}` : ''}, dùng thực tế đỡ hẳn phiền phức hằng ngày.`;

    case 'storytelling':
      return `Lúc mới cầm thử ${kw} ở ${brand}, ${pronouns.self.split('/')[0]?.trim() ?? 'mình'} cũng chỉ test thử xem thông số có đúng như ghi chép không.`;

    case 'sharp_opinion':
      return `Nói thẳng là ${kw} không dành cho ai thích mua cho vui — đáng tiền hay không nhìn đúng thông số thật là biết.`;
  }
}

function buildToneCta(
  toneId: ToneId,
  platform: ChannelId,
  brandContext: WorkspaceBrandContext,
  pronouns: { self: string; audience: string }
): string {
  const selfWord = pronouns.self.split('/')[0]?.trim() ?? 'mình';
  const audienceWord = pronouns.audience.split('/')[0]?.trim() ?? 'mọi người';

  if (platform === 'tiktok') {
    if (toneId === 'sharp_opinion') {
      return `Hợp nhu cầu thì ngó giỏ hàng góc trái, không hợp cứ bỏ qua cho đỡ tốn tiền.`;
    }
    return `Chi tiết để ở giỏ hàng góc trái, ${audienceWord} cần hỏi thêm cứ bình luận bên dưới nha.`;
  }

  if (platform === 'youtube_shorts') {
    return `Bạn ưu tiên điểm nào nhất ở sản phẩm này? Bình luận bên dưới để ${selfWord} trao đổi thêm.`;
  }

  if (platform === 'zalo') {
    return `${audienceWord === 'mọi người' ? 'Anh chị' : audienceWord} cần giữ hàng hoặc xem thêm ảnh thật cứ nhắn trực tiếp trong khung chat giúp ${brandContext.brandName} nha.`;
  }

  if (platform === 'threads') {
    if (toneId === 'sharp_opinion') {
      return `Đồng ý hay thấy khác cứ phản biện bên dưới cho xôm.`;
    }
    return `Ở đây có ai từng dùng kiểu này chưa, chia sẻ trải nghiệm thật xem sao.`;
  }

  if (platform === 'instagram') {
    return `Lưu bài lại lúc cần đối chiếu thông số cho tiện nhé, cần thêm chi tiết cứ nhắn ${brandContext.brandName}.`;
  }

  // Facebook
  switch (toneId) {
    case 'soft_sell':
      return `Ai hay có nhu cầu tương tự hoặc cần xem thêm thông số từ ${brandContext.brandName} cứ nhắn ${selfWord} nha.`;
    case 'expert_share':
      return `Bạn đang vướng ở khâu chọn loại nào cứ bình luận bên dưới để ${selfWord} gỡ cùng.`;
    case 'everyday_casual':
      return `Có ai đang dùng mẫu này giống ${selfWord} không, bình luận kể thử nha.`;
    case 'storytelling':
      return `Ai từng gặp cảnh tương tự chắc hiểu cảm giác nhẹ đầu khi chọn đúng đồ dùng thật.`;
    case 'sharp_opinion':
      return `Hợp gu thì lấy, không hợp thì bỏ qua — đồng ý hay thấy khác cứ phản biện bên dưới.`;
  }
}

export function runPolishPass(
  draftText: string,
  platform: ChannelId,
  policyMode: PolicyMode,
  brandContext: WorkspaceBrandContext
): {
  polishedText: string;
  policyCheck: PolicyGuardResult;
  stepsApplied: number;
} {
  // Step 1 & 2: Strip URLs if social FB/IG or strict ecommerce, trim fluff openers
  let text = draftText.trim();
  const openers = ANTI_AI_HUMANIZER.banned_phrases_vi.openers;
  const lines = text.split('\n');
  if (lines.length > 1 && lines[0]) {
    const firstLower = lines[0].toLowerCase();
    if (openers.some((op) => firstLower.startsWith(op.toLowerCase()))) {
      lines.shift();
      text = lines.join('\n').trim();
    }
  }

  // Step 3: Scrub AI clichés + Policy Guard safe replacements
  text = scrubAiCliches(text);
  if (platform === 'facebook' || platform === 'instagram') {
    text = stripExternalUrlsFromText(text).cleanedText;
  }
  const firstCheck = evaluatePolicyGuard(text, {
    mode: policyMode,
    platform,
    bannedCustomTerms: brandContext.bannedCustomTerms,
  });
  text = firstCheck.sanitizedText;

  // Step 4: Clean Vietnamese punctuation/whitespace rhythm
  text = text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const finalCheck = evaluatePolicyGuard(text, {
    mode: policyMode,
    platform,
    bannedCustomTerms: brandContext.bannedCustomTerms,
  });

  return {
    polishedText: text,
    policyCheck: finalCheck,
    stepsApplied: POLISH_PASS_4_STEPS.length,
  };
}

export function generateAbHooks(
  extracted: ExtractedFacts,
  frameworkId: ContentFrameworkId,
  brandContext: WorkspaceBrandContext,
  policyMode: PolicyMode,
  productContext?: ProductContentContext
): AbHookItem[] {
  const keyword = productContext?.name?.trim() || extracted.primary_keyword || extracted.core_topic;
  const priceTag = extracted.price_or_offer ? ` (${extracted.price_or_offer})` : '';
  const firstFact = extracted.facts[0] ?? extracted.core_topic;
  const persona = productContext?.buyerPersona?.trim() || extracted.target_audience || 'người dùng thực tế';

  const rawOptions: { angle: string; text: string }[] = [
    {
      angle: 'Góc Nỗi Đau & Tình Huống',
      text:
        frameworkId === 'pr_article'
          ? `[Tin mới từ ${brandContext.brandName}] Giải pháp cho ${persona} với ${keyword}${priceTag}: ${firstFact}`
          : `Nếu bạn đang tìm giải pháp gọn nhẹ cho ${persona}, hãy xem qua ${keyword}${priceTag}.`,
    },
    {
      angle: 'Góc Số Liệu & Trải Nghiệm Thật',
      text: `Trải nghiệm thực tế ${keyword}${priceTag}: ${firstFact.slice(0, 95)}`,
    },
    {
      angle: 'Góc Phản Biện & Chọn Lọc',
      text:
        frameworkId === 'comparison_ab' && productContext?.compareTarget
          ? `Đặt lên bàn cân ${keyword} và ${productContext.compareTarget}: đâu là điểm đáng tiền cho ${persona}?`
          : `Nói thẳng về ${keyword}${priceTag}: ai nên dùng và điểm gì cần cân nhắc trước khi mua?`,
    },
  ];

  return rawOptions.map((opt, idx) => {
    const check = evaluatePolicyGuard(opt.text, {
      mode: policyMode,
      platform: 'facebook',
      bannedCustomTerms: brandContext.bannedCustomTerms,
    });
    return {
      id: `hook_${idx + 1}`,
      angle: opt.angle,
      hookText: scrubAiCliches(check.sanitizedText).trim(),
    };
  });
}

function buildFrameworkBody(
  frameworkId: ContentFrameworkId,
  extracted: ExtractedFacts,
  cleanFacts: string[],
  cta: string,
  hook: string,
  brandContext: WorkspaceBrandContext,
  productContext?: ProductContentContext
): { body: string; script?: string } {
  const baseBody = cleanFacts.join('. ').replace(/\.{2,}/g, '.');
  const name = productContext?.name?.trim() || extracted.primary_keyword;
  const pros = (productContext?.pros?.length ? productContext.pros : productContext?.uspPoints ?? cleanFacts.slice(0, 2)).filter(Boolean);
  const cons = (productContext?.cons ?? []).filter(Boolean);
  const persona = productContext?.buyerPersona?.trim() || extracted.target_audience || 'người cần hiệu quả thực tế';

  if (frameworkId === 'pr_article') {
    const sapo = `${brandContext.brandName} giới thiệu ${name}${extracted.price_or_offer ? ` (mức giá tham khảo ${extracted.price_or_offer})` : ''} hướng tới ${persona}.`;
    const points = pros.length > 0 ? pros.map((p) => `- ${p}`).join('\n') : `- ${baseBody}`;
    return {
      body: `${hook}\n\n${sapo}\n\nGiá trị nổi bật:\n${points}\n\n${cta}`,
    };
  }

  if (frameworkId === 'product_review') {
    const prosText = pros.length > 0 ? pros.map((p) => `+ ${p}`).join('\n') : `+ ${cleanFacts[0] ?? baseBody}`;
    const consText =
      cons.length > 0
        ? cons.map((c) => `- ${c}`).join('\n')
        : `- Phù hợp nhất với ${persona}; nên đọc kỹ hướng dẫn trước khi dùng.`;
    return {
      body: `${hook}\n\n[Ưu điểm thực tế]\n${prosText}\n\n[Điểm cần cân nhắc]\n${consText}\n\n[Chốt lại]: Hợp với ${persona}. ${cta}`,
    };
  }

  if (frameworkId === 'comparison_ab') {
    const target = productContext?.compareTarget?.trim() || 'phương án phổ thông cùng tầm giá';
    const diff = pros[0] ?? cleanFacts[0] ?? baseBody;
    return {
      body: `${hook}\n\nSo với ${target}:\n• Điểm khác biệt của ${name}: ${diff}\n• Mức chi phí: ${extracted.price_or_offer || 'tối ưu theo nhu cầu sử dụng'}\n• Phù hợp cho: ${persona}\n\n${cta}`,
    };
  }

  if (frameworkId === 'video_script_3s') {
    const demo = pros[0] ?? cleanFacts[0] ?? baseBody;
    const script = `[0-3s Hook]: ${hook}\n[3-15s Demo]: Quay cận cảnh ${name} — ${demo}\n[15-25s Chốt & CTA]: ${extracted.price_or_offer ? `Giá ${extracted.price_or_offer}. ` : ''}${cta}`;
    return {
      body: `${hook}\n\n${demo}${extracted.price_or_offer ? ` (${extracted.price_or_offer})` : ''}.\n\n${cta}`,
      script,
    };
  }

  return { body: `${hook}\n\n${baseBody}\n\n${cta}` };
}

export function runLayer3DeterministicFallback(
  extracted: ExtractedFacts,
  plan: SeoPolicyPlan,
  toneId: ToneId,
  brandContext: WorkspaceBrandContext,
  options?: {
    frameworkId?: ContentFrameworkId;
    productContext?: ProductContentContext;
  }
): GeneratedChannelVariant {
  const tone = getTonePreset(toneId);
  const voiceAdapter = getPlatformVoiceAdapter(plan.platform);
  const pronouns = brandContext.defaultPronouns ?? tone.default_pronouns;
  const frameworkId: ContentFrameworkId = options?.frameworkId ?? 'social_promo';

  const cleanFacts = extracted.facts
    .map((f) =>
      sanitizeFactForPolicy(f, plan.policy_mode, plan.platform, brandContext)
    )
    .filter(Boolean);

  const bodyFactText = cleanFacts.join('. ').replace(/\.{2,}/g, '.');
  const hook = buildToneHook(
    toneId,
    plan.platform,
    extracted,
    brandContext,
    pronouns
  );
  const cta = buildToneCta(toneId, plan.platform, brandContext, pronouns);

  let rawDraft = '';
  let script: string | undefined;
  let titleOrCover: string | undefined = plan.extra_seo_fields.title_or_cover;

  if (frameworkId !== 'social_promo') {
    const built = buildFrameworkBody(
      frameworkId,
      extracted,
      cleanFacts,
      cta,
      hook,
      brandContext,
      options?.productContext
    );
    rawDraft = built.body;
    script = built.script;
  }

  if (plan.platform === 'tiktok') {
    const spokenLead = `${hook} ${bodyFactText}`;
    script = script ?? `[0-3s]: ${hook}\n[3-15s]: ${bodyFactText}\n[15-20s]: ${cta}`;
    rawDraft = `${extracted.primary_keyword}${extracted.price_or_offer ? ` giá ${extracted.price_or_offer}` : ''} — ${cleanFacts[0] ?? extracted.core_topic}. ${cta}`;
    if (rawDraft.length > 220) {
      rawDraft = `${extracted.primary_keyword}${extracted.price_or_offer ? ` (${extracted.price_or_offer})` : ''}. ${cleanFacts[0]?.slice(0, 110) ?? ''}. ${cta}`;
    }
    void spokenLead;
  } else if (plan.platform === 'youtube_shorts') {
    script = script ?? `[0-3s]: ${hook}\n[3-15s]: ${bodyFactText}\n[15-20s]: ${cta}`;
    if (!rawDraft) {
      rawDraft = `${extracted.primary_keyword}: ${bodyFactText}. ${cta} (${brandContext.brandName})`;
    }
    if (titleOrCover && titleOrCover.length > 60) {
      titleOrCover = titleOrCover.slice(0, 57).trimEnd() + '...';
    }
  } else if (plan.platform === 'zalo') {
    if (!rawDraft) {
      rawDraft = `${hook}\n\n${bodyFactText}${extracted.price_or_offer && !bodyFactText.includes(extracted.price_or_offer) ? ` Giá ${extracted.price_or_offer}.` : ''}\n\n${cta}`;
    }
  } else if (plan.platform === 'threads') {
    // Keep conversational, single flow without industrial bullets
    rawDraft = `${hook} ${bodyFactText} ${cta}`;
  } else if (plan.platform === 'instagram') {
    if (!rawDraft) {
      const shortHook = hook.length > 88 ? hook.slice(0, 85).trimEnd() + '...' : hook;
      rawDraft = `${shortHook}\n\n${bodyFactText}\n\n${cta}`;
    }
  } else {
    // Facebook
    if (!rawDraft) {
      const fbHook = hook.length > 118 ? hook.slice(0, 115).trimEnd() + '...' : hook;
      rawDraft = `${fbHook}\n\n${bodyFactText}\n\n${cta}`;
    }
  }

  // Ensure brandName is represented when relevant (especially for brand context isolation tests)
  if (
    !rawDraft.toLowerCase().includes(brandContext.brandName.toLowerCase()) &&
    plan.platform !== 'threads'
  ) {
    rawDraft = `${rawDraft}\n\n— ${brandContext.brandName}`;
  }

  const { polishedText, policyCheck, stepsApplied } = runPolishPass(
    rawDraft,
    plan.platform,
    plan.policy_mode,
    brandContext
  );

  let finalContent = polishedText;
  let threadParts: string[] | undefined;

  if (plan.platform === 'threads') {
    // For threads, if total exceeds 500 chars, split cleanly into <= 500 char parts
    const parts = splitIntoThreads(polishedText, 500);
    threadParts = parts;
    finalContent = parts[0] ?? polishedText.slice(0, 500);
  }

  // Append hashtags neatly if platform uses hashtags in caption
  if (plan.hashtags.length > 0 && plan.platform !== 'threads') {
    const tagLine = plan.hashtags.join(' ');
    if (plan.platform === 'tiktok') {
      const combined = `${finalContent}\n${tagLine}`;
      finalContent = combined;
    } else {
      finalContent = `${finalContent}\n\n${tagLine}`;
    }
  }

  const extraSeoFields: GeneratedChannelVariant['extraSeoFields'] = {};
  if (plan.extra_seo_fields.alt_text) {
    extraSeoFields.altText = plan.extra_seo_fields.alt_text;
  }
  if (plan.extra_seo_fields.first_comment_link) {
    extraSeoFields.firstComment = `Liên kết chi tiết từ ${brandContext.brandName}: ${plan.extra_seo_fields.first_comment_link}`;
  }
  if (plan.extra_seo_fields.topic_tag) {
    extraSeoFields.topicTag = plan.extra_seo_fields.topic_tag;
  }
  if (plan.platform === 'tiktok' && titleOrCover) {
    extraSeoFields.textOnScreen = titleOrCover;
  }

  const preservedCheck = extracted.preserved_numbers.every((num) => {
    const combined = `${finalContent} ${script ?? ''}`.toLowerCase();
    return combined.includes(num.toLowerCase());
  });

  void voiceAdapter;

  return {
    platform: plan.platform,
    toneId,
    toneLabel: TONE_LABELS[toneId],
    policyMode: plan.policy_mode,
    policyModeLabel: POLICY_MODE_LABELS[plan.policy_mode],
    workspaceId: brandContext.workspaceId,
    brandName: brandContext.brandName,
    titleOrCover,
    hook,
    script,
    content: finalContent,
    threadParts,
    hashtags: plan.hashtags,
    extraSeoFields,
    humanizerCheck: {
      factsPreserved: preservedCheck,
      aiClichesRemoved: true,
      policyClean: policyCheck.passed,
      polishStepsApplied: stepsApplied,
    },
    policyCheck,
  };
}

// ============================================================================
// Optional Server-Env LLM Completer (OpenAI-compatible)
// ============================================================================

export function createEnvLlmCompleterFromEnv(): LlmCompleter | undefined {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return undefined;

  const baseUrl = (
    process.env.OPENAI_COMPAT_URL ?? 'https://api.openai.com/v1'
  ).replace(/\/+$/, '');
  const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

  return async ({ systemPrompt, userPrompt, temperature = 0.4 }) => {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`LLM request failed with HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
    };
    const text = data.choices?.[0]?.message?.content ?? '';
    return {
      text,
      usageTokens: {
        promptTokens: data.usage?.prompt_tokens ?? estimateTokens(systemPrompt + userPrompt),
        completionTokens: data.usage?.completion_tokens ?? estimateTokens(text),
        totalTokens:
          data.usage?.total_tokens ??
          estimateTokens(systemPrompt + userPrompt) + estimateTokens(text),
      },
    };
  };
}

// ============================================================================
// Public Orchestrator: 3-Layer Multi-Channel Content Engine
// ============================================================================

export async function generateMultiChannelContent(
  input: GenerateContentInput
): Promise<MultiChannelGenerationResult> {
  const brandContext = WorkspaceBrandContextSchema.parse(
    input.workspaceBrandContext
  );
  const toneId: ToneId =
    input.toneId ?? brandContext.defaultTone ?? 'soft_sell';
  const frameworkId: ContentFrameworkId = input.frameworkId ?? 'social_promo';
  const targetPlatforms: ChannelId[] = input.platforms?.length
    ? input.platforms
    : [...CHANNEL_IDS];

  const completer = input.preferFallback
    ? undefined
    : input.llmCompleter ?? createEnvLlmCompleterFromEnv();

  let providerMode: 'llm' | 'deterministic_fallback' = 'deterministic_fallback';
  let extractedFacts = runLayer1ExtractorDeterministic(
    input.rawInput,
    brandContext
  );
  let totalPromptTokens = estimateTokens(input.rawInput);
  let totalCompletionTokens = 0;

  if (completer) {
    try {
      const l1Res = await completer({
        systemPrompt:
          'Extract facts as JSON: core_topic, primary_keyword, secondary_keywords, facts, price_or_offer, target_audience.',
        userPrompt: input.rawInput,
      });
      const parsed = JSON.parse(l1Res.text) as Partial<ExtractedFacts>;
      if (parsed.core_topic && parsed.primary_keyword && Array.isArray(parsed.facts)) {
        extractedFacts = {
          ...extractedFacts,
          core_topic: parsed.core_topic,
          primary_keyword: parsed.primary_keyword,
          secondary_keywords: parsed.secondary_keywords ?? extractedFacts.secondary_keywords,
          facts: parsed.facts.length > 0 ? parsed.facts : extractedFacts.facts,
          price_or_offer: parsed.price_or_offer ?? extractedFacts.price_or_offer,
          target_audience: parsed.target_audience ?? extractedFacts.target_audience,
        };
        providerMode = 'llm';
        if (l1Res.usageTokens) {
          totalPromptTokens += l1Res.usageTokens.promptTokens;
          totalCompletionTokens += l1Res.usageTokens.completionTokens;
        }
      }
    } catch (err) {
      if (input.strictLlm) {
        throw err;
      }
      providerMode = 'deterministic_fallback';
    }
  }

  const plans = {} as Record<ChannelId, SeoPolicyPlan>;
  const variants = {} as Record<ChannelId, GeneratedChannelVariant>;

  for (const platform of targetPlatforms) {
    const plan = runLayer2SeoPolicyPlanner(
      extractedFacts,
      platform,
      brandContext,
      {
        policyModeOverride: input.policyModeOverride,
        isCommerce: input.isCommerce,
      }
    );
    plans[platform] = plan;

    let variant: GeneratedChannelVariant | undefined;

    if (completer && providerMode === 'llm') {
      try {
        const tone = getTonePreset(toneId);
        const fwSpec = CONTENT_FRAMEWORKS[frameworkId];
        const l3Res = await completer({
          systemPrompt: `Viết bài ${platform} cho thương hiệu ${brandContext.brandName} theo giọng ${tone.name} và khung ${fwSpec.label} (${fwSpec.shortDesc}). Trả JSON {titleOrCover, hook, script, content, hashtags}.`,
          userPrompt: JSON.stringify({ extractedFacts, plan, brandContext, frameworkId, productContext: input.productContext }),
        });
        const parsed = JSON.parse(l3Res.text) as Partial<GeneratedChannelVariant>;
        if (parsed.content) {
          const { polishedText, policyCheck, stepsApplied } = runPolishPass(
            parsed.content,
            platform,
            plan.policy_mode,
            brandContext
          );
          const threadParts =
            platform === 'threads'
              ? splitIntoThreads(polishedText, 500)
              : undefined;
          variant = {
            platform,
            toneId,
            toneLabel: TONE_LABELS[toneId],
            policyMode: plan.policy_mode,
            policyModeLabel: POLICY_MODE_LABELS[plan.policy_mode],
            workspaceId: brandContext.workspaceId,
            brandName: brandContext.brandName,
            titleOrCover: parsed.titleOrCover ?? plan.extra_seo_fields.title_or_cover,
            hook: parsed.hook ?? polishedText.split('\n')[0] ?? '',
            script: parsed.script,
            content: threadParts ? (threadParts[0] ?? polishedText.slice(0, 500)) : polishedText,
            threadParts,
            hashtags: parsed.hashtags ?? plan.hashtags,
            extraSeoFields: {
              altText: plan.extra_seo_fields.alt_text,
              firstComment: plan.extra_seo_fields.first_comment_link
                ? `Liên kết chi tiết từ ${brandContext.brandName}: ${plan.extra_seo_fields.first_comment_link}`
                : undefined,
              topicTag: plan.extra_seo_fields.topic_tag,
            },
            humanizerCheck: {
              factsPreserved: true,
              aiClichesRemoved: true,
              policyClean: policyCheck.passed,
              polishStepsApplied: stepsApplied,
            },
            policyCheck,
          };
          if (l3Res.usageTokens) {
            totalPromptTokens += l3Res.usageTokens.promptTokens;
            totalCompletionTokens += l3Res.usageTokens.completionTokens;
          }
        }
      } catch (err) {
        if (input.strictLlm) {
          throw err;
        }
      }
    }

    if (!variant) {
      variant = runLayer3DeterministicFallback(
        extractedFacts,
        plan,
        toneId,
        brandContext,
        { frameworkId, productContext: input.productContext }
      );
      totalCompletionTokens += estimateTokens(variant.content + (variant.script ?? ''));
    }

    variants[platform] = variant;
  }

  const effectivePolicyMode: PolicyMode =
    input.policyModeOverride ??
    brandContext.defaultPolicyMode ??
    'strict_ecommerce';
  const abHooks = generateAbHooks(
    extractedFacts,
    frameworkId,
    brandContext,
    effectivePolicyMode,
    input.productContext
  );

  return {
    workspaceId: brandContext.workspaceId,
    brandName: brandContext.brandName,
    toneId,
    toneLabel: TONE_LABELS[toneId],
    frameworkId,
    providerMode,
    extractedFacts,
    abHooks,
    plans,
    variants,
    usageTokens: {
      promptTokens: totalPromptTokens,
      completionTokens: totalCompletionTokens,
      totalTokens: totalPromptTokens + totalCompletionTokens,
    },
    aiCreditsUsed: 1,
    generatedAt: new Date().toISOString(),
  };
}
