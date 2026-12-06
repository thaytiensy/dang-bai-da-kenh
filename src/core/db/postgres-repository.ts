import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import type {
  AuthMode,
  BillingOrderRecord,
  ChannelId,
  ChannelVariant,
  ConnectedAccount,
  CopilotSubscriptionRecord,
  CustomDestination,
  GeneratedAppRecord,
  PlanTier,
  Post,
  PublishJob,
  PublishJobStatus,
  PublishLog,
  Subscription,
  UsageCounter,
  User,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from '../types/backend';
import type { Repository } from './repository';

export interface AppExtendedRepository extends Repository {
  ping?(): Promise<boolean>;
  updateWorkspaceMemberRole(
    workspaceId: string,
    memberId: string,
    role: WorkspaceRole
  ): Promise<WorkspaceMember | null>;
  removeWorkspaceMember(workspaceId: string, memberId: string): Promise<boolean>;
  deleteConnectedAccount(workspaceId: string, accountId: string): Promise<boolean>;
  deletePost(workspaceId: string, postId: string): Promise<boolean>;
  deleteWorkspaceCascade(workspaceId: string): Promise<boolean>;
  updateUserExtra(userId: string, patch: { isDemo?: boolean; avatarUrl?: string | null }): Promise<void>;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function toNullableIso(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  return toIso(val);
}

function mapUser(row: QueryResultRow): User & { isDemo?: boolean; avatarUrl?: string | null } {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    passwordHash: String(row.password_hash),
    isDemo: Boolean(row.is_demo),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapWorkspace(row: QueryResultRow): Workspace {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    ownerId: String(row.owner_id),
    plan: row.plan as PlanTier,
    seatLimit: row.seat_limit === null || row.seat_limit === undefined ? null : Number(row.seat_limit),
    brandProfile: (row.brand_profile ?? {}) as Workspace['brandProfile'],
    apiKey: row.api_key ? String(row.api_key) : undefined,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapMember(row: QueryResultRow): WorkspaceMember {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    userId: String(row.user_id),
    role: row.role as WorkspaceRole,
    createdAt: toIso(row.created_at),
  };
}

function mapSubscription(row: QueryResultRow): Subscription {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    plan: row.plan as PlanTier,
    status: row.status as Subscription['status'],
    seatLimit: row.seat_limit === null || row.seat_limit === undefined ? null : Number(row.seat_limit),
    approvalWorkflow: Boolean(row.approval_workflow),
    webhookUrl: row.webhook_url ? String(row.webhook_url) : null,
    currentPeriodStart: toIso(row.current_period_start),
    currentPeriodEnd: toIso(row.current_period_end),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapUsage(row: QueryResultRow): UsageCounter {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    periodMonth: String(row.period_month),
    postsScheduled: Number(row.posts_scheduled ?? 0),
    aiGenerations: Number(row.ai_generations ?? 0),
    updatedAt: toIso(row.updated_at),
  };
}

function mapConnectedAccount(row: QueryResultRow): ConnectedAccount {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    channel: row.channel as ChannelId,
    mode: row.mode as AuthMode,
    externalAccountId: String(row.external_account_id),
    displayName: String(row.display_name),
    encryptedAccessToken: String(row.encrypted_access_token),
    encryptedRefreshToken: row.encrypted_refresh_token ? String(row.encrypted_refresh_token) : null,
    keyVersion: String(row.key_version),
    tokenExpiresAt: toNullableIso(row.token_expires_at),
    status: row.status as ConnectedAccount['status'],
    metadata: (row.metadata ?? {}) as Record<string, unknown>,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapPost(row: QueryResultRow): Post & {
  tone?: string;
  policyMode?: string;
  mediaAssetIds?: string[];
} {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    createdBy: String(row.created_by),
    approvedBy: row.approved_by ? String(row.approved_by) : null,
    approvedAt: toNullableIso(row.approved_at),
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
    title: String(row.title),
    baseContent: String(row.base_content),
    mediaUrls: Array.isArray(row.media_urls) ? (row.media_urls as string[]) : [],
    status: row.status as Post['status'],
    scheduledAt: toNullableIso(row.scheduled_at),
    timezone: String(row.timezone),
    source: row.source ? String(row.source) : undefined,
    sourceUrl: row.source_url ? String(row.source_url) : undefined,
    tone: row.tone ? String(row.tone) : undefined,
    policyMode: row.policy_mode ? String(row.policy_mode) : undefined,
    mediaAssetIds: Array.isArray(row.media_asset_ids) ? (row.media_asset_ids as string[]) : undefined,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapVariant(row: QueryResultRow): ChannelVariant {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    postId: String(row.post_id),
    channel: row.channel as ChannelId,
    accountId: String(row.account_id),
    caption: String(row.caption),
    hashtags: Array.isArray(row.hashtags) ? (row.hashtags as string[]) : [],
    mediaItems: Array.isArray(row.media_items) ? (row.media_items as ChannelVariant['mediaItems']) : [],
    firstComment: row.first_comment ? String(row.first_comment) : null,
    platformOptions: (row.platform_options ?? {}) as Record<string, unknown>,
    status: row.status as ChannelVariant['status'],
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapPublishJob(row: QueryResultRow): PublishJob {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    postId: String(row.post_id),
    variantId: String(row.variant_id),
    accountId: String(row.account_id),
    channel: row.channel as ChannelId,
    idempotencyKey: String(row.idempotency_key),
    status: row.status as PublishJobStatus,
    scheduledAt: toIso(row.scheduled_at),
    attempts: Number(row.attempts ?? 0),
    maxAttempts: Number(row.max_attempts ?? 3),
    nextRetryAt: toNullableIso(row.next_retry_at),
    lockedBy: row.locked_by ? String(row.locked_by) : null,
    lockedAt: toNullableIso(row.locked_at),
    lastErrorCode: row.last_error_code ? String(row.last_error_code) : null,
    lastErrorMessage: row.last_error_message ? String(row.last_error_message) : null,
    externalPostId: row.external_post_id ? String(row.external_post_id) : null,
    externalUrl: row.external_url ? String(row.external_url) : null,
    metadata: (row.metadata ?? {}) as Record<string, unknown>,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapPublishLog(row: QueryResultRow): PublishLog {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    jobId: String(row.job_id),
    postId: String(row.post_id),
    channel: row.channel as ChannelId,
    attempt: Number(row.attempt ?? 0),
    level: row.level as PublishLog['level'],
    event: String(row.event),
    httpStatus: row.http_status === null || row.http_status === undefined ? null : Number(row.http_status),
    errorCode: row.error_code ? String(row.error_code) : null,
    message: String(row.message),
    sanitizedPayload: (row.sanitized_payload ?? {}) as Record<string, unknown>,
    createdAt: toIso(row.created_at),
  };
}

function mapDestination(row: QueryResultRow): CustomDestination {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: String(row.name),
    targetUrl: String(row.target_url),
    httpMethod: row.http_method as CustomDestination['httpMethod'],
    authType: row.auth_type as CustomDestination['authType'],
    authHeader: row.auth_header ? String(row.auth_header) : undefined,
    authSecret: row.auth_secret ? String(row.auth_secret) : undefined,
    payloadFormat: row.payload_format as CustomDestination['payloadFormat'],
    customHeaders: (row.custom_headers ?? {}) as Record<string, string>,
    status: row.status as CustomDestination['status'],
    lastTestedAt: toNullableIso(row.last_tested_at),
    lastStatus: row.last_status === null || row.last_status === undefined ? null : Number(row.last_status),
    lastError: row.last_error ? String(row.last_error) : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapGeneratedApp(row: QueryResultRow): GeneratedAppRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    title: String(row.title),
    slug: String(row.slug),
    industry: String(row.industry),
    spec: (row.spec ?? {}) as Record<string, unknown>,
    htmlSource: String(row.html_source),
    reactSource: String(row.react_source),
    cssSource: String(row.css_source),
    status: String(row.status),
    createdAt: toIso(row.created_at),
  };
}

function mapBillingOrder(row: QueryResultRow): BillingOrderRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    userId: String(row.user_id),
    planTier: row.plan_tier as PlanTier,
    billingCycle: row.billing_cycle as 'monthly' | 'yearly',
    amountVnd: Number(row.amount_vnd ?? 0),
    orderCode: String(row.order_code),
    status: row.status as BillingOrderRecord['status'],
    activationCode: row.activation_code ? String(row.activation_code) : null,
    paidAt: toNullableIso(row.paid_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapCopilotSubscription(row: QueryResultRow): CopilotSubscriptionRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    workspaceId: row.workspace_id ? String(row.workspace_id) : null,
    tier: row.tier as 'free' | 'pro',
    billingCycle: row.billing_cycle ? (row.billing_cycle as 'monthly' | 'yearly') : null,
    freeRunsUsed: Number(row.free_runs_used ?? 0),
    proActivatedAt: toNullableIso(row.pro_activated_at),
    proExpiresAt: toNullableIso(row.pro_expires_at),
    activationMethod: row.activation_method
      ? (row.activation_method as 'qr_instant' | 'activation_code')
      : null,
    orderCode: row.order_code ? String(row.order_code) : null,
    updatedAt: toIso(row.updated_at),
  };
}

export class PostgresRepository implements AppExtendedRepository {
  private readonly pool: Pool;
  private readonly txStorage = new AsyncLocalStorage<PoolClient>();

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 10,
      ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    });
  }

  private query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
    const txClient = this.txStorage.getStore();
    if (txClient) {
      return txClient.query<T>(text, params);
    }
    return this.pool.query<T>(text, params);
  }

  public async ping(): Promise<boolean> {
    const res = await this.pool.query<{ ok: number }>('SELECT 1 AS ok');
    return res.rows[0]?.ok === 1;
  }

  public async runInTransaction<T>(fn: () => Promise<T>): Promise<T> {
    const existing = this.txStorage.getStore();
    if (existing) {
      return fn();
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await this.txStorage.run(client, fn);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  public async createUser(user: User): Promise<User> {
    const extra = user as User & { isDemo?: boolean; avatarUrl?: string | null };
    const res = await this.query(
      `INSERT INTO users (id, email, name, password_hash, is_demo, avatar_url, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8::timestamptz)
       RETURNING *`,
      [
        user.id,
        user.email.trim().toLowerCase(),
        user.name,
        user.passwordHash,
        Boolean(extra.isDemo),
        extra.avatarUrl ?? null,
        user.createdAt,
        user.updatedAt,
      ]
    );
    return mapUser(res.rows[0]!);
  }

  public async findUserById(userId: string): Promise<User | null> {
    const res = await this.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  public async findUserByEmail(email: string): Promise<User | null> {
    const res = await this.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [
      email.trim(),
    ]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  public async updateUserExtra(
    userId: string,
    patch: { isDemo?: boolean; avatarUrl?: string | null }
  ): Promise<void> {
    const sets: string[] = ['updated_at = NOW()'];
    const vals: unknown[] = [];
    if (patch.isDemo !== undefined) {
      vals.push(patch.isDemo);
      sets.push(`is_demo = $${vals.length}`);
    }
    if (patch.avatarUrl !== undefined) {
      vals.push(patch.avatarUrl);
      sets.push(`avatar_url = $${vals.length}`);
    }
    vals.push(userId);
    await this.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  }

  public async createWorkspace(workspace: Workspace): Promise<Workspace> {
    const res = await this.query(
      `INSERT INTO workspaces (id, name, slug, owner_id, plan, seat_limit, brand_profile, api_key, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::timestamptz, $10::timestamptz)
       RETURNING *`,
      [
        workspace.id,
        workspace.name,
        workspace.slug,
        workspace.ownerId,
        workspace.plan,
        workspace.seatLimit,
        JSON.stringify(workspace.brandProfile ?? {}),
        workspace.apiKey ?? null,
        workspace.createdAt,
        workspace.updatedAt,
      ]
    );
    return mapWorkspace(res.rows[0]!);
  }

  public async findWorkspaceById(workspaceId: string): Promise<Workspace | null> {
    const res = await this.query('SELECT * FROM workspaces WHERE id = $1 LIMIT 1', [workspaceId]);
    return res.rows[0] ? mapWorkspace(res.rows[0]) : null;
  }

  public async listWorkspacesForUser(userId: string): Promise<Workspace[]> {
    const res = await this.query(
      `SELECT w.* FROM workspaces w
       INNER JOIN workspace_members wm ON wm.workspace_id = w.id
       WHERE wm.user_id = $1
       ORDER BY w.created_at ASC`,
      [userId]
    );
    return res.rows.map(mapWorkspace);
  }

  public async countWorkspacesOwnedByUser(userId: string): Promise<number> {
    const res = await this.query<{ cnt: string }>(
      'SELECT COUNT(*)::text AS cnt FROM workspaces WHERE owner_id = $1',
      [userId]
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  public async updateWorkspace(workspaceId: string, patch: Partial<Workspace>): Promise<Workspace | null> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (patch.name !== undefined) push('name', patch.name);
    if (patch.slug !== undefined) push('slug', patch.slug);
    if (patch.plan !== undefined) push('plan', patch.plan);
    if (patch.seatLimit !== undefined) push('seat_limit', patch.seatLimit);
    if (patch.brandProfile !== undefined) push('brand_profile', JSON.stringify(patch.brandProfile), '::jsonb');
    if (patch.apiKey !== undefined) push('api_key', patch.apiKey);
    push('updated_at', patch.updatedAt ?? new Date().toISOString(), '::timestamptz');
    vals.push(workspaceId);
    const res = await this.query(
      `UPDATE workspaces SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`,
      vals
    );
    return res.rows[0] ? mapWorkspace(res.rows[0]) : null;
  }

  public async deleteWorkspaceCascade(workspaceId: string): Promise<boolean> {
    const res = await this.query('DELETE FROM workspaces WHERE id = $1', [workspaceId]);
    return (res.rowCount ?? 0) > 0;
  }

  public async addWorkspaceMember(member: WorkspaceMember): Promise<WorkspaceMember> {
    const res = await this.query(
      `INSERT INTO workspace_members (id, workspace_id, user_id, role, created_at)
       VALUES ($1, $2, $3, $4, $5::timestamptz)
       RETURNING *`,
      [member.id, member.workspaceId, member.userId, member.role, member.createdAt]
    );
    return mapMember(res.rows[0]!);
  }

  public async findWorkspaceMember(workspaceId: string, userId: string): Promise<WorkspaceMember | null> {
    const res = await this.query(
      'SELECT * FROM workspace_members WHERE workspace_id = $1 AND user_id = $2 LIMIT 1',
      [workspaceId, userId]
    );
    return res.rows[0] ? mapMember(res.rows[0]) : null;
  }

  public async listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    const res = await this.query(
      'SELECT * FROM workspace_members WHERE workspace_id = $1 ORDER BY created_at ASC',
      [workspaceId]
    );
    return res.rows.map(mapMember);
  }

  public async countWorkspaceMembers(workspaceId: string): Promise<number> {
    const res = await this.query<{ cnt: string }>(
      'SELECT COUNT(*)::text AS cnt FROM workspace_members WHERE workspace_id = $1',
      [workspaceId]
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  public async updateWorkspaceMemberRole(
    workspaceId: string,
    memberId: string,
    role: WorkspaceRole
  ): Promise<WorkspaceMember | null> {
    const res = await this.query(
      `UPDATE workspace_members SET role = $1 WHERE workspace_id = $2 AND id = $3 RETURNING *`,
      [role, workspaceId, memberId]
    );
    return res.rows[0] ? mapMember(res.rows[0]) : null;
  }

  public async removeWorkspaceMember(workspaceId: string, memberId: string): Promise<boolean> {
    const res = await this.query(
      'DELETE FROM workspace_members WHERE workspace_id = $1 AND id = $2',
      [workspaceId, memberId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  public async upsertSubscription(sub: Subscription): Promise<Subscription> {
    const res = await this.query(
      `INSERT INTO subscriptions (
         id, workspace_id, plan, status, seat_limit, approval_workflow,
         webhook_url, current_period_start, current_period_end, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $9::timestamptz, $10::timestamptz, $11::timestamptz)
       ON CONFLICT (workspace_id) DO UPDATE SET
         plan = EXCLUDED.plan,
         status = EXCLUDED.status,
         seat_limit = EXCLUDED.seat_limit,
         approval_workflow = EXCLUDED.approval_workflow,
         webhook_url = EXCLUDED.webhook_url,
         current_period_start = EXCLUDED.current_period_start,
         current_period_end = EXCLUDED.current_period_end,
         updated_at = EXCLUDED.updated_at
       RETURNING *`,
      [
        sub.id,
        sub.workspaceId,
        sub.plan,
        sub.status,
        sub.seatLimit,
        sub.approvalWorkflow,
        sub.webhookUrl,
        sub.currentPeriodStart,
        sub.currentPeriodEnd,
        sub.createdAt,
        sub.updatedAt,
      ]
    );
    return mapSubscription(res.rows[0]!);
  }

  public async findSubscriptionByWorkspace(workspaceId: string): Promise<Subscription | null> {
    const res = await this.query('SELECT * FROM subscriptions WHERE workspace_id = $1 LIMIT 1', [
      workspaceId,
    ]);
    return res.rows[0] ? mapSubscription(res.rows[0]) : null;
  }

  public async getUsageCounter(workspaceId: string, periodMonth: string): Promise<UsageCounter | null> {
    const res = await this.query(
      'SELECT * FROM usage_counters WHERE workspace_id = $1 AND period_month = $2 LIMIT 1',
      [workspaceId, periodMonth]
    );
    return res.rows[0] ? mapUsage(res.rows[0]) : null;
  }

  public async incrementUsageCounter(
    workspaceId: string,
    periodMonth: string,
    delta: { postsScheduled?: number; aiGenerations?: number }
  ): Promise<UsageCounter> {
    const id = `uc_${crypto.randomUUID()}`;
    const res = await this.query(
      `INSERT INTO usage_counters (id, workspace_id, period_month, posts_scheduled, ai_generations, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (workspace_id, period_month) DO UPDATE SET
         posts_scheduled = usage_counters.posts_scheduled + EXCLUDED.posts_scheduled,
         ai_generations = usage_counters.ai_generations + EXCLUDED.ai_generations,
         updated_at = NOW()
       RETURNING *`,
      [id, workspaceId, periodMonth, delta.postsScheduled ?? 0, delta.aiGenerations ?? 0]
    );
    return mapUsage(res.rows[0]!);
  }

  public async createConnectedAccount(account: ConnectedAccount): Promise<ConnectedAccount> {
    const res = await this.query(
      `INSERT INTO connected_accounts (
         id, workspace_id, channel, mode, external_account_id, display_name,
         encrypted_access_token, encrypted_refresh_token, key_version, token_expires_at,
         status, metadata, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11, $12::jsonb, $13::timestamptz, $14::timestamptz)
       RETURNING *`,
      [
        account.id,
        account.workspaceId,
        account.channel,
        account.mode,
        account.externalAccountId,
        account.displayName,
        account.encryptedAccessToken,
        account.encryptedRefreshToken,
        account.keyVersion,
        account.tokenExpiresAt,
        account.status,
        JSON.stringify(account.metadata ?? {}),
        account.createdAt,
        account.updatedAt,
      ]
    );
    return mapConnectedAccount(res.rows[0]!);
  }

  public async findConnectedAccountById(
    workspaceId: string,
    accountId: string
  ): Promise<ConnectedAccount | null> {
    const res = await this.query(
      'SELECT * FROM connected_accounts WHERE workspace_id = $1 AND id = $2 LIMIT 1',
      [workspaceId, accountId]
    );
    return res.rows[0] ? mapConnectedAccount(res.rows[0]) : null;
  }

  public async listConnectedAccounts(workspaceId: string, channel?: ChannelId): Promise<ConnectedAccount[]> {
    const res = channel
      ? await this.query(
          'SELECT * FROM connected_accounts WHERE workspace_id = $1 AND channel = $2 ORDER BY created_at ASC',
          [workspaceId, channel]
        )
      : await this.query(
          'SELECT * FROM connected_accounts WHERE workspace_id = $1 ORDER BY created_at ASC',
          [workspaceId]
        );
    return res.rows.map(mapConnectedAccount);
  }

  public async countActiveConnectedAccounts(workspaceId: string): Promise<number> {
    const res = await this.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM connected_accounts WHERE workspace_id = $1 AND status <> 'REVOKED'`,
      [workspaceId]
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  public async updateConnectedAccount(
    workspaceId: string,
    accountId: string,
    patch: Partial<ConnectedAccount>
  ): Promise<ConnectedAccount | null> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (patch.mode !== undefined) push('mode', patch.mode);
    if (patch.externalAccountId !== undefined) push('external_account_id', patch.externalAccountId);
    if (patch.displayName !== undefined) push('display_name', patch.displayName);
    if (patch.encryptedAccessToken !== undefined) push('encrypted_access_token', patch.encryptedAccessToken);
    if (patch.encryptedRefreshToken !== undefined) push('encrypted_refresh_token', patch.encryptedRefreshToken);
    if (patch.keyVersion !== undefined) push('key_version', patch.keyVersion);
    if (patch.tokenExpiresAt !== undefined) push('token_expires_at', patch.tokenExpiresAt, '::timestamptz');
    if (patch.status !== undefined) push('status', patch.status);
    if (patch.metadata !== undefined) push('metadata', JSON.stringify(patch.metadata), '::jsonb');
    push('updated_at', patch.updatedAt ?? new Date().toISOString(), '::timestamptz');
    vals.push(workspaceId, accountId);
    const res = await this.query(
      `UPDATE connected_accounts SET ${sets.join(', ')} WHERE workspace_id = $${vals.length - 1} AND id = $${vals.length} RETURNING *`,
      vals
    );
    return res.rows[0] ? mapConnectedAccount(res.rows[0]) : null;
  }

  public async deleteConnectedAccount(workspaceId: string, accountId: string): Promise<boolean> {
    const res = await this.query(
      'DELETE FROM connected_accounts WHERE workspace_id = $1 AND id = $2',
      [workspaceId, accountId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  public async createPost(post: Post): Promise<Post> {
    const ext = post as Post & { tone?: string; policyMode?: string; mediaAssetIds?: string[] };
    const res = await this.query(
      `INSERT INTO posts (
         id, workspace_id, created_by, approved_by, approved_at, rejection_reason,
         title, base_content, media_urls, status, scheduled_at, timezone,
         source, source_url, tone, policy_mode, media_asset_ids, created_at, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5::timestamptz, $6,
         $7, $8, $9::jsonb, $10, $11::timestamptz, $12,
         $13, $14, $15, $16, $17::jsonb, $18::timestamptz, $19::timestamptz
       )
       RETURNING *`,
      [
        post.id,
        post.workspaceId,
        post.createdBy,
        post.approvedBy,
        post.approvedAt,
        post.rejectionReason,
        post.title,
        post.baseContent,
        JSON.stringify(post.mediaUrls ?? []),
        post.status,
        post.scheduledAt,
        post.timezone,
        post.source ?? null,
        post.sourceUrl ?? null,
        ext.tone ?? null,
        ext.policyMode ?? null,
        JSON.stringify(ext.mediaAssetIds ?? []),
        post.createdAt,
        post.updatedAt,
      ]
    );
    return mapPost(res.rows[0]!);
  }

  public async findPostById(workspaceId: string, postId: string): Promise<Post | null> {
    const res = await this.query('SELECT * FROM posts WHERE workspace_id = $1 AND id = $2 LIMIT 1', [
      workspaceId,
      postId,
    ]);
    return res.rows[0] ? mapPost(res.rows[0]) : null;
  }

  public async listPosts(workspaceId: string): Promise<Post[]> {
    const res = await this.query(
      'SELECT * FROM posts WHERE workspace_id = $1 ORDER BY created_at DESC',
      [workspaceId]
    );
    return res.rows.map(mapPost);
  }

  public async updatePost(workspaceId: string, postId: string, patch: Partial<Post>): Promise<Post | null> {
    const ext = patch as Partial<Post> & { tone?: string; policyMode?: string; mediaAssetIds?: string[] };
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (patch.approvedBy !== undefined) push('approved_by', patch.approvedBy);
    if (patch.approvedAt !== undefined) push('approved_at', patch.approvedAt, '::timestamptz');
    if (patch.rejectionReason !== undefined) push('rejection_reason', patch.rejectionReason);
    if (patch.title !== undefined) push('title', patch.title);
    if (patch.baseContent !== undefined) push('base_content', patch.baseContent);
    if (patch.mediaUrls !== undefined) push('media_urls', JSON.stringify(patch.mediaUrls), '::jsonb');
    if (patch.status !== undefined) push('status', patch.status);
    if (patch.scheduledAt !== undefined) push('scheduled_at', patch.scheduledAt, '::timestamptz');
    if (patch.timezone !== undefined) push('timezone', patch.timezone);
    if (patch.source !== undefined) push('source', patch.source);
    if (patch.sourceUrl !== undefined) push('source_url', patch.sourceUrl);
    if (ext.tone !== undefined) push('tone', ext.tone);
    if (ext.policyMode !== undefined) push('policy_mode', ext.policyMode);
    if (ext.mediaAssetIds !== undefined) push('media_asset_ids', JSON.stringify(ext.mediaAssetIds), '::jsonb');
    push('updated_at', patch.updatedAt ?? new Date().toISOString(), '::timestamptz');
    vals.push(workspaceId, postId);
    const res = await this.query(
      `UPDATE posts SET ${sets.join(', ')} WHERE workspace_id = $${vals.length - 1} AND id = $${vals.length} RETURNING *`,
      vals
    );
    return res.rows[0] ? mapPost(res.rows[0]) : null;
  }

  public async deletePost(workspaceId: string, postId: string): Promise<boolean> {
    const res = await this.query('DELETE FROM posts WHERE workspace_id = $1 AND id = $2', [
      workspaceId,
      postId,
    ]);
    return (res.rowCount ?? 0) > 0;
  }

  public async createChannelVariant(variant: ChannelVariant): Promise<ChannelVariant> {
    const res = await this.query(
      `INSERT INTO channel_variants (
         id, workspace_id, post_id, channel, account_id, caption, hashtags,
         media_items, first_comment, platform_options, status, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10::jsonb, $11, $12::timestamptz, $13::timestamptz)
       RETURNING *`,
      [
        variant.id,
        variant.workspaceId,
        variant.postId,
        variant.channel,
        variant.accountId,
        variant.caption,
        JSON.stringify(variant.hashtags ?? []),
        JSON.stringify(variant.mediaItems ?? []),
        variant.firstComment,
        JSON.stringify(variant.platformOptions ?? {}),
        variant.status,
        variant.createdAt,
        variant.updatedAt,
      ]
    );
    return mapVariant(res.rows[0]!);
  }

  public async findChannelVariantById(
    workspaceId: string,
    variantId: string
  ): Promise<ChannelVariant | null> {
    const res = await this.query(
      'SELECT * FROM channel_variants WHERE workspace_id = $1 AND id = $2 LIMIT 1',
      [workspaceId, variantId]
    );
    return res.rows[0] ? mapVariant(res.rows[0]) : null;
  }

  public async listChannelVariantsByPost(workspaceId: string, postId: string): Promise<ChannelVariant[]> {
    const res = await this.query(
      'SELECT * FROM channel_variants WHERE workspace_id = $1 AND post_id = $2 ORDER BY created_at ASC',
      [workspaceId, postId]
    );
    return res.rows.map(mapVariant);
  }

  public async updateChannelVariant(
    workspaceId: string,
    variantId: string,
    patch: Partial<ChannelVariant>
  ): Promise<ChannelVariant | null> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (patch.accountId !== undefined) push('account_id', patch.accountId);
    if (patch.caption !== undefined) push('caption', patch.caption);
    if (patch.hashtags !== undefined) push('hashtags', JSON.stringify(patch.hashtags), '::jsonb');
    if (patch.mediaItems !== undefined) push('media_items', JSON.stringify(patch.mediaItems), '::jsonb');
    if (patch.firstComment !== undefined) push('first_comment', patch.firstComment);
    if (patch.platformOptions !== undefined)
      push('platform_options', JSON.stringify(patch.platformOptions), '::jsonb');
    if (patch.status !== undefined) push('status', patch.status);
    push('updated_at', patch.updatedAt ?? new Date().toISOString(), '::timestamptz');
    vals.push(workspaceId, variantId);
    const res = await this.query(
      `UPDATE channel_variants SET ${sets.join(', ')} WHERE workspace_id = $${vals.length - 1} AND id = $${vals.length} RETURNING *`,
      vals
    );
    return res.rows[0] ? mapVariant(res.rows[0]) : null;
  }

  public async createPublishJob(job: PublishJob): Promise<PublishJob> {
    const res = await this.query(
      `INSERT INTO publish_jobs (
         id, workspace_id, post_id, variant_id, account_id, channel, idempotency_key,
         status, scheduled_at, attempts, max_attempts, next_retry_at, locked_by, locked_at,
         last_error_code, last_error_message, external_post_id, external_url, metadata, created_at, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9::timestamptz, $10, $11, $12::timestamptz, $13, $14::timestamptz,
         $15, $16, $17, $18, $19::jsonb, $20::timestamptz, $21::timestamptz
       )
       RETURNING *`,
      [
        job.id,
        job.workspaceId,
        job.postId,
        job.variantId,
        job.accountId,
        job.channel,
        job.idempotencyKey,
        job.status,
        job.scheduledAt,
        job.attempts,
        job.maxAttempts,
        job.nextRetryAt,
        job.lockedBy,
        job.lockedAt,
        job.lastErrorCode,
        job.lastErrorMessage,
        job.externalPostId,
        job.externalUrl,
        JSON.stringify(job.metadata ?? {}),
        job.createdAt,
        job.updatedAt,
      ]
    );
    return mapPublishJob(res.rows[0]!);
  }

  public async findPublishJobById(workspaceId: string, jobId: string): Promise<PublishJob | null> {
    const res = await this.query(
      'SELECT * FROM publish_jobs WHERE workspace_id = $1 AND id = $2 LIMIT 1',
      [workspaceId, jobId]
    );
    return res.rows[0] ? mapPublishJob(res.rows[0]) : null;
  }

  public async findPublishJobByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<PublishJob | null> {
    const res = await this.query(
      'SELECT * FROM publish_jobs WHERE workspace_id = $1 AND idempotency_key = $2 LIMIT 1',
      [workspaceId, idempotencyKey]
    );
    return res.rows[0] ? mapPublishJob(res.rows[0]) : null;
  }

  public async listPublishJobsByIdempotencyPrefix(
    workspaceId: string,
    prefix: string
  ): Promise<PublishJob[]> {
    const res = await this.query(
      'SELECT * FROM publish_jobs WHERE workspace_id = $1 AND idempotency_key LIKE $2 ORDER BY scheduled_at ASC',
      [workspaceId, `${prefix}%`]
    );
    return res.rows.map(mapPublishJob);
  }

  public async listPublishJobsByPost(workspaceId: string, postId: string): Promise<PublishJob[]> {
    const res = await this.query(
      'SELECT * FROM publish_jobs WHERE workspace_id = $1 AND post_id = $2 ORDER BY scheduled_at ASC',
      [workspaceId, postId]
    );
    return res.rows.map(mapPublishJob);
  }

  public async listPublishJobs(workspaceId: string, status?: PublishJobStatus): Promise<PublishJob[]> {
    const res = status
      ? await this.query(
          'SELECT * FROM publish_jobs WHERE workspace_id = $1 AND status = $2 ORDER BY scheduled_at ASC',
          [workspaceId, status]
        )
      : await this.query(
          'SELECT * FROM publish_jobs WHERE workspace_id = $1 ORDER BY scheduled_at ASC',
          [workspaceId]
        );
    return res.rows.map(mapPublishJob);
  }

  public async updatePublishJob(
    workspaceId: string,
    jobId: string,
    patch: Partial<PublishJob>
  ): Promise<PublishJob | null> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (patch.status !== undefined) push('status', patch.status);
    if (patch.scheduledAt !== undefined) push('scheduled_at', patch.scheduledAt, '::timestamptz');
    if (patch.attempts !== undefined) push('attempts', patch.attempts);
    if (patch.maxAttempts !== undefined) push('max_attempts', patch.maxAttempts);
    if (patch.nextRetryAt !== undefined) push('next_retry_at', patch.nextRetryAt, '::timestamptz');
    if (patch.lockedBy !== undefined) push('locked_by', patch.lockedBy);
    if (patch.lockedAt !== undefined) push('locked_at', patch.lockedAt, '::timestamptz');
    if (patch.lastErrorCode !== undefined) push('last_error_code', patch.lastErrorCode);
    if (patch.lastErrorMessage !== undefined) push('last_error_message', patch.lastErrorMessage);
    if (patch.externalPostId !== undefined) push('external_post_id', patch.externalPostId);
    if (patch.externalUrl !== undefined) push('external_url', patch.externalUrl);
    if (patch.metadata !== undefined) push('metadata', JSON.stringify(patch.metadata), '::jsonb');
    push('updated_at', patch.updatedAt ?? new Date().toISOString(), '::timestamptz');
    vals.push(workspaceId, jobId);
    const res = await this.query(
      `UPDATE publish_jobs SET ${sets.join(', ')} WHERE workspace_id = $${vals.length - 1} AND id = $${vals.length} RETURNING *`,
      vals
    );
    return res.rows[0] ? mapPublishJob(res.rows[0]) : null;
  }

  public async claimNextDueJobs(
    nowIso: string,
    workerId: string,
    limit: number,
    workspaceId?: string
  ): Promise<PublishJob[]> {
    return this.runInTransaction(async () => {
      const wsFilter = workspaceId ? 'AND workspace_id = $4' : '';
      const params: unknown[] = [nowIso, workerId, limit];
      if (workspaceId) params.push(workspaceId);
      const res = await this.query(
        `WITH candidate AS (
           SELECT id FROM publish_jobs
           WHERE status IN ('QUEUED', 'RETRYING')
             AND locked_by IS NULL
             AND (
               (status = 'RETRYING' AND next_retry_at IS NOT NULL AND next_retry_at <= $1::timestamptz)
               OR (status <> 'RETRYING' AND scheduled_at <= $1::timestamptz)
               OR (status = 'RETRYING' AND next_retry_at IS NULL AND scheduled_at <= $1::timestamptz)
             )
             ${wsFilter}
           ORDER BY scheduled_at ASC
           LIMIT $3
           FOR UPDATE SKIP LOCKED
         )
         UPDATE publish_jobs j
         SET status = 'RUNNING',
             locked_by = $2,
             locked_at = $1::timestamptz,
             attempts = j.attempts + 1,
             updated_at = $1::timestamptz
         FROM candidate c
         WHERE j.id = c.id
         RETURNING j.*`,
        params
      );
      return res.rows.map(mapPublishJob);
    });
  }

  public async createPublishLog(log: PublishLog): Promise<PublishLog> {
    const res = await this.query(
      `INSERT INTO publish_logs (
         id, workspace_id, job_id, post_id, channel, attempt, level,
         event, http_status, error_code, message, sanitized_payload, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::timestamptz)
       RETURNING *`,
      [
        log.id,
        log.workspaceId,
        log.jobId,
        log.postId,
        log.channel,
        log.attempt,
        log.level,
        log.event,
        log.httpStatus,
        log.errorCode,
        log.message,
        JSON.stringify(log.sanitizedPayload ?? {}),
        log.createdAt,
      ]
    );
    return mapPublishLog(res.rows[0]!);
  }

  public async listPublishLogsByJob(workspaceId: string, jobId: string): Promise<PublishLog[]> {
    const res = await this.query(
      'SELECT * FROM publish_logs WHERE workspace_id = $1 AND job_id = $2 ORDER BY created_at ASC',
      [workspaceId, jobId]
    );
    return res.rows.map(mapPublishLog);
  }

  public async listPublishLogsByPost(workspaceId: string, postId: string): Promise<PublishLog[]> {
    const res = await this.query(
      'SELECT * FROM publish_logs WHERE workspace_id = $1 AND post_id = $2 ORDER BY created_at ASC',
      [workspaceId, postId]
    );
    return res.rows.map(mapPublishLog);
  }

  public async listPublishLogs(workspaceId: string): Promise<PublishLog[]> {
    const res = await this.query(
      'SELECT * FROM publish_logs WHERE workspace_id = $1 ORDER BY created_at DESC',
      [workspaceId]
    );
    return res.rows.map(mapPublishLog);
  }

  public async createCustomDestination(dest: CustomDestination): Promise<CustomDestination> {
    const res = await this.query(
      `INSERT INTO custom_destinations (
         id, workspace_id, name, target_url, http_method, auth_type, auth_header,
         auth_secret, payload_format, custom_headers, status, last_tested_at, last_status,
         last_error, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12::timestamptz, $13, $14, $15::timestamptz, $16::timestamptz)
       RETURNING *`,
      [
        dest.id,
        dest.workspaceId,
        dest.name,
        dest.targetUrl,
        dest.httpMethod,
        dest.authType,
        dest.authHeader ?? null,
        dest.authSecret ?? null,
        dest.payloadFormat,
        JSON.stringify(dest.customHeaders ?? {}),
        dest.status,
        dest.lastTestedAt ?? null,
        dest.lastStatus ?? null,
        dest.lastError ?? null,
        dest.createdAt,
        dest.updatedAt,
      ]
    );
    return mapDestination(res.rows[0]!);
  }

  public async findCustomDestinationById(
    workspaceId: string,
    id: string
  ): Promise<CustomDestination | null> {
    const res = await this.query(
      'SELECT * FROM custom_destinations WHERE workspace_id = $1 AND id = $2 LIMIT 1',
      [workspaceId, id]
    );
    return res.rows[0] ? mapDestination(res.rows[0]) : null;
  }

  public async listCustomDestinations(workspaceId: string): Promise<CustomDestination[]> {
    const res = await this.query(
      'SELECT * FROM custom_destinations WHERE workspace_id = $1 ORDER BY created_at DESC',
      [workspaceId]
    );
    return res.rows.map(mapDestination);
  }

  public async updateCustomDestination(
    workspaceId: string,
    id: string,
    patch: Partial<CustomDestination>
  ): Promise<CustomDestination | null> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (patch.name !== undefined) push('name', patch.name);
    if (patch.targetUrl !== undefined) push('target_url', patch.targetUrl);
    if (patch.httpMethod !== undefined) push('http_method', patch.httpMethod);
    if (patch.authType !== undefined) push('auth_type', patch.authType);
    if (patch.authHeader !== undefined) push('auth_header', patch.authHeader);
    if (patch.authSecret !== undefined) push('auth_secret', patch.authSecret);
    if (patch.payloadFormat !== undefined) push('payload_format', patch.payloadFormat);
    if (patch.customHeaders !== undefined)
      push('custom_headers', JSON.stringify(patch.customHeaders), '::jsonb');
    if (patch.status !== undefined) push('status', patch.status);
    if (patch.lastTestedAt !== undefined) push('last_tested_at', patch.lastTestedAt, '::timestamptz');
    if (patch.lastStatus !== undefined) push('last_status', patch.lastStatus);
    if (patch.lastError !== undefined) push('last_error', patch.lastError);
    push('updated_at', patch.updatedAt ?? new Date().toISOString(), '::timestamptz');
    vals.push(workspaceId, id);
    const res = await this.query(
      `UPDATE custom_destinations SET ${sets.join(', ')} WHERE workspace_id = $${vals.length - 1} AND id = $${vals.length} RETURNING *`,
      vals
    );
    return res.rows[0] ? mapDestination(res.rows[0]) : null;
  }

  public async deleteCustomDestination(workspaceId: string, id: string): Promise<boolean> {
    const res = await this.query(
      'DELETE FROM custom_destinations WHERE workspace_id = $1 AND id = $2',
      [workspaceId, id]
    );
    return (res.rowCount ?? 0) > 0;
  }

  public async createGeneratedApp(app: GeneratedAppRecord): Promise<GeneratedAppRecord> {
    const res = await this.query(
      `INSERT INTO generated_apps (
         id, workspace_id, title, slug, industry, spec, html_source, react_source, css_source, status, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11::timestamptz)
       RETURNING *`,
      [
        app.id,
        app.workspaceId,
        app.title,
        app.slug,
        app.industry,
        JSON.stringify(app.spec ?? {}),
        app.htmlSource,
        app.reactSource,
        app.cssSource,
        app.status,
        app.createdAt,
      ]
    );
    return mapGeneratedApp(res.rows[0]!);
  }

  public async listGeneratedApps(workspaceId: string): Promise<GeneratedAppRecord[]> {
    const res = await this.query(
      'SELECT * FROM generated_apps WHERE workspace_id = $1 ORDER BY created_at DESC',
      [workspaceId]
    );
    return res.rows.map(mapGeneratedApp);
  }

  public async findGeneratedAppById(
    workspaceId: string,
    id: string
  ): Promise<GeneratedAppRecord | null> {
    const res = await this.query(
      'SELECT * FROM generated_apps WHERE workspace_id = $1 AND id = $2 LIMIT 1',
      [workspaceId, id]
    );
    return res.rows[0] ? mapGeneratedApp(res.rows[0]) : null;
  }

  public async deleteGeneratedApp(workspaceId: string, id: string): Promise<boolean> {
    const res = await this.query(
      'DELETE FROM generated_apps WHERE workspace_id = $1 AND id = $2',
      [workspaceId, id]
    );
    return (res.rowCount ?? 0) > 0;
  }

  public async createBillingOrder(order: BillingOrderRecord): Promise<BillingOrderRecord> {
    const res = await this.query(
      `INSERT INTO billing_orders (
         id, workspace_id, user_id, plan_tier, billing_cycle, amount_vnd,
         order_code, status, activation_code, paid_at, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz, $12::timestamptz)
       RETURNING *`,
      [
        order.id,
        order.workspaceId,
        order.userId,
        order.planTier,
        order.billingCycle,
        order.amountVnd,
        order.orderCode,
        order.status,
        order.activationCode,
        order.paidAt,
        order.createdAt,
        order.updatedAt,
      ]
    );
    return mapBillingOrder(res.rows[0]!);
  }

  public async findBillingOrderByCode(
    workspaceId: string,
    orderCode: string
  ): Promise<BillingOrderRecord | null> {
    const res = await this.query(
      'SELECT * FROM billing_orders WHERE workspace_id = $1 AND order_code = $2 LIMIT 1',
      [workspaceId, orderCode]
    );
    return res.rows[0] ? mapBillingOrder(res.rows[0]) : null;
  }

  public async updateBillingOrder(
    workspaceId: string,
    id: string,
    patch: Partial<BillingOrderRecord>
  ): Promise<BillingOrderRecord | null> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (patch.status !== undefined) push('status', patch.status);
    if (patch.activationCode !== undefined) push('activation_code', patch.activationCode);
    if (patch.paidAt !== undefined) push('paid_at', patch.paidAt, '::timestamptz');
    push('updated_at', patch.updatedAt ?? new Date().toISOString(), '::timestamptz');
    vals.push(workspaceId, id);
    const res = await this.query(
      `UPDATE billing_orders SET ${sets.join(', ')} WHERE workspace_id = $${vals.length - 1} AND id = $${vals.length} RETURNING *`,
      vals
    );
    return res.rows[0] ? mapBillingOrder(res.rows[0]) : null;
  }

  public async findCopilotSubscriptionByUser(
    userId: string
  ): Promise<CopilotSubscriptionRecord | null> {
    const res = await this.query(
      'SELECT * FROM copilot_subscriptions WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    return res.rows[0] ? mapCopilotSubscription(res.rows[0]) : null;
  }

  public async upsertCopilotSubscription(
    sub: CopilotSubscriptionRecord
  ): Promise<CopilotSubscriptionRecord> {
    const res = await this.query(
      `INSERT INTO copilot_subscriptions (
         id, user_id, workspace_id, tier, billing_cycle, free_runs_used,
         pro_activated_at, pro_expires_at, activation_method, order_code, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8::timestamptz, $9, $10, $11::timestamptz)
       ON CONFLICT (user_id) DO UPDATE SET
         workspace_id = EXCLUDED.workspace_id,
         tier = EXCLUDED.tier,
         billing_cycle = EXCLUDED.billing_cycle,
         free_runs_used = EXCLUDED.free_runs_used,
         pro_activated_at = EXCLUDED.pro_activated_at,
         pro_expires_at = EXCLUDED.pro_expires_at,
         activation_method = EXCLUDED.activation_method,
         order_code = EXCLUDED.order_code,
         updated_at = EXCLUDED.updated_at
       RETURNING *`,
      [
        sub.id,
        sub.userId,
        sub.workspaceId,
        sub.tier,
        sub.billingCycle,
        sub.freeRunsUsed,
        sub.proActivatedAt,
        sub.proExpiresAt,
        sub.activationMethod,
        sub.orderCode,
        sub.updatedAt,
      ]
    );
    return mapCopilotSubscription(res.rows[0]!);
  }

  public async consumeOAuthNonce(nonce: string, expiresAtIso: string): Promise<boolean> {
    await this.query('DELETE FROM oauth_consumed_nonces WHERE expires_at <= NOW()');
    const res = await this.query(
      `INSERT INTO oauth_consumed_nonces (nonce, expires_at)
       VALUES ($1, $2::timestamptz)
       ON CONFLICT (nonce) DO NOTHING
       RETURNING nonce`,
      [nonce, expiresAtIso]
    );
    return (res.rowCount ?? 0) > 0;
  }
}
