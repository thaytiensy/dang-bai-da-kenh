export const GEMINI_OPENAI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai/';

export type GeminiModelId = 'gemini-2.0-flash' | 'gemini-1.5-flash';

export interface GeminiModelOption {
  id: GeminiModelId;
  label: string;
  description: string;
}

export const GEMINI_MODEL_OPTIONS: GeminiModelOption[] = [
  {
    id: 'gemini-2.0-flash',
    label: 'Gemini 2.0 Flash',
    description: 'Khuyên dùng · Phản hồi tốc độ cao và thao tác chính xác',
  },
  {
    id: 'gemini-1.5-flash',
    label: 'Gemini 1.5 Flash',
    description: 'Ổn định · Phù hợp tác vụ nhẹ và tiết kiệm hạn mức',
  },
];

export interface AffiliatePlanCoupon {
  id: 'starter' | 'standard' | 'plus';
  name: string;
  englishName: string;
  code: string;
  highlight: string;
}

export const GOOGLE_WORKSPACE_AFFILIATE = {
  url: 'https://sharegoogleworkspace.advocate.impact.com/mzZOnzJ',
  title: 'Ưu đãi Google Workspace & Gemini AI',
  subtitle: 'Giảm ngay 10% chi phí năm đầu tiên qua liên kết đối tác chính thức',
  plans: [
    {
      id: 'starter',
      name: 'Gói Khởi nghiệp',
      englishName: 'Business Starter',
      code: 'JA7YJEWHXXGKRNR',
      highlight: 'Giảm 10% năm đầu',
    },
    {
      id: 'standard',
      name: 'Gói Tiêu chuẩn',
      englishName: 'Business Standard',
      code: 'H9EAXXKKTKHGA3C',
      highlight: 'Giảm 10% năm đầu',
    },
    {
      id: 'plus',
      name: 'Gói Nâng cao',
      englishName: 'Business Plus',
      code: 'H3CNTKW6D3KL74X',
      highlight: 'Giảm 10% năm đầu',
    },
  ] as AffiliatePlanCoupon[],
};

export const FREE_TRIAL_MAX_RUNS = 5;

export const PRO_SUPPORT_CONTACT = {
  zalo: '0353205414',
  zaloDisplay: '0353 205 414',
  zaloUrl: 'https://zalo.me/0353205414',
  email: 'thaytiensy@gmail.com',
} as const;

export type ProBillingCycle = 'monthly' | 'yearly';

export interface ProPlanOption {
  id: ProBillingCycle;
  name: string;
  badge: string;
  priceVnd: number;
  priceLabel: string;
  periodLabel: string;
  equivalentLabel?: string;
  description: string;
  highlight?: boolean;
  features: string[];
}

export const PRO_SUBSCRIPTION_PLANS: ProPlanOption[] = [
  {
    id: 'monthly',
    name: 'Gói Pro Tháng',
    badge: 'Linh hoạt hằng tháng',
    priceVnd: 199000,
    priceLabel: '199.000đ',
    periodLabel: '/ tháng',
    description: 'Mở khóa Trợ lý AI Pro không giới hạn lượt thực thi trong 30 ngày.',
    features: [
      'Không giới hạn lượt chạy lệnh Trợ lý AI',
      'Tốc độ cao với Gemini 2.0 Flash / 1.5 Flash',
      'Hỗ trợ tự động điền biểu mẫu & xử lý dữ liệu thông minh',
      'Kèm đặc quyền giảm 10% Google Workspace đối tác',
    ],
  },
  {
    id: 'yearly',
    name: 'Gói Pro Năm',
    badge: 'Ưu đãi tiết kiệm 25%',
    priceVnd: 1790000,
    priceLabel: '1.790.000đ',
    periodLabel: '/ năm',
    equivalentLabel: 'Chỉ ~149.000đ / tháng · Tiết kiệm 598.000đ',
    description: 'Trọn gói 12 tháng vận hành mượt mà, tối ưu chi phí cho công việc lâu dài.',
    highlight: true,
    features: [
      'Toàn bộ sức mạnh Gói Pro Tháng suốt 365 ngày',
      'Không giới hạn tác vụ đa bước & điền biểu mẫu phức tạp',
      'Ưu tiên cập nhật kịch bản tự động hóa chuyên sâu mới',
      'Hỗ trợ kỹ thuật ưu tiên 1-1 qua Zalo & Email',
    ],
  },
];

