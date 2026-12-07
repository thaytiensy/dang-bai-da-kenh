import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  CHANNEL_IDS,
  CHANNEL_LABELS,
  ChannelId,
  ChannelVariant,
  ConnectedAccount,
  PLAN_LIMITS,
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
  CustomDestination,
  GeneratedAppRecord,
  BillingOrderRecord,
  CopilotSubscriptionRecord,
  OAuthConsumedNonceRecord,
  ProductRecord,
  CampaignRecord,
  ShortLinkRecord,
  ShortLinkClickRecord,
  LandingPageRecord,
  PostAnalyticsRecord,
  buildOAuthCallbackPath,
} from '../types/backend';
import { CryptoVault } from '../security/crypto-vault';

export interface DatabaseState {
  users: User[];
  workspaces: Workspace[];
  workspaceMembers: WorkspaceMember[];
  subscriptions: Subscription[];
  usageCounters: UsageCounter[];
  connectedAccounts: ConnectedAccount[];
  posts: Post[];
  channelVariants: ChannelVariant[];
  publishJobs: PublishJob[];
  publishLogs: PublishLog[];
  customDestinations: CustomDestination[];
  generatedApps: GeneratedAppRecord[];
  billingOrders: BillingOrderRecord[];
  copilotSubscriptions: CopilotSubscriptionRecord[];
  oauthConsumedNonces: OAuthConsumedNonceRecord[];
  products: ProductRecord[];
  campaigns: CampaignRecord[];
  shortLinks: ShortLinkRecord[];
  shortLinkClicks: ShortLinkClickRecord[];
  landingPages: LandingPageRecord[];
  postAnalytics: PostAnalyticsRecord[];
}

