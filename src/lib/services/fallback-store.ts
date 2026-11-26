import crypto from 'node:crypto';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { CHANNEL_SPECS, SUBSCRIPTION_PLANS, TONE_LABELS } from '@/lib/constants/plans';
import type {
  AuthMode,
  ChannelId,
  ChannelVariant,
  ConnectedAccount,
  MasterPost,
  MediaCropMode,
  PlanTier,
  PolicyMode,
  PublishJob,
  PublishLog,
  SubscriptionPlan,
  ToneId,
  UsageQuota,
  User,
  ValidationWarning,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from '@/types/omni';

interface UserRecord extends User {
  passwordHash: string;
}

interface QuotaCounter {
  periodKey: string;
  postsScheduledThisMonth: number;
  aiGenerationsThisMonth: number;
  updatedAt: string;
}

interface FallbackStoreState {
  users: Map<string, UserRecord>;
  usersByEmail: Map<string, string>;
  workspaces: Map<string, Workspace>;
  members: Map<string, WorkspaceMember>;
  accounts: Map<string, ConnectedAccount>;
  posts: Map<string, MasterPost>;
  jobs: Map<string, PublishJob>;
  jobsByIdempotency: Map<string, string>;
  logs: Map<string, PublishLog>;
  quotas: Map<string, QuotaCounter>;
}

const globalForStore = globalThis as unknown as {
  __dangBaiFallbackStore?: FallbackStoreState;
};

function createEmptyStore(): FallbackStoreState {
  return {
    users: new Map(),
    usersByEmail: new Map(),
    workspaces: new Map(),
    members: new Map(),
    accounts: new Map(),
    posts: new Map(),
    jobs: new Map(),
    jobsByIdempotency: new Map(),
    logs: new Map(),
    quotas: new Map(),
  };
}

function getStore(): FallbackStoreState {
  if (!globalForStore.__dangBaiFallbackStore) {
    globalForStore.__dangBaiFallbackStore = createEmptyStore();
  }
  return globalForStore.__dangBaiFallbackStore;
}

export function resetFallbackStoreForTests(): void {
  globalForStore.__dangBaiFallbackStore = createEmptyStore();
}

function getCurrentPeriodKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function slugifyVietnamese(input: string): string {
  const normalized = input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'khong-gian-lam-viec';
}

function sanitizeUser(record: UserRecord): User {
  const { passwordHash: _ignored, ...user } = record;
  return user;
}

export class StoreError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'StoreError';
  }
}

const STRICT_BANNED_TERMS = [
  '100%',
  'tuyệt đối',
  'tốt nhất',
  'số 1',
  'rẻ nhất',
  'trị dứt điểm',
  'chữa bệnh',
  'điều trị',
  'thuốc',
  'giảm cân cấp tốc',
  'nhắn riêng',
  'chuyển khoản ngoài',
  'zalo cá nhân',
];

export function evaluatePolicyWarnings(
  text: string,
  channel: ChannelId,
  policyMode: PolicyMode
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];
  const lower = text.toLowerCase();

  if (policyMode === 'strict_ecommerce') {
    for (const term of STRICT_BANNED_TERMS) {
      if (lower.includes(term)) {
        warnings.push({
          id: crypto.randomUUID(),
          code: 'POLICY_PROHIBITED_TERM',
          severity: 'blocker',
          channel,
          field: 'caption',
          matchedTerm: term,
          message: `Từ khóa "${term}" có nguy cơ vi phạm chính sách sàn và quảng cáo ở chế độ kiểm duyệt thương mại.`,
          suggestion: 'Thay bằng cách diễn đạt an toàn như "hỗ trợ cải thiện", "phù hợp cho...", "chính hãng".',
        });
      }
    }
  }

  const spec = CHANNEL_SPECS[channel];
  if (text.length > spec.maxChars && !spec.supportsThreadSplit) {
    warnings.push({
      id: crypto.randomUUID(),
      code: 'CHAR_LIMIT_EXCEEDED',
      severity: 'warning',
      channel,
      field: 'caption',
      message: `Nội dung ${text.length} ký tự vượt ngưỡng khuyến nghị của ${spec.label} (${spec.maxChars} ký tự).`,
      suggestion: `Rút gọn nội dung xuống dưới ${spec.maxChars} ký tự.`,
    });
  }

  return warnings;
}

export function splitThreadsParts(text: string, maxLen = 500): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [''];
  if (trimmed.length <= maxLen) return [trimmed];

  const words = trimmed.split(/\s+/);
  const parts: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxLen - 8) {
      current = candidate;
    } else {
      if (current) parts.push(current);
      current = word.slice(0, maxLen - 8);
    }
  }
  if (current) parts.push(current);

  if (parts.length <= 1) return parts;
  return parts.map((part, idx) => `(${idx + 1}/${parts.length}) ${part}`);
}