export type CopilotPlanTier = 'free' | 'pro';

export interface CopilotSubscriptionState {
  tier: CopilotPlanTier;
  billingCycle: ProBillingCycle | null;
  freeRunsUsed: number;
  proActivatedAt?: string;
  proExpiresAt?: string;
  activationMethod?: 'qr_instant' | 'activation_code';
  orderCode?: string;
}

export interface GeminiAuthConfig {
  apiKey: string;
  model: GeminiModelId;
  endpoint: string;
  verifiedAt?: string;
}

const STORAGE_KEY = 'bigman_page_agent_gemini_auth_v1';

export function defaultCopilotSubscription(): CopilotSubscriptionState {
  return {
    tier: 'free',
    billingCycle: null,
    freeRunsUsed: 0,
  };
}

export function normalizeCopilotSubscription(
  raw: Partial<CopilotSubscriptionState> | null | undefined
): CopilotSubscriptionState {
  if (!raw) return defaultCopilotSubscription();
  const tier: CopilotPlanTier = raw.tier === 'pro' ? 'pro' : 'free';
  const billingCycle: ProBillingCycle | null =
    raw.billingCycle === 'monthly' || raw.billingCycle === 'yearly' ? raw.billingCycle : null;
  const freeRunsUsed =
    typeof raw.freeRunsUsed === 'number' && Number.isFinite(raw.freeRunsUsed)
      ? Math.max(0, Math.min(FREE_TRIAL_MAX_RUNS, Math.floor(raw.freeRunsUsed)))
      : 0;
  return {
    tier,
    billingCycle,
    freeRunsUsed,
    proActivatedAt: typeof raw.proActivatedAt === 'string' ? raw.proActivatedAt : undefined,
    proExpiresAt: typeof raw.proExpiresAt === 'string' ? raw.proExpiresAt : undefined,
    activationMethod:
      raw.activationMethod === 'qr_instant' || raw.activationMethod === 'activation_code'
        ? raw.activationMethod
        : undefined,
    orderCode: typeof raw.orderCode === 'string' ? raw.orderCode : undefined,
  };
}

export function getRemainingFreeRuns(state: CopilotSubscriptionState): number {
  if (state.tier === 'pro') return Number.POSITIVE_INFINITY;
  return Math.max(0, FREE_TRIAL_MAX_RUNS - state.freeRunsUsed);
}

export function recordFreeRunUsage(state: CopilotSubscriptionState): CopilotSubscriptionState {
  if (state.tier === 'pro') return state;
  return {
    ...state,
    freeRunsUsed: Math.min(FREE_TRIAL_MAX_RUNS, state.freeRunsUsed + 1),
  };
}

export function activateProSubscription(params: {
  billingCycle: ProBillingCycle;
  method: 'qr_instant' | 'activation_code';
  orderCode?: string;
  currentRunsUsed?: number;
}): CopilotSubscriptionState {
  const now = new Date();
  const days = params.billingCycle === 'yearly' ? 365 : 30;
  const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return {
    tier: 'pro',
    billingCycle: params.billingCycle,
    freeRunsUsed: params.currentRunsUsed ?? 0,
    proActivatedAt: now.toISOString(),
    proExpiresAt: expiresAt.toISOString(),
    activationMethod: params.method,
    orderCode: params.orderCode,
  };
}

export function resetCopilotToFree(): CopilotSubscriptionState {
  return defaultCopilotSubscription();
}

const ADVANCED_TASK_PATTERNS = [
  /hàng\s*loạt|hang\s*loat/i,
  /điền\s*biểu\s*mẫu|dien\s*bieu\s*mau|tự\s*động\s*điền|tu\s*dong\s*dien/i,
  /xử\s*lý\s*dữ\s*liệu|xu\s*ly\s*du\s*lieu|phân\s*tích\s*dữ\s*liệu|phan\s*tich\s*du\s*lieu/i,
  /xuất\s*báo\s*cáo|xuat\s*bao\s*cao/i,
  /toàn\s*bộ\s*quy\s*trình|toan\s*bo\s*quy\s*trinh|đa\s*bước|da\s*buoc/i,
  /chuyên\s*sâu|chuyen\s*sau/i,
];