function emptyState(): DatabaseState {
  return {
    users: [],
    workspaces: [],
    workspaceMembers: [],
    subscriptions: [],
    usageCounters: [],
    connectedAccounts: [],
    posts: [],
    channelVariants: [],
    publishJobs: [],
    publishLogs: [],
    customDestinations: [],
    generatedApps: [],
    billingOrders: [],
    copilotSubscriptions: [],
    oauthConsumedNonces: [],
    products: [],
    campaigns: [],
    shortLinks: [],
    shortLinkClicks: [],
    landingPages: [],
    postAnalytics: [],
  };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export interface Repository {
  runInTransaction<T>(fn: () => Promise<T>): Promise<T>;

  createUser(user: User): Promise<User>;
  findUserById(userId: string): Promise<User | null>;
  findUserByEmail(email: string): Promise<User | null>;

  createWorkspace(workspace: Workspace): Promise<Workspace>;
  findWorkspaceById(workspaceId: string): Promise<Workspace | null>;
  listWorkspacesForUser(userId: string): Promise<Workspace[]>;
  countWorkspacesOwnedByUser(userId: string): Promise<number>;
  updateWorkspace(workspaceId: string, patch: Partial<Workspace>): Promise<Workspace | null>;

  addWorkspaceMember(member: WorkspaceMember): Promise<WorkspaceMember>;
  findWorkspaceMember(workspaceId: string, userId: string): Promise<WorkspaceMember | null>;
  listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]>;
  countWorkspaceMembers(workspaceId: string): Promise<number>;

  upsertSubscription(sub: Subscription): Promise<Subscription>;
  findSubscriptionByWorkspace(workspaceId: string): Promise<Subscription | null>;

  getUsageCounter(workspaceId: string, periodMonth: string): Promise<UsageCounter | null>;
  incrementUsageCounter(
    workspaceId: string,
    periodMonth: string,
    delta: { postsScheduled?: number; aiGenerations?: number }
  ): Promise<UsageCounter>;

  createConnectedAccount(account: ConnectedAccount): Promise<ConnectedAccount>;
  findConnectedAccountById(workspaceId: string, accountId: string): Promise<ConnectedAccount | null>;
  listConnectedAccounts(workspaceId: string, channel?: ChannelId): Promise<ConnectedAccount[]>;
  countActiveConnectedAccounts(workspaceId: string): Promise<number>;
  updateConnectedAccount(
    workspaceId: string,
    accountId: string,
    patch: Partial<ConnectedAccount>
  ): Promise<ConnectedAccount | null>;

  createPost(post: Post): Promise<Post>;
  findPostById(workspaceId: string, postId: string): Promise<Post | null>;
  listPosts(workspaceId: string): Promise<Post[]>;
  updatePost(workspaceId: string, postId: string, patch: Partial<Post>): Promise<Post | null>;

  createChannelVariant(variant: ChannelVariant): Promise<ChannelVariant>;
  findChannelVariantById(workspaceId: string, variantId: string): Promise<ChannelVariant | null>;
  listChannelVariantsByPost(workspaceId: string, postId: string): Promise<ChannelVariant[]>;
  updateChannelVariant(
    workspaceId: string,
    variantId: string,
    patch: Partial<ChannelVariant>
  ): Promise<ChannelVariant | null>;

  createPublishJob(job: PublishJob): Promise<PublishJob>;
  findPublishJobById(workspaceId: string, jobId: string): Promise<PublishJob | null>;
  findPublishJobByIdempotencyKey(workspaceId: string, idempotencyKey: string): Promise<PublishJob | null>;
  listPublishJobsByIdempotencyPrefix(workspaceId: string, prefix: string): Promise<PublishJob[]>;
  listPublishJobsByPost(workspaceId: string, postId: string): Promise<PublishJob[]>;
  listPublishJobs(workspaceId: string, status?: PublishJobStatus): Promise<PublishJob[]>;
  updatePublishJob(workspaceId: string, jobId: string, patch: Partial<PublishJob>): Promise<PublishJob | null>;
  claimNextDueJobs(nowIso: string, workerId: string, limit: number, workspaceId?: string): Promise<PublishJob[]>;

  createPublishLog(log: PublishLog): Promise<PublishLog>;
  listPublishLogsByJob(workspaceId: string, jobId: string): Promise<PublishLog[]>;
  listPublishLogsByPost(workspaceId: string, postId: string): Promise<PublishLog[]>;
  listPublishLogs(workspaceId: string): Promise<PublishLog[]>;

  createCustomDestination(dest: CustomDestination): Promise<CustomDestination>;
  findCustomDestinationById(workspaceId: string, id: string): Promise<CustomDestination | null>;
  listCustomDestinations(workspaceId: string): Promise<CustomDestination[]>;
  updateCustomDestination(workspaceId: string, id: string, patch: Partial<CustomDestination>): Promise<CustomDestination | null>;
  deleteCustomDestination(workspaceId: string, id: string): Promise<boolean>;

  createGeneratedApp(app: GeneratedAppRecord): Promise<GeneratedAppRecord>;
  listGeneratedApps(workspaceId: string): Promise<GeneratedAppRecord[]>;
  findGeneratedAppById(workspaceId: string, id: string): Promise<GeneratedAppRecord | null>;
  deleteGeneratedApp(workspaceId: string, id: string): Promise<boolean>;

  createBillingOrder(order: BillingOrderRecord): Promise<BillingOrderRecord>;
  findBillingOrderByCode(workspaceId: string, orderCode: string): Promise<BillingOrderRecord | null>;
  updateBillingOrder(
    workspaceId: string,
    id: string,
    patch: Partial<BillingOrderRecord>
  ): Promise<BillingOrderRecord | null>;

  findCopilotSubscriptionByUser(userId: string): Promise<CopilotSubscriptionRecord | null>;
  upsertCopilotSubscription(sub: CopilotSubscriptionRecord): Promise<CopilotSubscriptionRecord>;

  consumeOAuthNonce(nonce: string, expiresAtIso: string): Promise<boolean>;

  createProduct(product: ProductRecord): Promise<ProductRecord>;
  listProducts(workspaceId: string): Promise<ProductRecord[]>;
  findProductById(workspaceId: string, id: string): Promise<ProductRecord | null>;
  updateProduct(workspaceId: string, id: string, patch: Partial<ProductRecord>): Promise<ProductRecord | null>;
  deleteProduct(workspaceId: string, id: string): Promise<boolean>;

  createCampaign(campaign: CampaignRecord): Promise<CampaignRecord>;
  listCampaigns(workspaceId: string): Promise<CampaignRecord[]>;
  findCampaignById(workspaceId: string, id: string): Promise<CampaignRecord | null>;
  updateCampaign(workspaceId: string, id: string, patch: Partial<CampaignRecord>): Promise<CampaignRecord | null>;
  deleteCampaign(workspaceId: string, id: string): Promise<boolean>;

  createShortLink(link: ShortLinkRecord): Promise<ShortLinkRecord>;
  listShortLinks(workspaceId: string): Promise<ShortLinkRecord[]>;
  findShortLinkByCode(code: string): Promise<ShortLinkRecord | null>;
  recordShortLinkClick(click: ShortLinkClickRecord): Promise<ShortLinkRecord | null>;
  listShortLinkClicks(workspaceId: string, shortLinkId?: string): Promise<ShortLinkClickRecord[]>;
  deleteShortLink(workspaceId: string, id: string): Promise<boolean>;

  createLandingPage(page: LandingPageRecord): Promise<LandingPageRecord>;
  listLandingPages(workspaceId: string): Promise<LandingPageRecord[]>;
  findLandingPageById(workspaceId: string, id: string): Promise<LandingPageRecord | null>;
  findLandingPageBySlug(slug: string): Promise<LandingPageRecord | null>;
  updateLandingPage(workspaceId: string, id: string, patch: Partial<LandingPageRecord>): Promise<LandingPageRecord | null>;
  incrementLandingPageCounter(slug: string, field: 'views' | 'ctaClicks'): Promise<void>;
  deleteLandingPage(workspaceId: string, id: string): Promise<boolean>;

  upsertPostAnalytics(item: PostAnalyticsRecord): Promise<PostAnalyticsRecord>;
  listPostAnalytics(workspaceId: string, postId?: string): Promise<PostAnalyticsRecord[]>;
};

export interface LocalStoreRepositoryOptions {
  filePath?: string;
}

export class LocalStoreRepository implements Repository {
  protected state: DatabaseState = emptyState();
  private readonly filePath?: string;
  private loaded = false;
  private txChain: Promise<void> = Promise.resolve();
  protected inTx = false;

  constructor(options: LocalStoreRepositoryOptions = {}) {
    this.filePath = options.filePath;
  }

