import { describe, expect, it, vi } from 'vitest';
import {
  activateProSubscription,
  buildPageAgentSystemInstructions,
  buildProQuickPayPayload,
  defaultCopilotSubscription,
  evaluateCopilotExecutionAccess,
  FREE_TRIAL_MAX_RUNS,
  GEMINI_OPENAI_ENDPOINT,
  GOOGLE_WORKSPACE_AFFILIATE,
  normalizeOpenAiEndpoint,
  PRO_SUBSCRIPTION_PLANS,
  recordFreeRunUsage,
  transformGeminiRequestBody,
  verifyGeminiApiKey,
} from '../src/lib/page-agent/gemini-config';
import {
  createSignedCopilotCode,
  verifyCopilotActivationCodeServer,
} from '../src/lib/billing/license-verify';

describe('Cấu hình Page Agent, SaaS Freemium/Pro & Google Gemini Affiliate', () => {
  it('chuẩn hóa endpoint OpenAI-compatible của Google Gemini chính xác', () => {
    expect(GEMINI_OPENAI_ENDPOINT).toBe('https://generativelanguage.googleapis.com/v1beta/openai/');
    expect(normalizeOpenAiEndpoint(GEMINI_OPENAI_ENDPOINT)).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai',
    );
  });

  it('loại bỏ reasoning_effort khi gọi model gemini-1.5-flash hoặc gemini-2.0-flash', () => {
    const body20 = transformGeminiRequestBody({
      model: 'gemini-2.0-flash',
      reasoning_effort: 'low',
      messages: [],
    });
    expect(body20).not.toHaveProperty('reasoning_effort');

    const body15 = transformGeminiRequestBody({
      model: 'gemini-1.5-flash',
      reasoning_effort: 'low',
      messages: [],
    });
    expect(body15).not.toHaveProperty('reasoning_effort');
  });

  it('chứa đầy đủ liên kết và 3 mã giảm giá 10% Google Workspace chính thức', () => {
    expect(GOOGLE_WORKSPACE_AFFILIATE.url).toBe(
      'https://sharegoogleworkspace.advocate.impact.com/mzZOnzJ',
    );
    expect(GOOGLE_WORKSPACE_AFFILIATE.plans).toEqual([
      expect.objectContaining({ englishName: 'Business Starter', code: 'JA7YJEWHXXGKRNR' }),
      expect.objectContaining({ englishName: 'Business Standard', code: 'H9EAXXKKTKHGA3C' }),
      expect.objectContaining({ englishName: 'Business Plus', code: 'H3CNTKW6D3KL74X' }),
    ]);
  });

  it('áp dụng đúng chính sách Freemium 5 lượt cơ bản & mở khóa toàn diện ở gói Pro', () => {
    expect(FREE_TRIAL_MAX_RUNS).toBe(5);
    expect(PRO_SUBSCRIPTION_PLANS).toHaveLength(2);
    expect(PRO_SUBSCRIPTION_PLANS.map((p) => p.id)).toEqual(['monthly', 'yearly']);

    let state = defaultCopilotSubscription();
    for (let i = 0; i < 5; i += 1) {
      const check = evaluateCopilotExecutionAccess(state, 'Mở Xưởng Nội Dung để soạn bài mới');
      expect(check.allowed).toBe(true);
      expect(check.remainingRuns).toBe(5 - i);
      state = recordFreeRunUsage(state);
    }

    const sixthCheck = evaluateCopilotExecutionAccess(state, 'Xem Nhật Ký hoạt động hệ thống');
    expect(sixthCheck.allowed).toBe(false);
    expect(sixthCheck.reason).toBe('quota_exhausted');

    const freshFree = defaultCopilotSubscription();
    const deepCheck = evaluateCopilotExecutionAccess(
      freshFree,
      'Tự động điền biểu mẫu chiến dịch đăng bài đa kênh',
    );
    expect(deepCheck.allowed).toBe(false);
    expect(deepCheck.reason).toBe('pro_feature_required');

    const proState = activateProSubscription({
      billingCycle: 'yearly',
      method: 'qr_instant',
      orderCode: 'PRO123456',
    });
    const proCheck = evaluateCopilotExecutionAccess(
      proState,
      'Tự động điền biểu mẫu chiến dịch đăng bài đa kênh',
    );
    expect(proCheck.allowed).toBe(true);
    expect(proCheck.maxSteps).toBeGreaterThanOrEqual(24);
  });

  it('xác thực mã kích hoạt Pro hợp lệ ở phía máy chủ và từ chối mã giả mạo', () => {
    const prevSecret = process.env.PRO_LICENSE_SECRET;
    process.env.PRO_LICENSE_SECRET = 'server-only-copilot-secret';
    const validCode = createSignedCopilotCode('TEAM1', process.env.PRO_LICENSE_SECRET);
    const validResult = verifyCopilotActivationCodeServer(validCode);
    expect(validResult.ok).toBe(true);

    const invalidResult = verifyCopilotActivationCodeServer('PRO-TEAM1-0000');
    expect(invalidResult.ok).toBe(false);
    if (prevSecret !== undefined) process.env.PRO_LICENSE_SECRET = prevSecret;
    else delete process.env.PRO_LICENSE_SECRET;
  });

  it('tạo payload QR thanh toán VietQR khi đủ biến môi trường và fallback Zalo QR an toàn', () => {
    const fallback = buildProQuickPayPayload({ planId: 'monthly', orderCode: 'PRO111222' });
    expect(fallback.mode).toBe('zalo_qr');
    expect(fallback.qrImageUrl).toBeNull();
    expect(fallback.qrText).toContain('zalo.me');

    const vietqr = buildProQuickPayPayload({
      planId: 'yearly',
      orderCode: 'PRO333444',
      vietQrEnv: {
        bankBin: '970422',
        bankName: 'MB Bank',
        accountNo: '0123456789',
        accountName: 'BIGMAN',
      },
    });
    expect(vietqr.mode).toBe('vietqr');
    expect(vietqr.qrImageUrl).toContain('img.vietqr.io');
    expect(vietqr.qrImageUrl).toContain('PRO333444');
  });

  it('tạo hướng dẫn hệ thống thuần tiếng Việt cho cả chế độ Cơ bản và Pro', () => {
    const freePrompt = buildPageAgentSystemInstructions(
      'Đăng Bài Đa Kênh 3D',
      'Quản trị nội dung đa kênh',
      'free',
    );
    expect(freePrompt).toContain('tiếng Việt');
    expect(freePrompt).toContain('Đăng Bài Đa Kênh 3D');

    const proPrompt = buildPageAgentSystemInstructions(
      'Đăng Bài Đa Kênh 3D',
      'Quản trị nội dung đa kênh',
      'pro',
    );
    expect(proPrompt).toContain('CHẾ ĐỘ PRO');
    expect(proPrompt).toContain('điền biểu mẫu');
  });

  it('kiểm tra xác thực API key hợp lệ và xử lý lỗi 401 rõ ràng bằng tiếng Việt', async () => {
    const okFetch = vi.fn().mockResolvedValue({ ok: true, status: 200 } as Response);
    const okResult = await verifyGeminiApiKey('test-key-valid', okFetch);
    expect(okResult.ok).toBe(true);
    expect(okFetch).toHaveBeenCalledWith(
      'https://generativelanguage.googleapis.com/v1beta/openai/models',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer test-key-valid' },
      }),
    );

    const errFetch = vi.fn().mockResolvedValue({ ok: false, status: 401 } as Response);
    const errResult = await verifyGeminiApiKey('bad-key', errFetch);
    expect(errResult.ok).toBe(false);
    expect(errResult.message).toContain('Khóa API chưa hợp lệ');
  });
});