export function isAdvancedCopilotTask(commandText: string): boolean {
  const trimmed = (commandText || '').trim();
  if (!trimmed) return false;
  return ADVANCED_TASK_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export interface ExecutionAccessCheck {
  allowed: boolean;
  tier: CopilotPlanTier;
  reason?: 'quota_exhausted' | 'pro_feature_required';
  remainingRuns: number;
  maxSteps: number;
  message?: string;
}

export function evaluateCopilotExecutionAccess(
  state: CopilotSubscriptionState,
  commandText: string,
): ExecutionAccessCheck {
  if (state.tier === 'pro') {
    return {
      allowed: true,
      tier: 'pro',
      remainingRuns: Number.POSITIVE_INFINITY,
      maxSteps: 24,
    };
  }

  const remainingRuns = getRemainingFreeRuns(state);

  if (isAdvancedCopilotTask(commandText)) {
    return {
      allowed: false,
      tier: 'free',
      reason: 'pro_feature_required',
      remainingRuns,
      maxSteps: 10,
      message:
        'Tác vụ điền biểu mẫu & xử lý dữ liệu chuyên sâu thuộc gói Trợ lý AI Pro. Bạn có thể nâng cấp Pro để mở khóa không giới hạn!',
    };
  }

  if (remainingRuns <= 0) {
    return {
      allowed: false,
      tier: 'free',
      reason: 'quota_exhausted',
      remainingRuns: 0,
      maxSteps: 10,
      message:
        'Bạn đã sử dụng hết 5/5 lượt trải nghiệm Trợ lý AI Cơ bản. Nâng cấp gói Pro để thao tác không giới hạn lượt và tốc độ cao!',
    };
  }

  return {
    allowed: true,
    tier: 'free',
    remainingRuns,
    maxSteps: 10,
  };
}

export function generateProOrderCode(prefix = 'PRO'): string {
  let randomDigits = 100000;
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    randomDigits = 100000 + (arr[0]! % 900000);
  }
  return `${prefix}${randomDigits}`;
}

export interface VietQrEnvConfig {
  bankBin?: string;
  bankName?: string;
  accountNo?: string;
  accountName?: string;
  template?: string;
}

export interface ProQuickPayPayload {
  mode: 'vietqr' | 'zalo_qr';
  qrImageUrl: string | null;
  qrText: string;
  amountVnd: number;
  orderCode: string;
  bankInfo: {
    bankName: string;
    accountNo: string;
    accountName: string;
    transferContent: string;
  } | null;
}

