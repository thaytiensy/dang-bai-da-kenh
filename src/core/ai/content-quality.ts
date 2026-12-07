export type HookGrade = 'STRONG' | 'OK' | 'WEAK';

export interface HookScoreResult {
  score: number;
  grade: HookGrade;
  label: 'Mạnh' | 'Khá' | 'Yếu';
  formula: string;
  reasons: string[];
}

export interface HumanizerResult {
  score: number;
  grade: 'Tự nhiên' | 'Hơi máy' | 'Đậm mùi AI';
  issues: string[];
  cleanedText: string;
}

export interface CaptionFoldResult {
  visibleBeforeFold: string;
  hiddenAfterFold: string;
  isTruncated: boolean;
  charCount: number;
  limit: number;
}

export interface VideoBeatItem {
  range: string;
  label: string;
  text: string;
  seconds: number;
}

export interface VideoBeatsResult {
  wordCount: number;
  estimatedSeconds: number;
  targetSeconds: number;
  status: 'Vừa nhịp' | 'Hơi dài' | 'Hơi ngắn';
  beats: VideoBeatItem[];
}

const AI_SLOP_REPLACEMENTS: Array<{ pattern: RegExp; label: string; replacement: string }> = [
  {
    pattern: /trong thế giới (?:ngày nay|hiện đại)/gi,
    label: 'Cụm mở bài sáo rỗng ("trong thế giới ngày nay")',
    replacement: 'thực tế hiện nay',
  },
  {
    pattern: /không thể phủ nhận rằng?/gi,
    label: 'Cụm sáo rỗng ("không thể phủ nhận")',
    replacement: 'rõ ràng là',
  },
  {
    pattern: /nâng tầm trải nghiệm/gi,
    label: 'Cụm quảng cáo máy ("nâng tầm trải nghiệm")',
    replacement: 'dùng thích hơn hẳn',
  },
  {
    pattern: /giải pháp hoàn hảo/gi,
    label: 'Cụm sáo rỗng ("giải pháp hoàn hảo")',
    replacement: 'lựa chọn rất đáng thử',
  },
  {
    pattern: /đột phá toàn diện/gi,
    label: 'Cụm phóng đại AI ("đột phá toàn diện")',
    replacement: 'cải thiện rõ rệt',
  },
  {
    pattern: /hãy cùng (?:chúng tôi )?khám phá ngay/gi,
    label: 'Cụm kêu gọi kiểu AI ("hãy cùng khám phá ngay")',
    replacement: 'xem chi tiết ngay bên dưới',
  },
  {
    pattern: /tối ưu hóa vượt trội/gi,
    label: 'Cụm sáo rỗng ("tối ưu hóa vượt trội")',
    replacement: 'tiết kiệm thời gian hơn',
  },
];

const HOOK_FORMULAS: Array<{ name: string; test: RegExp; bonus: number }> = [
  { name: 'Số liệu / Thời gian cụ thể', test: /\b\d+\s*(ngày|tuần|tháng|giây|phút|%|k|đ|lần|lý do|cách|bước)\b/i, bonus: 18 },
  { name: 'Phản biện / Đừng làm sai', test: /(đừng|sai lầm|sự thật|ít ai nói|không phải ai cũng biết|ngừng ngay)/i, bonus: 18 },
  { name: 'Trải nghiệm thật / Review', test: /(dùng thử|trải nghiệm|sau \d+|review thật|ưu.*nhược|có đáng tiền)/i, bonus: 15 },
  { name: 'Câu hỏi gợi tò mò', test: /(\?|tại sao|vì sao|liệu có|nên chọn)/i, bonus: 12 },
  { name: 'So sánh trực diện A vs B', test: /(so sánh|vs\.?|hay là|khác gì|chọn loại nào)/i, bonus: 14 },
];

export function scoreHook(rawHook: string): HookScoreResult {
  const hook = rawHook.trim();
  if (!hook) {
    return {
      score: 0,
      grade: 'WEAK',
      label: 'Yếu',
      formula: 'Chưa có câu mở đầu',
      reasons: ['Chưa nhập tiêu đề hoặc câu Hook 3 giây đầu.'],
    };
  }

  let score = 48;
  const reasons: string[] = [];
  let matchedFormula = 'Mở đầu trực diện';

  if (hook.length >= 35 && hook.length <= 110) {
    score += 18;
    reasons.push(`Độ dài chuẩn (${hook.length} ký tự, dễ đọc trong 3 giây đầu)`);
  } else if (hook.length < 35) {
    score += 5;
    reasons.push(`Hơi ngắn (${hook.length} ký tự), nên thêm bối cảnh hoặc lợi ích cụ thể`);
  } else {
    score -= 8;
    reasons.push(`Hơi dài (${hook.length} ký tự), dễ bị cắt chữ trước nút "... Xem thêm"`);
  }

  for (const f of HOOK_FORMULAS) {
    if (f.test.test(hook)) {
      score += f.bonus;
      matchedFormula = f.name;
      reasons.push(`Áp dụng công thức: ${f.name}`);
      break;
    }
  }

  if (/\d/.test(hook)) {
    score += 8;
    reasons.push('Có con số cụ thể tăng độ tin cậy');
  }

  if (/—/.test(hook)) {
    score -= 6;
    reasons.push('Có dấu gạch ngang dài (—) dễ mang cảm giác văn AI');
  }

  const human = analyzeHumanizer(hook);
  if (human.issues.length > 0) {
    score -= Math.min(18, human.issues.length * 8);
    reasons.push('Chứa cụm từ sáo rỗng kiểu AI, nên khử mùi AI');
  }

  const finalScore = Math.max(10, Math.min(100, Math.round(score)));
  const grade: HookGrade = finalScore >= 78 ? 'STRONG' : finalScore >= 58 ? 'OK' : 'WEAK';
  const label = grade === 'STRONG' ? 'Mạnh' : grade === 'OK' ? 'Khá' : 'Yếu';

  return {
    score: finalScore,
    grade,
    label,
    formula: matchedFormula,
    reasons,
  };
}