  protected async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    if (!this.filePath) return;

    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      this.state = {
        users: parsed.users ?? [],
        workspaces: parsed.workspaces ?? [],
        workspaceMembers: parsed.workspaceMembers ?? [],
        subscriptions: parsed.subscriptions ?? [],
        usageCounters: parsed.usageCounters ?? [],
        connectedAccounts: parsed.connectedAccounts ?? [],
        posts: parsed.posts ?? [],
        channelVariants: parsed.channelVariants ?? [],
        publishJobs: parsed.publishJobs ?? [],
        publishLogs: parsed.publishLogs ?? [],
        customDestinations: parsed.customDestinations ?? [],
        generatedApps: parsed.generatedApps ?? [],
        billingOrders: parsed.billingOrders ?? [],
        copilotSubscriptions: parsed.copilotSubscriptions ?? [],
        oauthConsumedNonces: parsed.oauthConsumedNonces ?? [],
        products: parsed.products ?? [],
        campaigns: parsed.campaigns ?? [],
        shortLinks: parsed.shortLinks ?? [],
        shortLinkClicks: parsed.shortLinkClicks ?? [],
        landingPages: parsed.landingPages ?? [],
        postAnalytics: parsed.postAnalytics ?? [],
      };
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        throw err;
      }
    }
  }

  protected async persist(): Promise<void> {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tempFile = `${this.filePath}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(this.state, null, 2), 'utf8');
    await fs.rename(tempFile, this.filePath);
  }

  public async runInTransaction<T>(fn: () => Promise<T>): Promise<T> {
    if (this.inTx) {
      return fn();
    }

    let release!: () => void;
    const prev = this.txChain;
    this.txChain = new Promise<void>((resolve) => {
      release = resolve;
    });

    await prev;
    this.inTx = true;
    const snapshot = clone(this.state);
    try {
      await this.ensureLoaded();
      const result = await fn();
      await this.persist();
      return result;
    } catch (err) {
      this.state = snapshot;
      throw err;
    } finally {
      this.inTx = false;
      release();
    }
  }

  public async createUser(user: User): Promise<User> {
    await this.ensureLoaded();
    const record = clone(user);
    this.state.users.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findUserById(userId: string): Promise<User | null> {
    await this.ensureLoaded();
    const found = this.state.users.find((u) => u.id === userId);
    return found ? clone(found) : null;
  }

  public async findUserByEmail(email: string): Promise<User | null> {
    await this.ensureLoaded();
    const norm = email.trim().toLowerCase();
    const found = this.state.users.find((u) => u.email.toLowerCase() === norm);
    return found ? clone(found) : null;
  }

  public async createWorkspace(workspace: Workspace): Promise<Workspace> {
    await this.ensureLoaded();
    const record = clone(workspace);
    this.state.workspaces.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findWorkspaceById(workspaceId: string): Promise<Workspace | null> {
    await this.ensureLoaded();
    const found = this.state.workspaces.find((w) => w.id === workspaceId);
    return found ? clone(found) : null;
  }

  public async listWorkspacesForUser(userId: string): Promise<Workspace[]> {
    await this.ensureLoaded();
    const memberWsIds = new Set(
      this.state.workspaceMembers.filter((m) => m.userId === userId).map((m) => m.workspaceId)
    );
    return this.state.workspaces.filter((w) => memberWsIds.has(w.id)).map(clone);
  }

  public async countWorkspacesOwnedByUser(userId: string): Promise<number> {
    await this.ensureLoaded();
    return this.state.workspaces.filter((w) => w.ownerId === userId).length;
  }

  public async updateWorkspace(workspaceId: string, patch: Partial<Workspace>): Promise<Workspace | null> {
    await this.ensureLoaded();
    const idx = this.state.workspaces.findIndex((w) => w.id === workspaceId);
    if (idx === -1) return null;
    const existing = this.state.workspaces[idx]!;
    const updated: Workspace = {
      ...existing,
      ...clone(patch),
      id: existing.id,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.workspaces[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async addWorkspaceMember(member: WorkspaceMember): Promise<WorkspaceMember> {
    await this.ensureLoaded();
    const record = clone(member);
    this.state.workspaceMembers.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findWorkspaceMember(workspaceId: string, userId: string): Promise<WorkspaceMember | null> {
    await this.ensureLoaded();
    const found = this.state.workspaceMembers.find(
      (m) => m.workspaceId === workspaceId && m.userId === userId
    );
    return found ? clone(found) : null;
  }

  public async listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    await this.ensureLoaded();
    return this.state.workspaceMembers.filter((m) => m.workspaceId === workspaceId).map(clone);
  }

  public async countWorkspaceMembers(workspaceId: string): Promise<number> {
    await this.ensureLoaded();
    return this.state.workspaceMembers.filter((m) => m.workspaceId === workspaceId).length;
  }

  public async upsertSubscription(sub: Subscription): Promise<Subscription> {
    await this.ensureLoaded();
    const idx = this.state.subscriptions.findIndex((s) => s.workspaceId === sub.workspaceId);
    const record = clone(sub);
    if (idx === -1) {
      this.state.subscriptions.push(record);
    } else {
      this.state.subscriptions[idx] = record;
    }
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findSubscriptionByWorkspace(workspaceId: string): Promise<Subscription | null> {
    await this.ensureLoaded();
    const found = this.state.subscriptions.find((s) => s.workspaceId === workspaceId);
    return found ? clone(found) : null;
  }

  public async getUsageCounter(workspaceId: string, periodMonth: string): Promise<UsageCounter | null> {
    await this.ensureLoaded();
    const found = this.state.usageCounters.find(
      (c) => c.workspaceId === workspaceId && c.periodMonth === periodMonth
    );
    return found ? clone(found) : null;
  }

  public async incrementUsageCounter(
    workspaceId: string,
    periodMonth: string,
    delta: { postsScheduled?: number; aiGenerations?: number }
  ): Promise<UsageCounter> {
    await this.ensureLoaded();
    const idx = this.state.usageCounters.findIndex(
      (c) => c.workspaceId === workspaceId && c.periodMonth === periodMonth
    );
    const now = new Date().toISOString();
    if (idx === -1) {
      const created: UsageCounter = {
        id: `uc_${crypto.randomUUID()}`,
        workspaceId,
        periodMonth,
        postsScheduled: delta.postsScheduled ?? 0,
        aiGenerations: delta.aiGenerations ?? 0,
        updatedAt: now,
      };
      this.state.usageCounters.push(created);
      if (!this.inTx) await this.persist();
      return clone(created);
    }

    const current = this.state.usageCounters[idx]!;
    const updated: UsageCounter = {
      ...current,
      postsScheduled: current.postsScheduled + (delta.postsScheduled ?? 0),
      aiGenerations: current.aiGenerations + (delta.aiGenerations ?? 0),
      updatedAt: now,
    };
    this.state.usageCounters[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async createConnectedAccount(account: ConnectedAccount): Promise<ConnectedAccount> {
    await this.ensureLoaded();
    const record = clone(account);
    this.state.connectedAccounts.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findConnectedAccountById(
    workspaceId: string,
    accountId: string
  ): Promise<ConnectedAccount | null> {
    await this.ensureLoaded();
    const found = this.state.connectedAccounts.find(
      (a) => a.workspaceId === workspaceId && a.id === accountId
    );
    return found ? clone(found) : null;
  }

  public async listConnectedAccounts(workspaceId: string, channel?: ChannelId): Promise<ConnectedAccount[]> {
    await this.ensureLoaded();
    return this.state.connectedAccounts
      .filter((a) => a.workspaceId === workspaceId && (!channel || a.channel === channel))
      .map(clone);
  }

  public async countActiveConnectedAccounts(workspaceId: string): Promise<number> {
    await this.ensureLoaded();
    return this.state.connectedAccounts.filter(
      (a) => a.workspaceId === workspaceId && a.status !== 'REVOKED'
    ).length;
  }

  public async updateConnectedAccount(
    workspaceId: string,
    accountId: string,
    patch: Partial<ConnectedAccount>
  ): Promise<ConnectedAccount | null> {
    await this.ensureLoaded();
    const idx = this.state.connectedAccounts.findIndex(
      (a) => a.workspaceId === workspaceId && a.id === accountId
    );
    if (idx === -1) return null;
    const existing = this.state.connectedAccounts[idx]!;
    const updated: ConnectedAccount = {
      ...existing,
      ...clone(patch),
      id: existing.id,
      workspaceId: existing.workspaceId,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.connectedAccounts[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async createPost(post: Post): Promise<Post> {
    await this.ensureLoaded();
    const record = clone(post);
    this.state.posts.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findPostById(workspaceId: string, postId: string): Promise<Post | null> {
    await this.ensureLoaded();
    const found = this.state.posts.find((p) => p.workspaceId === workspaceId && p.id === postId);
    return found ? clone(found) : null;
  }

  public async listPosts(workspaceId: string): Promise<Post[]> {
    await this.ensureLoaded();
    return this.state.posts.filter((p) => p.workspaceId === workspaceId).map(clone);
  }

  public async updatePost(workspaceId: string, postId: string, patch: Partial<Post>): Promise<Post | null> {
    await this.ensureLoaded();
    const idx = this.state.posts.findIndex((p) => p.workspaceId === workspaceId && p.id === postId);
    if (idx === -1) return null;
    const existing = this.state.posts[idx]!;
    const updated: Post = {
      ...existing,
      ...clone(patch),
      id: existing.id,
      workspaceId: existing.workspaceId,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.posts[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async createChannelVariant(variant: ChannelVariant): Promise<ChannelVariant> {
    await this.ensureLoaded();
    const record = clone(variant);
    this.state.channelVariants.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findChannelVariantById(
    workspaceId: string,
    variantId: string
  ): Promise<ChannelVariant | null> {
    await this.ensureLoaded();
    const found = this.state.channelVariants.find(
      (v) => v.workspaceId === workspaceId && v.id === variantId
    );
    return found ? clone(found) : null;
  }

  public async listChannelVariantsByPost(workspaceId: string, postId: string): Promise<ChannelVariant[]> {
    await this.ensureLoaded();
    return this.state.channelVariants
      .filter((v) => v.workspaceId === workspaceId && v.postId === postId)
      .map(clone);
  }

  public async updateChannelVariant(
    workspaceId: string,
    variantId: string,
    patch: Partial<ChannelVariant>
  ): Promise<ChannelVariant | null> {
    await this.ensureLoaded();
    const idx = this.state.channelVariants.findIndex(
      (v) => v.workspaceId === workspaceId && v.id === variantId
    );
    if (idx === -1) return null;
    const existing = this.state.channelVariants[idx]!;
    const updated: ChannelVariant = {
      ...existing,
      ...clone(patch),
      id: existing.id,
      workspaceId: existing.workspaceId,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.channelVariants[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async createPublishJob(job: PublishJob): Promise<PublishJob> {
    await this.ensureLoaded();
    const record = clone(job);
    this.state.publishJobs.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findPublishJobById(workspaceId: string, jobId: string): Promise<PublishJob | null> {
    await this.ensureLoaded();
    const found = this.state.publishJobs.find((j) => j.workspaceId === workspaceId && j.id === jobId);
    return found ? clone(found) : null;
  }

  public async findPublishJobByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<PublishJob | null> {
    await this.ensureLoaded();
    const found = this.state.publishJobs.find(
      (j) => j.workspaceId === workspaceId && j.idempotencyKey === idempotencyKey
    );
    return found ? clone(found) : null;
  }

  public async listPublishJobsByIdempotencyPrefix(
    workspaceId: string,
    prefix: string
  ): Promise<PublishJob[]> {
    await this.ensureLoaded();
    return this.state.publishJobs
      .filter((j) => j.workspaceId === workspaceId && j.idempotencyKey.startsWith(prefix))
      .map(clone);
  }

  public async listPublishJobsByPost(workspaceId: string, postId: string): Promise<PublishJob[]> {
    await this.ensureLoaded();
    return this.state.publishJobs
      .filter((j) => j.workspaceId === workspaceId && j.postId === postId)
      .map(clone);
  }

  public async listPublishJobs(workspaceId: string, status?: PublishJobStatus): Promise<PublishJob[]> {
    await this.ensureLoaded();
    return this.state.publishJobs
      .filter((j) => j.workspaceId === workspaceId && (!status || j.status === status))
      .map(clone);
  }

  public async updatePublishJob(
    workspaceId: string,
    jobId: string,
    patch: Partial<PublishJob>
  ): Promise<PublishJob | null> {
    await this.ensureLoaded();
    const idx = this.state.publishJobs.findIndex((j) => j.workspaceId === workspaceId && j.id === jobId);
    if (idx === -1) return null;
    const existing = this.state.publishJobs[idx]!;
    const updated: PublishJob = {
      ...existing,
      ...clone(patch),
      id: existing.id,
      workspaceId: existing.workspaceId,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.publishJobs[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async claimNextDueJobs(
    nowIso: string,
    workerId: string,
    limit: number,
    workspaceId?: string
  ): Promise<PublishJob[]> {
    return this.runInTransaction(async () => {
      const nowMs = Date.parse(nowIso);
      const due = this.state.publishJobs
        .filter((j) => {
          if (workspaceId && j.workspaceId !== workspaceId) return false;
          if (j.status !== 'QUEUED' && j.status !== 'RETRYING') return false;
          if (j.lockedBy !== null) return false;
          const dueTime = j.status === 'RETRYING' && j.nextRetryAt ? j.nextRetryAt : j.scheduledAt;
          return Date.parse(dueTime) <= nowMs;
        })
        .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))
        .slice(0, limit);

      const claimed: PublishJob[] = [];
      for (const job of due) {
        job.status = 'RUNNING';
        job.lockedBy = workerId;
        job.lockedAt = nowIso;
        job.attempts += 1;
        job.updatedAt = nowIso;
        claimed.push(clone(job));
      }
      return claimed;
    });
  }

  public async createPublishLog(log: PublishLog): Promise<PublishLog> {
    await this.ensureLoaded();
    const record = clone(log);
    this.state.publishLogs.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async listPublishLogsByJob(workspaceId: string, jobId: string): Promise<PublishLog[]> {
    await this.ensureLoaded();
    return this.state.publishLogs
      .filter((l) => l.workspaceId === workspaceId && l.jobId === jobId)
      .map(clone);
  }

  public async listPublishLogsByPost(workspaceId: string, postId: string): Promise<PublishLog[]> {
    await this.ensureLoaded();
    return this.state.publishLogs
      .filter((l) => l.workspaceId === workspaceId && l.postId === postId)
      .map(clone);
  }

  public async listPublishLogs(workspaceId: string): Promise<PublishLog[]> {
    await this.ensureLoaded();
    return this.state.publishLogs.filter((l) => l.workspaceId === workspaceId).map(clone);
  }

  public async createCustomDestination(dest: CustomDestination): Promise<CustomDestination> {
    await this.ensureLoaded();
    const record = clone(dest);
    this.state.customDestinations.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findCustomDestinationById(workspaceId: string, id: string): Promise<CustomDestination | null> {
    await this.ensureLoaded();
    const found = this.state.customDestinations.find((d) => d.workspaceId === workspaceId && d.id === id);
    return found ? clone(found) : null;
  }

  public async listCustomDestinations(workspaceId: string): Promise<CustomDestination[]> {
    await this.ensureLoaded();
    return this.state.customDestinations.filter((d) => d.workspaceId === workspaceId).map(clone);
  }

  public async updateCustomDestination(
    workspaceId: string,
    id: string,
    patch: Partial<CustomDestination>
  ): Promise<CustomDestination | null> {
    await this.ensureLoaded();
    const idx = this.state.customDestinations.findIndex((d) => d.workspaceId === workspaceId && d.id === id);
    if (idx < 0) return null;
    const updated = { ...this.state.customDestinations[idx], ...patch, updatedAt: new Date().toISOString() };
    this.state.customDestinations[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async deleteCustomDestination(workspaceId: string, id: string): Promise<boolean> {
    await this.ensureLoaded();
    const beforeLen = this.state.customDestinations.length;
    this.state.customDestinations = this.state.customDestinations.filter(
      (d) => !(d.workspaceId === workspaceId && d.id === id)
    );
    const deleted = this.state.customDestinations.length < beforeLen;
    if (deleted && !this.inTx) await this.persist();
    return deleted;
  }

  public async createGeneratedApp(app: GeneratedAppRecord): Promise<GeneratedAppRecord> {
    await this.ensureLoaded();
    const record = clone(app);
    this.state.generatedApps.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async listGeneratedApps(workspaceId: string): Promise<GeneratedAppRecord[]> {
    await this.ensureLoaded();
    return this.state.generatedApps
      .filter((a) => a.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  public async findGeneratedAppById(
    workspaceId: string,
    id: string
  ): Promise<GeneratedAppRecord | null> {
    await this.ensureLoaded();
    const found = this.state.generatedApps.find((a) => a.workspaceId === workspaceId && a.id === id);
    return found ? clone(found) : null;
  }

  public async deleteGeneratedApp(workspaceId: string, id: string): Promise<boolean> {
    await this.ensureLoaded();
    const before = this.state.generatedApps.length;
    this.state.generatedApps = this.state.generatedApps.filter(
      (a) => !(a.workspaceId === workspaceId && a.id === id)
    );
    const removed = this.state.generatedApps.length < before;
    if (removed && !this.inTx) await this.persist();
    return removed;
  }

  public async createBillingOrder(order: BillingOrderRecord): Promise<BillingOrderRecord> {
    await this.ensureLoaded();
    const record = clone(order);
    this.state.billingOrders.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async findBillingOrderByCode(
    workspaceId: string,
    orderCode: string
  ): Promise<BillingOrderRecord | null> {
    await this.ensureLoaded();
    const found = this.state.billingOrders.find(
      (o) => o.workspaceId === workspaceId && o.orderCode === orderCode
    );
    return found ? clone(found) : null;
  }

  public async updateBillingOrder(
    workspaceId: string,
    id: string,
    patch: Partial<BillingOrderRecord>
  ): Promise<BillingOrderRecord | null> {
    await this.ensureLoaded();
    const idx = this.state.billingOrders.findIndex(
      (o) => o.workspaceId === workspaceId && o.id === id
    );
    if (idx === -1) return null;
    const updated: BillingOrderRecord = {
      ...this.state.billingOrders[idx]!,
      ...clone(patch),
      id: this.state.billingOrders[idx]!.id,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.billingOrders[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async findCopilotSubscriptionByUser(
    userId: string
  ): Promise<CopilotSubscriptionRecord | null> {
    await this.ensureLoaded();
    const found = this.state.copilotSubscriptions.find((s) => s.userId === userId);
    return found ? clone(found) : null;
  }

  public async upsertCopilotSubscription(
    sub: CopilotSubscriptionRecord
  ): Promise<CopilotSubscriptionRecord> {
    await this.ensureLoaded();
    const idx = this.state.copilotSubscriptions.findIndex((s) => s.userId === sub.userId);
    const record = clone(sub);
    if (idx === -1) {
      this.state.copilotSubscriptions.push(record);
    } else {
      this.state.copilotSubscriptions[idx] = record;
    }
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async consumeOAuthNonce(nonce: string, expiresAtIso: string): Promise<boolean> {
    await this.ensureLoaded();
    const nowMs = Date.now();
    this.state.oauthConsumedNonces = this.state.oauthConsumedNonces.filter(
      (n) => new Date(n.expiresAt).getTime() > nowMs
    );
    if (this.state.oauthConsumedNonces.some((n) => n.nonce === nonce)) {
      return false;
    }
    this.state.oauthConsumedNonces.push({
      nonce,
      expiresAt: expiresAtIso,
      consumedAt: new Date(nowMs).toISOString(),
    });
    if (!this.inTx) await this.persist();
    return true;
  }

  public async createProduct(product: ProductRecord): Promise<ProductRecord> {
    await this.ensureLoaded();
    const record = clone(product);
    this.state.products.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async listProducts(workspaceId: string): Promise<ProductRecord[]> {
    await this.ensureLoaded();
    return this.state.products
      .filter((p) => p.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  public async findProductById(workspaceId: string, id: string): Promise<ProductRecord | null> {
    await this.ensureLoaded();
    const found = this.state.products.find((p) => p.workspaceId === workspaceId && p.id === id);
    return found ? clone(found) : null;
  }

  public async updateProduct(
    workspaceId: string,
    id: string,
    patch: Partial<ProductRecord>
  ): Promise<ProductRecord | null> {
    await this.ensureLoaded();
    const idx = this.state.products.findIndex((p) => p.workspaceId === workspaceId && p.id === id);
    if (idx === -1) return null;
    const updated: ProductRecord = {
      ...this.state.products[idx]!,
      ...clone(patch),
      id,
      workspaceId,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.products[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async deleteProduct(workspaceId: string, id: string): Promise<boolean> {
    await this.ensureLoaded();
    const before = this.state.products.length;
    this.state.products = this.state.products.filter(
      (p) => !(p.workspaceId === workspaceId && p.id === id)
    );
    const removed = this.state.products.length < before;
    if (removed && !this.inTx) await this.persist();
    return removed;
  }

  public async createCampaign(campaign: CampaignRecord): Promise<CampaignRecord> {
    await this.ensureLoaded();
    const record = clone(campaign);
    this.state.campaigns.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async listCampaigns(workspaceId: string): Promise<CampaignRecord[]> {
    await this.ensureLoaded();
    return this.state.campaigns
      .filter((c) => c.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  public async findCampaignById(workspaceId: string, id: string): Promise<CampaignRecord | null> {
    await this.ensureLoaded();
    const found = this.state.campaigns.find((c) => c.workspaceId === workspaceId && c.id === id);
    return found ? clone(found) : null;
  }

  public async updateCampaign(
    workspaceId: string,
    id: string,
    patch: Partial<CampaignRecord>
  ): Promise<CampaignRecord | null> {
    await this.ensureLoaded();
    const idx = this.state.campaigns.findIndex((c) => c.workspaceId === workspaceId && c.id === id);
    if (idx === -1) return null;
    const updated: CampaignRecord = {
      ...this.state.campaigns[idx]!,
      ...clone(patch),
      id,
      workspaceId,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.campaigns[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async deleteCampaign(workspaceId: string, id: string): Promise<boolean> {
    await this.ensureLoaded();
    const before = this.state.campaigns.length;
    this.state.campaigns = this.state.campaigns.filter(
      (c) => !(c.workspaceId === workspaceId && c.id === id)
    );
    const removed = this.state.campaigns.length < before;
    if (removed && !this.inTx) await this.persist();
    return removed;
  }

  public async createShortLink(link: ShortLinkRecord): Promise<ShortLinkRecord> {
    await this.ensureLoaded();
    const record = clone(link);
    this.state.shortLinks.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async listShortLinks(workspaceId: string): Promise<ShortLinkRecord[]> {
    await this.ensureLoaded();
    return this.state.shortLinks
      .filter((l) => l.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  public async findShortLinkByCode(code: string): Promise<ShortLinkRecord | null> {
    await this.ensureLoaded();
    const found = this.state.shortLinks.find((l) => l.code === code);
    return found ? clone(found) : null;
  }

  public async recordShortLinkClick(click: ShortLinkClickRecord): Promise<ShortLinkRecord | null> {
    await this.ensureLoaded();
    const idx = this.state.shortLinks.findIndex((l) => l.id === click.shortLinkId);
    if (idx === -1) return null;
    this.state.shortLinkClicks.push(clone(click));
    const current = this.state.shortLinks[idx]!;
    const updated: ShortLinkRecord = {
      ...current,
      clicksCount: current.clicksCount + 1,
      lastClickedAt: click.clickedAt,
    };
    this.state.shortLinks[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async listShortLinkClicks(
    workspaceId: string,
    shortLinkId?: string
  ): Promise<ShortLinkClickRecord[]> {
    await this.ensureLoaded();
    return this.state.shortLinkClicks
      .filter((c) => c.workspaceId === workspaceId && (!shortLinkId || c.shortLinkId === shortLinkId))
      .sort((a, b) => b.clickedAt.localeCompare(a.clickedAt))
      .map(clone);
  }

  public async deleteShortLink(workspaceId: string, id: string): Promise<boolean> {
    await this.ensureLoaded();
    const before = this.state.shortLinks.length;
    this.state.shortLinks = this.state.shortLinks.filter(
      (l) => !(l.workspaceId === workspaceId && l.id === id)
    );
    const removed = this.state.shortLinks.length < before;
    if (removed && !this.inTx) await this.persist();
    return removed;
  }

  public async createLandingPage(page: LandingPageRecord): Promise<LandingPageRecord> {
    await this.ensureLoaded();
    const record = clone(page);
    this.state.landingPages.push(record);
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async listLandingPages(workspaceId: string): Promise<LandingPageRecord[]> {
    await this.ensureLoaded();
    return this.state.landingPages
      .filter((p) => p.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  public async findLandingPageById(workspaceId: string, id: string): Promise<LandingPageRecord | null> {
    await this.ensureLoaded();
    const found = this.state.landingPages.find((p) => p.workspaceId === workspaceId && p.id === id);
    return found ? clone(found) : null;
  }

  public async findLandingPageBySlug(slug: string): Promise<LandingPageRecord | null> {
    await this.ensureLoaded();
    const found = this.state.landingPages.find((p) => p.slug === slug);
    return found ? clone(found) : null;
  }

  public async updateLandingPage(
    workspaceId: string,
    id: string,
    patch: Partial<LandingPageRecord>
  ): Promise<LandingPageRecord | null> {
    await this.ensureLoaded();
    const idx = this.state.landingPages.findIndex((p) => p.workspaceId === workspaceId && p.id === id);
    if (idx === -1) return null;
    const updated: LandingPageRecord = {
      ...this.state.landingPages[idx]!,
      ...clone(patch),
      id,
      workspaceId,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.state.landingPages[idx] = updated;
    if (!this.inTx) await this.persist();
    return clone(updated);
  }

  public async incrementLandingPageCounter(slug: string, field: 'views' | 'ctaClicks'): Promise<void> {
    await this.ensureLoaded();
    const idx = this.state.landingPages.findIndex((p) => p.slug === slug);
    if (idx === -1) return;
    const current = this.state.landingPages[idx]!;
    this.state.landingPages[idx] = {
      ...current,
      viewsCount: field === 'views' ? current.viewsCount + 1 : current.viewsCount,
      ctaClicksCount: field === 'ctaClicks' ? current.ctaClicksCount + 1 : current.ctaClicksCount,
    };
    if (!this.inTx) await this.persist();
  }

  public async deleteLandingPage(workspaceId: string, id: string): Promise<boolean> {
    await this.ensureLoaded();
    const before = this.state.landingPages.length;
    this.state.landingPages = this.state.landingPages.filter(
      (p) => !(p.workspaceId === workspaceId && p.id === id)
    );
    const removed = this.state.landingPages.length < before;
    if (removed && !this.inTx) await this.persist();
    return removed;
  }

  public async upsertPostAnalytics(item: PostAnalyticsRecord): Promise<PostAnalyticsRecord> {
    await this.ensureLoaded();
    const idx = this.state.postAnalytics.findIndex(
      (a) => a.postId === item.postId && a.channel === item.channel
    );
    const record = clone(item);
    if (idx === -1) {
      this.state.postAnalytics.push(record);
    } else {
      this.state.postAnalytics[idx] = record;
    }
    if (!this.inTx) await this.persist();
    return clone(record);
  }

  public async listPostAnalytics(workspaceId: string, postId?: string): Promise<PostAnalyticsRecord[]> {
    await this.ensureLoaded();
    return this.state.postAnalytics
      .filter((a) => a.workspaceId === workspaceId && (!postId || a.postId === postId))
      .sort((a, b) => b.syncedAt.localeCompare(a.syncedAt))
      .map(clone);
  }

}

export function hashScryptPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export interface SeedDemoResult {
  demoUser: User;
  otherUser: User;
  workspaces: {
    demoPro: Workspace;
    demoBusiness: Workspace;
    isolatedOther: Workspace;
  };
  accounts: ConnectedAccount[];
}

export async function seedDemoData(repo: Repository, vault: CryptoVault): Promise<SeedDemoResult> {
  const existingDemo = await repo.findUserByEmail('dung-thu@dangbaidakenh.vn');
  if (existingDemo) {
    const workspaces = await repo.listWorkspacesForUser(existingDemo.id);
    const demoPro = workspaces.find((w) => w.id === 'ws_demo_a') ?? workspaces[0];
    const demoBusiness = workspaces.find((w) => w.id === 'ws_demo_b') ?? workspaces[1];
    const otherUser = await repo.findUserByEmail('doi-chung@dangbaidakenh.vn');
    const isolatedOther = await repo.findWorkspaceById('ws_isolated_c');
    if (demoPro && demoBusiness && otherUser && isolatedOther) {
      const accounts = await repo.listConnectedAccounts(demoPro.id);
      return {
        demoUser: existingDemo,
        otherUser,
        workspaces: { demoPro, demoBusiness, isolatedOther },
        accounts,
      };
    }
  }

  const now = new Date().toISOString();
  const periodStart = new Date();
  periodStart.setUTCDate(1);
  periodStart.setUTCHours(0, 0, 0, 0);
  const periodEnd = new Date(periodStart);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

  const demoUser = await repo.createUser({
    id: 'user_demo',
    email: 'dung-thu@dangbaidakenh.vn',
    name: 'Chủ Cửa Hàng Mẫu (Lumina)',
    passwordHash: hashScryptPassword('Demo@2026!'),
    createdAt: now,
    updatedAt: now,
  });

  const otherUser = await repo.createUser({
    id: 'user_other',
    email: 'doi-chung@dangbaidakenh.vn',
    name: 'Chủ Cửa Hàng Đối Chứng C',
    passwordHash: hashScryptPassword('Other@2026!'),
    createdAt: now,
    updatedAt: now,
  });

  const createWsWithSub = async (
    id: string,
    name: string,
    slug: string,
    ownerId: string,
    plan: PlanTier
  ): Promise<Workspace> => {
    const limits = PLAN_LIMITS[plan];
    const ws = await repo.createWorkspace({
      id,
      name,
      slug,
      ownerId,
      plan,
      seatLimit: limits.maxMembersPerWorkspace,
      brandProfile: {
        tone: 'Chuyên nghiệp, gần gũi, chuẩn sàn thương mại điện tử Việt Nam',
        policyMode: 'strict_ecommerce',
      },
      createdAt: now,
      updatedAt: now,
    });
    await repo.addWorkspaceMember({
      id: `wm_${id}_${ownerId}`,
      workspaceId: id,
      userId: ownerId,
      role: 'OWNER',
      createdAt: now,
    });
    await repo.upsertSubscription({
      id: `sub_${id}`,
      workspaceId: id,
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
    return ws;
  };

  // 2 không gian mẫu cho tài khoản dùng thử + 1 không gian cô lập của người dùng khác
  const demoPro = await createWsWithSub(
    'ws_demo_a',
    'Không gian Demo - Cửa hàng Mỹ phẩm Lumina',
    'khong-gian-demo-lumina',
    demoUser.id,
    'PRO'
  );
  const demoBusiness = await createWsWithSub(
    'ws_demo_b',
    'Không gian Demo - Đại lý Truyền thông Xopart',
    'khong-gian-demo-xopart',
    demoUser.id,
    'BUSINESS'
  );
  const isolatedOther = await createWsWithSub(
    'ws_isolated_c',
    'Cửa hàng Thời trang Mẫu C (Cô lập)',
    'cua-hang-thoi-trang-mau-c',
    otherUser.id,
    'FREE'
  );

  // Khởi tạo sẵn 6 kênh thử nghiệm cho Không gian Demo A
  const accounts: ConnectedAccount[] = [];
  for (const ch of CHANNEL_IDS) {
    const encAccess = vault.encrypt(`sandbox_access_${ch}_${demoPro.id}`, demoPro.id);
    const encRefresh = vault.encrypt(`sandbox_refresh_${ch}_${demoPro.id}`, demoPro.id);
    const acc = await repo.createConnectedAccount({
      id: `acc_${demoPro.id}_${ch}`,
      workspaceId: demoPro.id,
      channel: ch,
      mode: 'sandbox',
      externalAccountId: `ext_${ch}_demo_01`,
      displayName: `Thử nghiệm Kết nối ${CHANNEL_LABELS[ch]} - Lumina`,
      encryptedAccessToken: encAccess.ciphertext,
      encryptedRefreshToken: encRefresh.ciphertext,
      keyVersion: encAccess.keyVersion,
      tokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      status: 'ACTIVE',
      metadata: {
        verifiedDomain: 'https://cdn.lumina-demo.vn',
        zaloPlan: 'GROWTH',
        oauthCallbackPath: buildOAuthCallbackPath(ch),
      },
      createdAt: now,
      updatedAt: now,
    });
    accounts.push(acc);
  }

  // Khởi tạo 1 kênh thuộc riêng Không gian C
  const encOther = vault.encrypt(`sandbox_access_facebook_${isolatedOther.id}`, isolatedOther.id);
  await repo.createConnectedAccount({
    id: `acc_${isolatedOther.id}_facebook`,
    workspaceId: isolatedOther.id,
    channel: 'facebook',
    mode: 'sandbox',
    externalAccountId: 'ext_fb_tenant_c',
    displayName: 'Thử nghiệm Kết nối Facebook Trang - Cửa hàng C',
    encryptedAccessToken: encOther.ciphertext,
    encryptedRefreshToken: null,
    keyVersion: encOther.keyVersion,
    tokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    status: 'ACTIVE',
    metadata: {
      oauthCallbackPath: buildOAuthCallbackPath('facebook'),
    },
    createdAt: now,
    updatedAt: now,
  });

  return {
    demoUser,
    otherUser,
    workspaces: { demoPro, demoBusiness, isolatedOther },
    accounts,
  };
}