function buildFallbackVariant(params: {
  postId: string;
  workspace: Workspace;
  channel: ChannelId;
  title: string;
  sourceContent: string;
  tone: ToneId;
  policyMode: PolicyMode;
  accountId?: string | null;
}): ChannelVariant {
  const { postId, workspace, channel, title, sourceContent, tone, policyMode, accountId } = params;
  const toneLabel = TONE_LABELS[tone];
  const baseCaption = `[${workspace.brandName} · ${toneLabel}]\n${title}\n\n${sourceContent.trim()}`;

  let caption = baseCaption;
  let threadParts: string[] | undefined;

  if (channel === 'threads') {
    threadParts = splitThreadsParts(baseCaption, 500);
    caption = threadParts[0] ?? baseCaption.slice(0, 500);
  } else if (channel === 'tiktok' && caption.length > 2200) {
    caption = `${caption.slice(0, 2197)}...`;
  }

  const hashtags = ['#DangBaiDaKenh', `#${slugifyVietnamese(workspace.brandName).replace(/-/g, '')}`];
  const warnings = evaluatePolicyWarnings(caption, channel, policyMode);

  return {
    id: crypto.randomUUID(),
    postId,
    workspaceId: workspace.id,
    channel,
    accountId: accountId ?? null,
    enabled: true,
    title: channel === 'youtube' || channel === 'facebook' ? title : undefined,
    caption,
    hashtags,
    firstComment: CHANNEL_SPECS[channel].supportsFirstComment
      ? `Xem thêm thông tin từ ${workspace.brandName} ngay dưới bình luận nhé!`
      : undefined,
    threadParts,
    mediaCropMode: 'smart_focus',
    safeZoneVerified: true,
    warnings,
    charCount: caption.length,
    updatedAt: new Date().toISOString(),
  };
}

function getOrCreateQuotaCounter(workspaceId: string): QuotaCounter {
  const store = getStore();
  const periodKey = getCurrentPeriodKey();
  const key = `${workspaceId}:${periodKey}`;
  const existing = store.quotas.get(key);
  if (existing) return existing;
  const fresh: QuotaCounter = {
    periodKey,
    postsScheduledThisMonth: 0,
    aiGenerationsThisMonth: 0,
    updatedAt: new Date().toISOString(),
  };
  store.quotas.set(key, fresh);
  return fresh;
}