export function analyzeHumanizer(rawText: string): HumanizerResult {
  const text = rawText ?? '';
  if (!text.trim()) {
    return {
      score: 100,
      grade: 'Tự nhiên',
      issues: [],
      cleanedText: '',
    };
  }

  let score = 100;
  const issues: string[] = [];
  let cleaned = text;

  // 1. Strip invisible watermark / zero-width chars
  if (/[\u200B-\u200D\uFEFF]/.test(cleaned)) {
    score -= 15;
    issues.push('Có ký tự ẩn (watermark vô hình) cần làm sạch');
    cleaned = cleaned.replace(/[\u200B-\u200D\uFEFF]/g, '');
  }

  // 2. Replace em-dashes (—) with natural punctuation
  const emDashMatches = cleaned.match(/—/g);
  if (emDashMatches && emDashMatches.length > 0) {
    score -= Math.min(24, emDashMatches.length * 8);
    issues.push(`Có ${emDashMatches.length} dấu gạch ngang dài (—) đặc trưng văn AI`);
    cleaned = cleaned.replace(/\s*—\s*/g, ', ');
  }

  // 3. AI-slop vocabulary
  for (const rule of AI_SLOP_REPLACEMENTS) {
    if (rule.pattern.test(cleaned)) {
      score -= 14;
      issues.push(rule.label);
      cleaned = cleaned.replace(rule.pattern, rule.replacement);
    }
  }

  // 4. Excessive exclamation marks
  if (/!{2,}/.test(cleaned)) {
    score -= 10;
    issues.push('Lạm dụng nhiều dấu chấm than liên tiếp (!!)');
    cleaned = cleaned.replace(/!{2,}/g, '!');
  }

  // Normalize extra spaces
  cleaned = cleaned.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

  const finalScore = Math.max(15, Math.min(100, Math.round(score)));
  const grade =
    finalScore >= 82 ? 'Tự nhiên' : finalScore >= 60 ? 'Hơi máy' : 'Đậm mùi AI';

  return {
    score: finalScore,
    grade,
    issues,
    cleanedText: cleaned,
  };
}

export function analyzeCaptionFold(caption: string, limit = 125): CaptionFoldResult {
  const normalized = caption.replace(/\s+/g, ' ').trim();
  if (normalized.length <= limit) {
    return {
      visibleBeforeFold: normalized,
      hiddenAfterFold: '',
      isTruncated: false,
      charCount: normalized.length,
      limit,
    };
  }
  return {
    visibleBeforeFold: normalized.slice(0, limit).trimEnd(),
    hiddenAfterFold: normalized.slice(limit).trimStart(),
    isTruncated: true,
    charCount: normalized.length,
    limit,
  };
}

export function estimateVideoBeats(script: string, targetSeconds = 30): VideoBeatsResult {
  const clean = script.trim();
  const words = clean ? clean.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  // Vietnamese natural spoken pace ~2.6 words/second
  const estimatedSeconds = Math.max(1, Math.round(wordCount / 2.6));

  const lines = clean
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const beats: VideoBeatItem[] = [];
  let cursor = 0;
  lines.slice(0, 6).forEach((line, idx) => {
    const lineWords = line.split(/\s+/).filter(Boolean).length;
    const sec = Math.max(2, Math.round(lineWords / 2.6));
    const start = cursor;
    const end = cursor + sec;
    cursor = end;
    const label =
      idx === 0
        ? 'Hook 3s đầu'
        : idx === lines.length - 1 && lines.length > 1
          ? 'Chốt CTA'
          : `Nhịp ${idx + 1}`;
    beats.push({
      range: `${start}s–${end}s`,
      label,
      text: line.slice(0, 90) + (line.length > 90 ? '…' : ''),
      seconds: sec,
    });
  });

  const diff = estimatedSeconds - targetSeconds;
  const status =
    Math.abs(diff) <= 6 ? 'Vừa nhịp' : diff > 6 ? 'Hơi dài' : 'Hơi ngắn';

  return {
    wordCount,
    estimatedSeconds,
    targetSeconds,
    status,
    beats,
  };
}
