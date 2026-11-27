import crypto from 'node:crypto';
import {
  AppError,
  PLAN_LABELS,
  PLAN_LIMITS,
  PlanTier,
  ROLE_PRIORITY,
  User,
  WORKSPACE_ROLE_LABELS,
  Workspace,
  WorkspaceAccessContext,
  WorkspaceRole,
} from '../types/backend';
import { Repository } from '../db/repository';

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthServiceOptions {
  sessionSecret?: string;
  sessionTtlSeconds?: number;
  strictEnv?: boolean;
}

export interface AuthResult {
  user: SafeUser;
  sessionToken: string;
  workspaces: Workspace[];
}

export function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 8) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Mật khẩu phải có ít nhất 8 ký tự');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hexDigest] = parts as [string, string, string];
  if (!salt || !hexDigest) return false;

  const expected = Buffer.from(hexDigest, 'hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, expected.length, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });

  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export class AuthService {
  private readonly sessionSecret: Buffer;
  private readonly sessionTtlSeconds: number;

  constructor(
    private readonly repo: Repository,
    options: AuthServiceOptions = {}
  ) {
    const rawSecret = options.sessionSecret ?? process.env.AUTH_SESSION_SECRET;
    if (!rawSecret) {
      if (options.strictEnv || process.env.NODE_ENV === 'production') {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          'Thiếu biến môi trường AUTH_SESSION_SECRET trong chế độ vận hành'
        );
      }
      this.sessionSecret = crypto.randomBytes(32);
    } else {
      this.sessionSecret = crypto.createHash('sha256').update(rawSecret, 'utf8').digest();
    }
    this.sessionTtlSeconds = options.sessionTtlSeconds ?? 60 * 60 * 24 * 7; // 7 ngày
  }

  public issueSessionToken(user: Pick<User, 'id' | 'email'>, ttlSeconds?: number): string {
    const nowSec = Math.floor(Date.now() / 1000);
    const payload: SessionPayload = {
      sub: user.id,
      email: user.email,
      iat: nowSec,
      exp: nowSec + (ttlSeconds ?? this.sessionTtlSeconds),
      jti: crypto.randomUUID(),
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');
    return `${encodedPayload}.${sig}`;
  }

  public verifySessionToken(token: string): SessionPayload {
    if (!token || typeof token !== 'string') {
      throw new AppError(401, 'UNAUTHORIZED', 'Thiếu mã phiên đăng nhập');
    }
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new AppError(401, 'UNAUTHORIZED', 'Mã phiên đăng nhập không đúng định dạng');
    }
    const [encodedPayload, sig] = parts as [string, string];
    if (!encodedPayload || !sig) {
      throw new AppError(401, 'UNAUTHORIZED', 'Mã phiên đăng nhập không hợp lệ');
    }

    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Chữ ký phiên đăng nhập không hợp lệ');
    }

    let parsed: SessionPayload;
    try {
      parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionPayload;
    } catch {
      throw new AppError(401, 'UNAUTHORIZED', 'Dữ liệu phiên đăng nhập bị lỗi');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp <= nowSec) {
      throw new AppError(401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
    }

    return parsed;
  }

  public async register(input: {
    email: string;
    name: string;
    password: string;
    workspaceName?: string;
    plan?: PlanTier;
  }): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    if (!email || !email.includes('@')) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng nhập địa chỉ email hợp lệ');
    }
    if (!name) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng nhập họ tên người dùng');
    }

    const passwordHash = await hashPassword(input.password);
    const now = new Date().toISOString();

    return this.repo.runInTransaction(async () => {
      const existing = await this.repo.findUserByEmail(email);
      if (existing) {
        throw new AppError(409, 'CONFLICT', 'Email này đã được đăng ký trước đó');
      }

      const user = await this.repo.createUser({
        id: `usr_${crypto.randomUUID()}`,
        email,
        name,
        passwordHash,
        createdAt: now,
        updatedAt: now,
      });

      const plan: PlanTier = input.plan ?? 'FREE';
      const limits = PLAN_LIMITS[plan];
      const wsId = `ws_${crypto.randomUUID()}`;
      const slugBase =
        name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || 'khong-gian';
      const workspace = await this.repo.createWorkspace({
        id: wsId,
        name: input.workspaceName?.trim() || `Không gian của ${name}`,
        slug: `${slugBase}-${wsId.slice(3, 9)}`,
        ownerId: user.id,
        plan,
        seatLimit: limits.maxMembersPerWorkspace,
        brandProfile: {},
        createdAt: now,
        updatedAt: now,
      });

      await this.repo.addWorkspaceMember({
        id: `wm_${crypto.randomUUID()}`,
        workspaceId: workspace.id,
        userId: user.id,
        role: 'OWNER',
        createdAt: now,
      });

      const periodStart = new Date();
      periodStart.setUTCDate(1);
      periodStart.setUTCHours(0, 0, 0, 0);
      const periodEnd = new Date(periodStart);
      periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

      await this.repo.upsertSubscription({
        id: `sub_${crypto.randomUUID()}`,
        workspaceId: workspace.id,
        plan,
        status: 'ACTIVE',
        seatLimit: limits.maxMembersPerWorkspace,
        approvalWorkflow: limits.approvalWorkflow,
        webhookUrl: null,
        currentPeriodStart: periodStart.toISOString(),
        currentPeriodEnd: periodEnd.toISOString(),
        createdAt: now,
        updatedAt: now,
      });

      return {
        user: toSafeUser(user),
        sessionToken: this.issueSessionToken(user),
        workspaces: [workspace],
      };
    });
  }

  public async login(input: { email: string; password: string }): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.repo.findUserByEmail(email);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Email hoặc mật khẩu không chính xác');
    }

    const ok = await verifyPassword(input.password, user.passwordHash);
    if (!ok) {
      throw new AppError(401, 'UNAUTHORIZED', 'Email hoặc mật khẩu không chính xác');
    }

    const workspaces = await this.repo.listWorkspacesForUser(user.id);
    return {
      user: toSafeUser(user),
      sessionToken: this.issueSessionToken(user),
      workspaces,
    };
  }

  public async createDemoSession(demoEmail = 'dung-thu@dangbaidakenh.vn'): Promise<AuthResult> {
    const user = await this.repo.findUserByEmail(demoEmail);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'Chưa khởi tạo tài khoản dùng thử mẫu');
    }
    const workspaces = await this.repo.listWorkspacesForUser(user.id);
    return {
      user: toSafeUser(user),
      sessionToken: this.issueSessionToken(user),
      workspaces,
    };
  }

  public async requireWorkspaceAccess(
    userId: string,
    workspaceId: string,
    minRoleOrAllowedRoles?: WorkspaceRole | WorkspaceRole[]
  ): Promise<WorkspaceAccessContext> {
    if (!userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục');
    }
    if (!workspaceId) {
      throw new AppError(403, 'FORBIDDEN', 'Thiếu mã không gian làm việc');
    }

    const member = await this.repo.findWorkspaceMember(workspaceId, userId);
    if (!member) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Từ chối truy cập chéo: bạn không phải thành viên của không gian làm việc này'
      );
    }

    const workspace = await this.repo.findWorkspaceById(workspaceId);
    if (!workspace) {
      throw new AppError(403, 'FORBIDDEN', 'Không có quyền truy cập không gian làm việc này');
    }

    if (minRoleOrAllowedRoles) {
      if (Array.isArray(minRoleOrAllowedRoles)) {
        if (!minRoleOrAllowedRoles.includes(member.role)) {
          const allowedLabels = minRoleOrAllowedRoles
            .map((r) => WORKSPACE_ROLE_LABELS[r])
            .join(', ');
          throw new AppError(
            403,
            'FORBIDDEN',
            `Vai trò "${WORKSPACE_ROLE_LABELS[member.role]}" không có quyền thực hiện thao tác này (yêu cầu: ${allowedLabels})`
          );
        }
      } else {
        if (ROLE_PRIORITY[member.role] < ROLE_PRIORITY[minRoleOrAllowedRoles]) {
          throw new AppError(
            403,
            'FORBIDDEN',
            `Vai trò "${WORKSPACE_ROLE_LABELS[member.role]}" chưa đủ quyền (yêu cầu tối thiểu: ${WORKSPACE_ROLE_LABELS[minRoleOrAllowedRoles]})`
          );
        }
      }
    }

    const subscription = await this.repo.findSubscriptionByWorkspace(workspaceId);
    const plan = subscription?.plan ?? workspace.plan;
    const approvalWorkflow = subscription?.approvalWorkflow ?? PLAN_LIMITS[plan].approvalWorkflow;

    return {
      userId,
      workspaceId,
      role: member.role,
      roleLabel: WORKSPACE_ROLE_LABELS[member.role],
      plan,
      planLabel: PLAN_LABELS[plan],
      approvalWorkflow,
    };
  }
}