export const fallbackStore = {
  registerUser(input: {
    email: string;
    password: string;
    fullName: string;
    workspaceName?: string;
    brandName?: string;
    isDemo?: boolean;
    planTier?: PlanTier;
  }): { user: User; workspace: Workspace; membership: WorkspaceMember } {
    const store = getStore();
    const emailNorm = input.email.trim().toLowerCase();
    if (store.usersByEmail.has(emailNorm)) {
      throw new StoreError(409, 'EMAIL_ALREADY_EXISTS', 'Địa chỉ email này đã được đăng ký.');
    }

    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const userRecord: UserRecord = {
      id: userId,
      email: emailNorm,
      fullName: input.fullName.trim(),
      avatarUrl: null,
      isDemo: Boolean(input.isDemo),
      passwordHash: hashPassword(input.password),
      createdAt: now,
      updatedAt: now,
    };

    const wsName = input.workspaceName?.trim() || `Không gian của ${input.fullName.trim()}`;
    const workspaceId = crypto.randomUUID();
    const workspace: Workspace = {
      id: workspaceId,
      name: wsName,
      slug: `${slugifyVietnamese(wsName)}-${workspaceId.slice(0, 6)}`,
      ownerId: userId,
      planTier: input.planTier ?? 'FREE',
      brandName: input.brandName?.trim() || wsName,
      watermarkUrl: null,
      defaultPolicyMode: 'strict_ecommerce',
      defaultTone: 'soft_sell',
      timezone: 'Asia/Ho_Chi_Minh',
      createdAt: now,
      updatedAt: now,
    };

    const membership: WorkspaceMember = {
      id: crypto.randomUUID(),
      workspaceId,
      userId,
      role: 'OWNER',
      email: emailNorm,
      fullName: userRecord.fullName,
      invitedBy: null,
      joinedAt: now,
    };

    store.users.set(userId, userRecord);
    store.usersByEmail.set(emailNorm, userId);
    store.workspaces.set(workspaceId, workspace);
    store.members.set(membership.id, membership);
    getOrCreateQuotaCounter(workspaceId);

    return {
      user: sanitizeUser(userRecord),
      workspace,
      membership,
    };
  },

  loginUser(input: { email: string; password: string }): {
    user: User;
    workspaces: Workspace[];
    activeWorkspace: Workspace;
  } {
    const store = getStore();
    const emailNorm = input.email.trim().toLowerCase();
    const userId = store.usersByEmail.get(emailNorm);
    if (!userId) {
      throw new StoreError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
    }
    const userRecord = store.users.get(userId);
    if (!userRecord || !verifyPassword(input.password, userRecord.passwordHash)) {
      throw new StoreError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
    }

    const workspaces = this.listWorkspacesForUser(userId);
    if (workspaces.length === 0) {
      throw new StoreError(403, 'NO_WORKSPACE', 'Tài khoản chưa thuộc không gian làm việc nào.');
    }

    return {
      user: sanitizeUser(userRecord),
      workspaces,
      activeWorkspace: workspaces[0],
    };
  },

  createOrGetDemoSession(): {
    user: User;
    workspace: Workspace;
    membership: WorkspaceMember;
  } {
    const store = getStore();
    const demoEmail = 'dung-thu@dangbaidakenh.vn';
    const existingId = store.usersByEmail.get(demoEmail);

    if (existingId) {
      const userRecord = store.users.get(existingId)!;
      const workspaces = this.listWorkspacesForUser(existingId);
      const workspace = workspaces[0];
      const membership = this.getMembership(existingId, workspace.id)!;
      return { user: sanitizeUser(userRecord), workspace, membership };
    }

    const created = this.registerUser({
      email: demoEmail,
      password: crypto.randomBytes(12).toString('hex'),
      fullName: 'Tài khoản Dùng thử',
      workspaceName: 'Thương hiệu Mẫu',
      brandName: 'Cửa hàng Mẫu',
      isDemo: true,
      planTier: 'PRO',
    });

    this.connectAccount(created.workspace.id, {
      channel: 'facebook',
      authMode: 'sandbox',
      accountName: 'Trang Facebook Mẫu (Chạy thử)',
      accountHandle: '@trangmau',
    });
    this.connectAccount(created.workspace.id, {
      channel: 'tiktok',
      authMode: 'sandbox',
      accountName: 'Kênh TikTok Mẫu (Chạy thử)',
      accountHandle: '@tiktokmau',
    });

    this.createPost(created.workspace.id, created.user.id, {
      title: 'Ra mắt bộ sưu tập Thu Đông — Trải nghiệm đăng bài đa kênh',
      sourceContent:
        'Khám phá quy trình lên nội dung một lần và điều chỉnh giọng văn tự nhiên cho Facebook, TikTok, YouTube, Zalo, Instagram và Threads ngay trong một xưởng nội dung.',
      tone: 'soft_sell',
      policyMode: 'strict_ecommerce',
      mediaAssetIds: [],
      mediaUrls: [],
      channels: ['facebook', 'tiktok'],
      timezone: 'Asia/Ho_Chi_Minh',
    });

    return created;
  },

  getUserById(userId: string): User | null {
    const record = getStore().users.get(userId);
    return record ? sanitizeUser(record) : null;
  },

  getWorkspaceById(workspaceId: string): Workspace | null {
    return getStore().workspaces.get(workspaceId) ?? null;
  },

  getMembership(userId: string, workspaceId: string): WorkspaceMember | null {
    const store = getStore();
    for (const m of store.members.values()) {
      if (m.userId === userId && m.workspaceId === workspaceId) {
        return m;
      }
    }
    return null;
  },

  listWorkspacesForUser(userId: string): Workspace[] {
    const store = getStore();
    const wsIds = new Set<string>();
    for (const m of store.members.values()) {
      if (m.userId === userId) {
        wsIds.add(m.workspaceId);
      }
    }
    const result: Workspace[] = [];
    for (const wsId of wsIds) {
      const ws = store.workspaces.get(wsId);
      if (ws) result.push(ws);
    }
    return result.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  createWorkspace(
    userId: string,
    input: {
      name: string;
      brandName?: string;
      watermarkUrl?: string | null;
      defaultPolicyMode?: PolicyMode;
      defaultTone?: ToneId;
      timezone?: string;
    }
  ): { workspace: Workspace; membership: WorkspaceMember } {
    const store = getStore();
    const user = store.users.get(userId);
    if (!user) {
      throw new StoreError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản người dùng.');
    }

    const ownedWorkspaces = Array.from(store.workspaces.values()).filter(
      (ws) => ws.ownerId === userId
    );
    const highestTier: PlanTier = ownedWorkspaces.reduce<PlanTier>((best, ws) => {
      const order: PlanTier[] = ['FREE', 'STARTER', 'PRO', 'BUSINESS'];
      return order.indexOf(ws.planTier) > order.indexOf(best) ? ws.planTier : best;
    }, 'FREE');

    const plan = SUBSCRIPTION_PLANS[highestTier];
    if (plan.maxWorkspaces !== null && ownedWorkspaces.length >= plan.maxWorkspaces) {
      throw new StoreError(
        403,
        'PLAN_LIMIT_EXCEEDED',
        `Gói ${plan.name} cho phép tối đa ${plan.maxWorkspaces} không gian làm việc. Vui lòng nâng cấp gói để tạo thêm.`
      );
    }

    const now = new Date().toISOString();
    const workspaceId = crypto.randomUUID();
    const workspace: Workspace = {
      id: workspaceId,
      name: input.name.trim(),
      slug: `${slugifyVietnamese(input.name)}-${workspaceId.slice(0, 6)}`,
      ownerId: userId,
      planTier: highestTier,
      brandName: input.brandName?.trim() || input.name.trim(),
      watermarkUrl: input.watermarkUrl ?? null,
      defaultPolicyMode: input.defaultPolicyMode ?? 'strict_ecommerce',
      defaultTone: input.defaultTone ?? 'soft_sell',
      timezone: input.timezone ?? 'Asia/Ho_Chi_Minh',
      createdAt: now,
      updatedAt: now,
    };

    const membership: WorkspaceMember = {
      id: crypto.randomUUID(),
      workspaceId,
      userId,
      role: 'OWNER',
      email: user.email,
      fullName: user.fullName,
      invitedBy: null,
      joinedAt: now,
    };

    store.workspaces.set(workspaceId, workspace);
    store.members.set(membership.id, membership);
    getOrCreateQuotaCounter(workspaceId);

    return { workspace, membership };
  },

  updateWorkspace(
    workspaceId: string,
    patch: {
      name?: string;
      brandName?: string;
      watermarkUrl?: string | null;
      defaultPolicyMode?: PolicyMode;
      defaultTone?: ToneId;
      timezone?: string;
    }
  ): Workspace {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }
    const updated: Workspace = {
      ...ws,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.brandName !== undefined ? { brandName: patch.brandName.trim() } : {}),
      ...(patch.watermarkUrl !== undefined ? { watermarkUrl: patch.watermarkUrl } : {}),
      ...(patch.defaultPolicyMode !== undefined ? { defaultPolicyMode: patch.defaultPolicyMode } : {}),
      ...(patch.defaultTone !== undefined ? { defaultTone: patch.defaultTone } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      updatedAt: new Date().toISOString(),
    };
    store.workspaces.set(workspaceId, updated);
    return updated;
  },

  deleteWorkspace(workspaceId: string, actingUserId: string): void {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }
    const userWorkspaces = this.listWorkspacesForUser(actingUserId);
    if (userWorkspaces.length <= 1) {
      throw new StoreError(
        400,
        'CANNOT_DELETE_LAST_WORKSPACE',
        'Không thể xóa không gian làm việc duy nhất còn lại của tài khoản.'
      );
    }

    store.workspaces.delete(workspaceId);
    for (const [id, m] of store.members) {
      if (m.workspaceId === workspaceId) store.members.delete(id);
    }
    for (const [id, a] of store.accounts) {
      if (a.workspaceId === workspaceId) store.accounts.delete(id);
    }
    for (const [id, p] of store.posts) {
      if (p.workspaceId === workspaceId) store.posts.delete(id);
    }
    for (const [id, j] of store.jobs) {
      if (j.workspaceId === workspaceId) store.jobs.delete(id);
    }
    for (const [id, l] of store.logs) {
      if (l.workspaceId === workspaceId) store.logs.delete(id);
    }
  },

  listMembers(workspaceId: string): WorkspaceMember[] {
    const store = getStore();
    return Array.from(store.members.values()).filter((m) => m.workspaceId === workspaceId);
  },

  addMember(
    workspaceId: string,
    invitedByUserId: string,
    input: { email: string; fullName?: string; role: Exclude<WorkspaceRole, 'OWNER'> }
  ): WorkspaceMember {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }

    const plan = SUBSCRIPTION_PLANS[ws.planTier];
    const currentMembers = this.listMembers(workspaceId);
    if (plan.maxMembers !== null && currentMembers.length >= plan.maxMembers) {
      throw new StoreError(
        403,
        'MEMBER_LIMIT_EXCEEDED',
        `Gói ${plan.name} giới hạn tối đa ${plan.maxMembers} thành viên trong mỗi không gian làm việc.`
      );
    }

    const emailNorm = input.email.trim().toLowerCase();
    if (currentMembers.some((m) => m.email?.toLowerCase() === emailNorm)) {
      throw new StoreError(409, 'MEMBER_ALREADY_EXISTS', 'Thành viên này đã có mặt trong không gian làm việc.');
    }

    let userId = store.usersByEmail.get(emailNorm);
    const now = new Date().toISOString();
    let resolvedFullName = input.fullName?.trim() || emailNorm.split('@')[0];

    if (!userId) {
      userId = crypto.randomUUID();
      const createdUser: UserRecord = {
        id: userId,
        email: emailNorm,
        fullName: resolvedFullName,
        avatarUrl: null,
        isDemo: false,
        passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
        createdAt: now,
        updatedAt: now,
      };
      store.users.set(userId, createdUser);
      store.usersByEmail.set(emailNorm, userId);
    } else {
      const existingUser = store.users.get(userId);
      if (existingUser) resolvedFullName = existingUser.fullName;
    }

    const member: WorkspaceMember = {
      id: crypto.randomUUID(),
      workspaceId,
      userId,
      role: input.role,
      email: emailNorm,
      fullName: resolvedFullName,
      invitedBy: invitedByUserId,
      joinedAt: now,
    };
    store.members.set(member.id, member);
    return member;
  },

  updateMemberRole(
    workspaceId: string,
    memberId: string,
    role: Exclude<WorkspaceRole, 'OWNER'>
  ): WorkspaceMember {
    const store = getStore();
    const member = store.members.get(memberId);
    if (!member || member.workspaceId !== workspaceId) {
      throw new StoreError(404, 'MEMBER_NOT_FOUND', 'Không tìm thấy thành viên trong không gian làm việc.');
    }
    if (member.role === 'OWNER') {
      throw new StoreError(400, 'CANNOT_CHANGE_OWNER_ROLE', 'Không thể hạ quyền chủ sở hữu không gian làm việc.');
    }
    const updated: WorkspaceMember = { ...member, role };
    store.members.set(memberId, updated);
    return updated;
  },

  removeMember(workspaceId: string, memberId: string): void {
    const store = getStore();
    const member = store.members.get(memberId);
    if (!member || member.workspaceId !== workspaceId) {
      throw new StoreError(404, 'MEMBER_NOT_FOUND', 'Không tìm thấy thành viên trong không gian làm việc.');
    }
    if (member.role === 'OWNER') {
      throw new StoreError(400, 'CANNOT_REMOVE_OWNER', 'Không thể xóa chủ sở hữu khỏi không gian làm việc.');
    }
    store.members.delete(memberId);
  },

  upgradeWorkspacePlan(workspaceId: string, planTier: PlanTier): Workspace {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }
    const updated: Workspace = {
      ...ws,
      planTier,
      updatedAt: new Date().toISOString(),
    };
    store.workspaces.set(workspaceId, updated);
    return updated;
  },

  getPlan(planTier: PlanTier): SubscriptionPlan {
    return SUBSCRIPTION_PLANS[planTier];
  },

  getUsageQuota(workspaceId: string): UsageQuota {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }
    const plan = SUBSCRIPTION_PLANS[ws.planTier];
    const counter = getOrCreateQuotaCounter(workspaceId);
    const ownedWorkspacesCount = Array.from(store.workspaces.values()).filter(
      (item) => item.ownerId === ws.ownerId
    ).length;
    const channelsConnected = Array.from(store.accounts.values()).filter(
      (acc) => acc.workspaceId === workspaceId
    ).length;
    const membersCount = this.listMembers(workspaceId).length;

    return {
      workspaceId,
      planTier: ws.planTier,
      periodKey: counter.periodKey,
      workspacesUsed: ownedWorkspacesCount,
      workspacesLimit: plan.maxWorkspaces,
      channelsConnected,
      channelsLimit: plan.maxChannels,
      postsScheduledThisMonth: counter.postsScheduledThisMonth,
      postsLimit: plan.maxScheduledPostsPerMonth,
      aiGenerationsThisMonth: counter.aiGenerationsThisMonth,
      aiGenerationsLimit: plan.maxAiGenerationsPerMonth,
      membersCount,
      membersLimit: plan.maxMembers,
      updatedAt: counter.updatedAt,
    };
  },

  listAccounts(workspaceId: string): ConnectedAccount[] {
    return Array.from(getStore().accounts.values()).filter(
      (acc) => acc.workspaceId === workspaceId
    );
  },

  connectAccount(
    workspaceId: string,
    input: {
      channel: ChannelId;
      authMode: AuthMode;
      accountName: string;
      accountHandle?: string;
      externalAccountId?: string;
    }
  ): ConnectedAccount {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }

    const plan = SUBSCRIPTION_PLANS[ws.planTier];
    const existing = this.listAccounts(workspaceId);
    if (plan.maxChannels !== null && existing.length >= plan.maxChannels) {
      throw new StoreError(
        403,
        'CHANNEL_LIMIT_EXCEEDED',
        `Gói ${plan.name} giới hạn tối đa ${plan.maxChannels} kênh kết nối.`
      );
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const account: ConnectedAccount = {
      id,
      workspaceId,
      channel: input.channel,
      authMode: input.authMode,
      accountName: input.accountName.trim(),
      accountHandle: input.accountHandle?.trim() ?? null,
      externalAccountId:
        input.externalAccountId?.trim() || `${input.channel}_${id.slice(0, 8)}`,
      avatarUrl: null,
      status: input.authMode === 'sandbox' ? 'sandbox' : 'connected',
      capabilities: ['text', 'image', 'video'],
      tokenExpiresAt:
        input.authMode === 'live'
          ? new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString()
          : null,
      lastVerifiedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    store.accounts.set(id, account);
    return account;
  },

  disconnectAccount(workspaceId: string, accountId: string): void {
    const store = getStore();
    const acc = store.accounts.get(accountId);
    if (!acc || acc.workspaceId !== workspaceId) {
      throw new StoreError(404, 'ACCOUNT_NOT_FOUND', 'Không tìm thấy kênh kết nối trong không gian làm việc.');
    }
    store.accounts.delete(accountId);
  },

  listPosts(workspaceId: string): MasterPost[] {
    return Array.from(getStore().posts.values())
      .filter((p) => p.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getPost(workspaceId: string, postId: string): MasterPost {
    const post = getStore().posts.get(postId);
    if (!post || post.workspaceId !== workspaceId) {
      throw new StoreError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng trong không gian làm việc.');
    }
    return post;
  },

  createPost(
    workspaceId: string,
    userId: string,
    input: {
      title: string;
      sourceContent: string;
      sourceUrl?: string | null;
      tone?: ToneId;
      policyMode?: PolicyMode;
      mediaAssetIds?: string[];
      mediaUrls?: string[];
      channels?: ChannelId[];
      timezone?: string;
    }
  ): MasterPost {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }

    const now = new Date().toISOString();
    const postId = crypto.randomUUID();
    const tone = input.tone ?? ws.defaultTone ?? 'soft_sell';
    const policyMode = input.policyMode ?? ws.defaultPolicyMode;
    const channels = input.channels?.length ? input.channels : (['facebook', 'tiktok'] as ChannelId[]);
    const accounts = this.listAccounts(workspaceId);

    const variants: Partial<Record<ChannelId, ChannelVariant>> = {};
    for (const ch of channels) {
      const matchedAccount = accounts.find((a) => a.channel === ch);
      variants[ch] = buildFallbackVariant({
        postId,
        workspace: ws,
        channel: ch,
        title: input.title,
        sourceContent: input.sourceContent,
        tone,
        policyMode,
        accountId: matchedAccount?.id ?? null,
      });
    }

    const post: MasterPost = {
      id: postId,
      workspaceId,
      createdByUserId: userId,
      title: input.title.trim(),
      sourceContent: input.sourceContent.trim(),
      sourceUrl: input.sourceUrl ?? null,
      tone,
      policyMode,
      status: 'DRAFT',
      mediaAssetIds: input.mediaAssetIds ?? [],
      mediaUrls: input.mediaUrls ?? [],
      variants,
      scheduledAt: null,
      timezone: input.timezone ?? ws.timezone ?? 'Asia/Ho_Chi_Minh',
      approvedByUserId: null,
      approvedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    store.posts.set(postId, post);
    return post;
  },

  updatePost(
    workspaceId: string,
    postId: string,
    actingUserId: string,
    patch: {
      title?: string;
      sourceContent?: string;
      sourceUrl?: string | null;
      tone?: ToneId;
      policyMode?: PolicyMode;
      status?: 'DRAFT' | 'IN_REVIEW' | 'APPROVED';
      mediaAssetIds?: string[];
      mediaUrls?: string[];
      variants?: Partial<
        Record<
          ChannelId,
          {
            enabled?: boolean;
            accountId?: string | null;
            title?: string;
            caption?: string;
            hashtags?: string[];
            firstComment?: string;
            ctaText?: string;
            ctaUrl?: string;
            mediaCropMode?: MediaCropMode;
          }
        >
      >;
    }
  ): MasterPost {
    const store = getStore();
    const post = this.getPost(workspaceId, postId);
    const now = new Date().toISOString();
    const policyMode = patch.policyMode ?? post.policyMode;

    const nextVariants = { ...post.variants };
    if (patch.variants) {
      for (const [chKey, vPatch] of Object.entries(patch.variants) as [
        ChannelId,
        NonNullable<typeof patch.variants>[ChannelId],
      ][]) {
        if (!vPatch) continue;
        const current = nextVariants[chKey] ?? buildFallbackVariant({
          postId: post.id,
          workspace: store.workspaces.get(workspaceId)!,
          channel: chKey,
          title: patch.title ?? post.title,
          sourceContent: patch.sourceContent ?? post.sourceContent,
          tone: patch.tone ?? post.tone,
          policyMode,
        });
        const nextCaption = vPatch.caption ?? current.caption;
        nextVariants[chKey] = {
          ...current,
          ...(vPatch.enabled !== undefined ? { enabled: vPatch.enabled } : {}),
          ...(vPatch.accountId !== undefined ? { accountId: vPatch.accountId } : {}),
          ...(vPatch.title !== undefined ? { title: vPatch.title } : {}),
          caption: nextCaption,
          ...(vPatch.hashtags !== undefined ? { hashtags: vPatch.hashtags } : {}),
          ...(vPatch.firstComment !== undefined ? { firstComment: vPatch.firstComment } : {}),
          ...(vPatch.ctaText !== undefined ? { ctaText: vPatch.ctaText } : {}),
          ...(vPatch.ctaUrl !== undefined ? { ctaUrl: vPatch.ctaUrl } : {}),
          ...(vPatch.mediaCropMode !== undefined ? { mediaCropMode: vPatch.mediaCropMode } : {}),
          ...(chKey === 'threads' ? { threadParts: splitThreadsParts(nextCaption, 500) } : {}),
          warnings: evaluatePolicyWarnings(nextCaption, chKey, policyMode),
          charCount: nextCaption.length,
          updatedAt: now,
        };
      }
    }

    const updated: MasterPost = {
      ...post,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.sourceContent !== undefined ? { sourceContent: patch.sourceContent.trim() } : {}),
      ...(patch.sourceUrl !== undefined ? { sourceUrl: patch.sourceUrl } : {}),
      ...(patch.tone !== undefined ? { tone: patch.tone } : {}),
      policyMode,
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.status === 'APPROVED'
        ? { approvedByUserId: actingUserId, approvedAt: now }
        : {}),
      ...(patch.mediaAssetIds !== undefined ? { mediaAssetIds: patch.mediaAssetIds } : {}),
      ...(patch.mediaUrls !== undefined ? { mediaUrls: patch.mediaUrls } : {}),
      variants: nextVariants,
      updatedAt: now,
    };
    store.posts.set(postId, updated);
    return updated;
  },

  deletePost(workspaceId: string, postId: string): void {
    const store = getStore();
    this.getPost(workspaceId, postId);
    store.posts.delete(postId);
  },

  optimizePostFallback(
    workspaceId: string,
    postId: string,
    input: {
      channels?: ChannelId[];
      tone?: ToneId;
      policyMode?: PolicyMode;
    }
  ): { post: MasterPost; quota: UsageQuota } {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }

    const post = this.getPost(workspaceId, postId);
    const plan = SUBSCRIPTION_PLANS[ws.planTier];
    const counter = getOrCreateQuotaCounter(workspaceId);

    if (
      plan.maxAiGenerationsPerMonth !== null &&
      counter.aiGenerationsThisMonth >= plan.maxAiGenerationsPerMonth
    ) {
      throw new StoreError(
        403,
        'AI_QUOTA_EXCEEDED',
        `Đã dùng hết ${plan.maxAiGenerationsPerMonth} lượt AI trong tháng của gói ${plan.name}.`
      );
    }

    const tone = input.tone ?? post.tone;
    const policyMode = input.policyMode ?? post.policyMode;
    const channels = input.channels?.length
      ? input.channels
      : (Object.keys(post.variants) as ChannelId[]);
    const targetChannels = channels.length ? channels : (['facebook', 'tiktok'] as ChannelId[]);
    const accounts = this.listAccounts(workspaceId);
    const nextVariants = { ...post.variants };

    for (const ch of targetChannels) {
      const matchedAccount = accounts.find((a) => a.channel === ch);
      nextVariants[ch] = buildFallbackVariant({
        postId: post.id,
        workspace: ws,
        channel: ch,
        title: post.title,
        sourceContent: post.sourceContent,
        tone,
        policyMode,
        accountId: matchedAccount?.id ?? post.variants[ch]?.accountId ?? null,
      });
    }

    counter.aiGenerationsThisMonth += 1;
    counter.updatedAt = new Date().toISOString();

    const updated: MasterPost = {
      ...post,
      tone,
      policyMode,
      variants: nextVariants,
      updatedAt: counter.updatedAt,
    };
    store.posts.set(postId, updated);

    return {
      post: updated,
      quota: this.getUsageQuota(workspaceId),
    };
  },

  schedulePost(
    workspaceId: string,
    postId: string,
    input: {
      channels: ChannelId[];
      scheduledAt?: string;
      publishNow?: boolean;
      idempotencyKey?: string;
    }
  ): { post: MasterPost; jobs: PublishJob[]; quota: UsageQuota } {
    const store = getStore();
    const ws = store.workspaces.get(workspaceId);
    if (!ws) {
      throw new StoreError(404, 'WORKSPACE_NOT_FOUND', 'Không tìm thấy không gian làm việc.');
    }

    const post = this.getPost(workspaceId, postId);
    const plan = SUBSCRIPTION_PLANS[ws.planTier];
    const counter = getOrCreateQuotaCounter(workspaceId);

    const accounts = this.listAccounts(workspaceId);
    const now = new Date().toISOString();
    const scheduledAt = input.publishNow || !input.scheduledAt ? now : input.scheduledAt;
    const baseKey = input.idempotencyKey || `${postId}:${scheduledAt}`;

    const createdJobs: PublishJob[] = [];
    let newJobsCount = 0;

    for (const channel of input.channels) {
      const idempotencyKey = `${workspaceId}:${baseKey}:${channel}`;
      const existingJobId = store.jobsByIdempotency.get(idempotencyKey);
      if (existingJobId) {
        const existingJob = store.jobs.get(existingJobId);
        if (existingJob) {
          createdJobs.push(existingJob);
          continue;
        }
      }

      newJobsCount += 1;
      if (
        plan.maxScheduledPostsPerMonth !== null &&
        counter.postsScheduledThisMonth + newJobsCount > plan.maxScheduledPostsPerMonth
      ) {
        throw new StoreError(
          403,
          'POST_QUOTA_EXCEEDED',
          `Vượt giới hạn ${plan.maxScheduledPostsPerMonth} bài hẹn lịch/tháng của gói ${plan.name}.`
        );
      }

      const matchedAccount = accounts.find((a) => a.channel === channel);
      const jobId = crypto.randomUUID();
      const job: PublishJob = {
        id: jobId,
        workspaceId,
        postId,
        channel,
        accountId: matchedAccount?.id ?? `thu-nghiem-${channel}`,
        authMode: matchedAccount?.authMode ?? 'sandbox',
        idempotencyKey,
        status: 'QUEUED',
        attemptCount: 0,
        maxAttempts: 3,
        scheduledAt,
        nextRunAt: scheduledAt,
        startedAt: null,
        completedAt: null,
        externalPostId: null,
        externalPostUrl: null,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      };
      store.jobs.set(jobId, job);
      store.jobsByIdempotency.set(idempotencyKey, jobId);
      createdJobs.push(job);

      const logId = crypto.randomUUID();
      const modeLabel = job.authMode === 'sandbox' ? 'chạy thử' : 'chạy thật';
      store.logs.set(logId, {
        id: logId,
        workspaceId,
        jobId,
        postId,
        channel,
        level: 'info',
        step: 'ENQUEUED',
        message: `Đã xếp hàng đăng bài lên ${CHANNEL_SPECS[channel].label} (${modeLabel}).`,
        metadata: { scheduledAt, idempotencyKey },
        createdAt: now,
      });
    }

    if (newJobsCount > 0) {
      counter.postsScheduledThisMonth += 1;
      counter.updatedAt = now;
    }

    const updatedPost: MasterPost = {
      ...post,
      status: 'SCHEDULED',
      scheduledAt,
      updatedAt: now,
    };
    store.posts.set(postId, updatedPost);

    return {
      post: updatedPost,
      jobs: createdJobs,
      quota: this.getUsageQuota(workspaceId),
    };
  },

  listJobs(workspaceId: string): PublishJob[] {
    return Array.from(getStore().jobs.values())
      .filter((j) => j.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getJob(workspaceId: string, jobId: string): PublishJob {
    const job = getStore().jobs.get(jobId);
    if (!job || job.workspaceId !== workspaceId) {
      throw new StoreError(404, 'JOB_NOT_FOUND', 'Không tìm thấy tác vụ đăng bài trong không gian làm việc.');
    }
    return job;
  },

  retryJob(workspaceId: string, jobId: string): PublishJob {
    const store = getStore();
    const job = this.getJob(workspaceId, jobId);
    if (job.status === 'SUCCEEDED') {
      throw new StoreError(400, 'JOB_ALREADY_SUCCEEDED', 'Tác vụ đã hoàn thành thành công.');
    }
    const now = new Date().toISOString();
    const updated: PublishJob = {
      ...job,
      status: 'QUEUED',
      nextRunAt: now,
      errorCode: null,
      errorMessage: null,
      updatedAt: now,
    };
    store.jobs.set(jobId, updated);
    const logId = crypto.randomUUID();
    store.logs.set(logId, {
      id: logId,
      workspaceId,
      jobId,
      postId: job.postId,
      channel: job.channel,
      level: 'info',
      step: 'MANUAL_RETRY',
      message: 'Đã đưa tác vụ vào hàng đợi thử lại thủ công.',
      createdAt: now,
    });
    return updated;
  },

  cancelJob(workspaceId: string, jobId: string): PublishJob {
    const store = getStore();
    const job = this.getJob(workspaceId, jobId);
    if (job.status === 'SUCCEEDED' || job.status === 'CANCELLED') {
      throw new StoreError(400, 'JOB_CANNOT_CANCEL', 'Không thể hủy tác vụ đã hoàn tất hoặc đã hủy.');
    }
    const now = new Date().toISOString();
    const updated: PublishJob = {
      ...job,
      status: 'CANCELLED',
      completedAt: now,
      updatedAt: now,
    };
    store.jobs.set(jobId, updated);
    const logId = crypto.randomUUID();
    store.logs.set(logId, {
      id: logId,
      workspaceId,
      jobId,
      postId: job.postId,
      channel: job.channel,
      level: 'warn',
      step: 'CANCELLED',
      message: 'Người dùng đã hủy tác vụ đăng bài.',
      createdAt: now,
    });
    return updated;
  },

  listJobLogs(workspaceId: string, jobId: string): PublishLog[] {
    this.getJob(workspaceId, jobId);
    return Array.from(getStore().logs.values())
      .filter((l) => l.workspaceId === workspaceId && l.jobId === jobId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  runDueCronJobs(nowIso = new Date().toISOString()): {
    processed: number;
    succeeded: number;
    jobs: PublishJob[];
  } {
    const store = getStore();
    const dueJobs = Array.from(store.jobs.values()).filter(
      (j) =>
        (j.status === 'QUEUED' || j.status === 'RETRYING') &&
        (!j.nextRunAt || j.nextRunAt <= nowIso)
    );

    const processedJobs: PublishJob[] = [];
    for (const job of dueJobs) {
      const completedAt = new Date().toISOString();
      const externalId = `${job.authMode}_${job.channel}_${job.id.slice(0, 8)}`;
      const modeLabel = job.authMode === 'sandbox' ? 'chạy thử' : 'chạy thật';
      const updated: PublishJob = {
        ...job,
        status: 'SUCCEEDED',
        attemptCount: job.attemptCount + 1,
        startedAt: completedAt,
        completedAt,
        externalPostId: externalId,
        externalPostUrl: `https://dang-bai-da-kenh.vercel.app/bai-dang-mau/${job.channel}/${externalId}`,
        updatedAt: completedAt,
      };
      store.jobs.set(job.id, updated);
      processedJobs.push(updated);

      const logId = crypto.randomUUID();
      store.logs.set(logId, {
        id: logId,
        workspaceId: job.workspaceId,
        jobId: job.id,
        postId: job.postId,
        channel: job.channel,
        level: 'info',
        step: 'PUBLISHED_SANDBOX',
        message: `Đăng thành công (${modeLabel}) — mã bài ${externalId}.`,
        metadata: { externalPostId: externalId },
        createdAt: completedAt,
      });

      const post = store.posts.get(job.postId);
      if (post && post.workspaceId === job.workspaceId) {
        const siblingJobs = Array.from(store.jobs.values()).filter(
          (sj) => sj.postId === post.id && sj.workspaceId === job.workspaceId
        );
        const allSucceeded = siblingJobs.every((sj) => sj.status === 'SUCCEEDED');
        store.posts.set(post.id, {
          ...post,
          status: allSucceeded ? 'PUBLISHED' : 'PARTIAL_FAILED',
          updatedAt: completedAt,
        });
      }
    }

    return {
      processed: processedJobs.length,
      succeeded: processedJobs.length,
      jobs: processedJobs,
    };
  },
};
