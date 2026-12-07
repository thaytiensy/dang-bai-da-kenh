import { describe, expect, it } from 'vitest';
import {
  analyzeCaptionFold,
  analyzeHumanizer,
  estimateVideoBeats,
  scoreHook,
} from '@/core/ai/content-quality';

describe('content-quality (instagram-agent-skill upgrades)', () => {
  it('scores strong hooks higher than generic AI slop hooks', () => {
    const strong = scoreHook('Đừng mua tinh chất B5 trước khi xem 3 điểm thật sau 7 ngày dùng thử');
    const weak = scoreHook('Khám phá ngay giải pháp hoàn hảo — nâng tầm trải nghiệm');
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(strong.grade).toBe('STRONG');
  });

  it('detects and cleans em-dashes and AI slop phrases', () => {
    const res = analyzeHumanizer('Trong thế giới ngày nay — đây là giải pháp hoàn hảo!!');
    expect(res.score).toBeLessThan(80);
    expect(res.issues.length).toBeGreaterThanOrEqual(2);
    expect(res.cleanedText).not.toContain('—');
    expect(res.cleanedText).not.toContain('!!');
  });

  it('splits caption at 125-char fold boundary', () => {
    const longCaption = 'A'.repeat(160);
    const fold = analyzeCaptionFold(longCaption, 125);
    expect(fold.isTruncated).toBe(true);
    expect(fold.visibleBeforeFold.length).toBe(125);
    expect(fold.hiddenAfterFold.length).toBe(35);
  });

  it('estimates Vietnamese video beats duration', () => {
    const script = 'Đừng bỏ qua mẹo này trong 3 giây đầu.\nĐây là bước thứ hai giúp tiết kiệm 30 phút mỗi ngày.\nBấm vào giỏ hàng bên dưới để xem ưu đãi hôm nay.';
    const beats = estimateVideoBeats(script, 30);
    expect(beats.wordCount).toBeGreaterThan(20);
    expect(beats.beats.length).toBe(3);
    expect(beats.beats[0]?.label).toBe('Hook 3s đầu');
  });
});