export function buildProQuickPayPayload(params: {
  planId: ProBillingCycle;
  orderCode: string;
  vietQrEnv?: VietQrEnvConfig;
}): ProQuickPayPayload {
  const plan =
    PRO_SUBSCRIPTION_PLANS.find((item) => item.id === params.planId) ?? PRO_SUBSCRIPTION_PLANS[1];
  const bankBin = (params.vietQrEnv?.bankBin || '').trim();
  const bankName = (params.vietQrEnv?.bankName || '').trim();
  const accountNo = (params.vietQrEnv?.accountNo || '').trim();
  const accountName = (params.vietQrEnv?.accountName || '').trim();
  const template = (params.vietQrEnv?.template || 'compact2').trim();

  if (bankBin && bankName && accountNo && accountName) {
    const qrImageUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(accountNo)}-${encodeURIComponent(template)}.png?amount=${plan.priceVnd}&addInfo=${encodeURIComponent(params.orderCode)}&accountName=${encodeURIComponent(accountName)}`;
    return {
      mode: 'vietqr',
      qrImageUrl,
      qrText: qrImageUrl,
      amountVnd: plan.priceVnd,
      orderCode: params.orderCode,
      bankInfo: {
        bankName,
        accountNo,
        accountName,
        transferContent: params.orderCode,
      },
    };
  }

  return {
    mode: 'zalo_qr',
    qrImageUrl: null,
    qrText: PRO_SUPPORT_CONTACT.zaloUrl,
    amountVnd: plan.priceVnd,
    orderCode: params.orderCode,
    bankInfo: null,
  };
}

export function normalizeOpenAiEndpoint(endpoint: string): string {
  const trimmed = endpoint.trim();
  if (!trimmed) {
    return 'https://generativelanguage.googleapis.com/v1beta/openai';
  }
  return trimmed.replace(/\/+$/, '');
}

export function transformGeminiRequestBody(
  requestBody: Record<string, unknown>,
): Record<string, unknown> {
  const nextBody: Record<string, unknown> = { ...requestBody };
  const model = typeof nextBody.model === 'string' ? nextBody.model.toLowerCase() : '';
  if (model.startsWith('gemini-1.5') || model.startsWith('gemini-2.0')) {
    delete nextBody.reasoning_effort;
  }
  return nextBody;
}

export function loadGeminiAuthConfig(): GeminiAuthConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GeminiAuthConfig>;
    if (!parsed || typeof parsed.apiKey !== 'string' || !parsed.apiKey.trim()) {
      return null;
    }
    const model: GeminiModelId =
      parsed.model === 'gemini-1.5-flash' ? 'gemini-1.5-flash' : 'gemini-2.0-flash';
    return {
      apiKey: parsed.apiKey.trim(),
      model,
      endpoint: GEMINI_OPENAI_ENDPOINT,
      verifiedAt: typeof parsed.verifiedAt === 'string' ? parsed.verifiedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveGeminiAuthConfig(config: {
  apiKey: string;
  model: GeminiModelId;
  verifiedAt?: string;
}): GeminiAuthConfig {
  const normalized: GeminiAuthConfig = {
    apiKey: config.apiKey.trim(),
    model: config.model === 'gemini-1.5-flash' ? 'gemini-1.5-flash' : 'gemini-2.0-flash',
    endpoint: GEMINI_OPENAI_ENDPOINT,
    verifiedAt: config.verifiedAt,
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

export function clearGeminiAuthConfig(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Bỏ qua lỗi bộ nhớ trình duyệt bị khóa
  }
}

function buildGeminiVerifyFailure(message: string): { ok: boolean; message: string } {
  return { ok: false, message };
}

export async function verifyGeminiApiKey(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; message: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return { ok: false, message: 'Vui lòng nhập khóa API Google Gemini trước khi kiểm tra.' };
  }

  try {
    const base = normalizeOpenAiEndpoint(GEMINI_OPENAI_ENDPOINT);
    const response = await fetchImpl(`${base}/models`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanKey}`,
      },
    });

    if (response.ok) {
      return {
        ok: true,
        message: 'Xác thực Google Gemini thành công! Trợ lý AI đã sẵn sàng thao tác trang.',
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        message: 'Khóa API chưa hợp lệ hoặc chưa được cấp quyền Gemini. Vui lòng kiểm tra lại.',
      };
    }

    if (response.status === 429) {
      return {
        ok: false,
        message: 'Khóa API đang chạm giới hạn lượt gọi. Vui lòng thử lại sau ít phút.',
      };
    }

    return {
      ok: false,
      message: `Không thể xác thực kết nối (mã HTTP ${response.status}).`,
    };
  } catch {
    return buildGeminiVerifyFailure(
      'Lỗi kết nối mạng tới máy chủ Google Gemini. Vui lòng kiểm tra Internet.',
    );
  }
}

export function buildPageAgentSystemInstructions(
  appName: string,
  appContext: string,
  tier: CopilotPlanTier = 'free',
): string {
  const baseRules = [
    `Bạn là Trợ lý AI thao tác trang web (Page Agent) tích hợp bên trong ứng dụng "${appName}".`,
    `Bối cảnh ứng dụng: ${appContext}`,
    'Quy tắc bắt buộc:',
    '1. Luôn suy luận, phản hồi, hỏi lại người dùng (nếu cần) và tóm tắt kết quả 100% bằng tiếng Việt tự nhiên, ngắn gọn, dễ hiểu.',
    '2. Chỉ thao tác trên các phần tử giao diện thực sự hiện diện trên trang web hiện tại theo đúng yêu cầu của người dùng.',
    '3. Không tự ý thực hiện hành động xóa dữ liệu vĩnh viễn nếu người dùng chưa yêu cầu rõ ràng; khi không chắc chắn hãy dùng công cụ hỏi người dùng bằng tiếng Việt.',
    '4. Sau khi hoàn thành thao tác, báo cáo ngắn gọn những bước đã làm.',
  ];

  if (tier === 'pro') {
    baseRules.push(
      '5. CHẾ ĐỘ PRO ĐÃ MỞ KHÓA: Hỗ trợ tối đa tác vụ điền biểu mẫu thông minh, xử lý & tổng hợp dữ liệu nhiều bước với tốc độ cao và độ chính xác tối ưu.',
    );
  }

  return baseRules.join('\n');
}
