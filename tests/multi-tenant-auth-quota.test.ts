import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AppError,
  AuthService,
  CryptoVault,
  LocalStoreRepository,
  PLAN_LIMITS,
  QuotaGuard,
  Scheduler,
  getPeriodMonthUtc7,
  PLAN_LABELS,
  WORKSPACE_ROLE_LABELS,
  buildOAuthCallbackPath,
  buildQuickPostExportPath,
  buildSandboxPreviewUrl,
  seedDemoData,
} from '@/core/backend-index';

async function setupMultiTenantFixture(filePath?: string) {
  const repo = new LocalStoreRepository({ filePath });
  const vault = new CryptoVault({ keys: { v1: 'test-master-key-v1-32bytes-seed!!' } });
  const seed = await seedDemoData(repo, vault);
  const auth = new AuthService(repo, { sessionSecret: 'test-session-secret-hmac' });
  const quotaGuard = new QuotaGuard(repo);
  const scheduler = new Scheduler(repo, auth, quotaGuard, vault, { rng: () => 0.5 });
  return { repo, vault, seed, auth, quotaGuard, scheduler };
}

describe('Multi-Tenant Auth, Cross-Tenant Isolation & QuotaGuard', () => {
  it('seeds demo user with 2 workspaces and authenticates via scrypt + HMAC-SHA256 session', async () => {
    const { auth, seed } = await setupMultiTenantFixture();

    const loginRes = await auth.login({
      email: 'dung-thu@dangbaidakenh.vn',
      password: 'Demo@2026!',
    });

    expect(loginRes.user.id).toBe(seed.demoUser.id);
    expect('passwordHash' in loginRes.user).toBe(false);
    expect(loginRes.workspaces.map((w) => w.id)).toEqual(
      expect.arrayContaining([seed.workspaces.demoPro.id, seed.workspaces.demoBusiness.id])
    );

    const verified = auth.verifySessionToken(loginRes.sessionToken);
    expect(verified.sub).toBe(seed.demoUser.id);

    // Tampered token must fail with 401 UNAUTHORIZED
    const tampered = `${loginRes.sessionToken.slice(0, -4)}XXXX`;
    expect(() => auth.verifySessionToken(tampered)).toThrowError(AppError);
    try {
      auth.verifySessionToken(tampered);
    } catch (err) {
      const appErr = err as AppError;
      expect(appErr.statusCode).toBe(401);
      expect(appErr.code).toBe('UNAUTHORIZED');
    }

    // Wrong password rejected
    await expect(
      auth.login({ email: 'dung-thu@dangbaidakenh.vn', password: 'WrongPassword!' })
    ).rejects.toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
  });

  it('enforces strict Cross-Tenant Isolation (User A cannot read/edit/schedule Workspace B)', async () => {
    const { repo, auth, scheduler, seed } = await setupMultiTenantFixture();
    const userA = seed.demoUser;
    const userB = seed.otherUser;
    const wsA = seed.workspaces.demoPro;
    const wsC = seed.workspaces.isolatedOther;

    // User B creates a post in Workspace C
    const now = new Date().toISOString();
    const postInC = await repo.createPost({
      id: 'post_tenant_c_secret',
      workspaceId: wsC.id,
      createdBy: userB.id,
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
      title: 'Chiến dịch bí mật Tenant C',
      baseContent: 'Nội dung độc quyền Tenant C',
      mediaUrls: [],
      status: 'DRAFT',
      scheduledAt: null,
      timezone: 'Asia/Ho_Chi_Minh',
      createdAt: now,
      updatedAt: now,
    });

    // Repository enforces tenant isolation
    expect(await repo.findPostById(wsA.id, postInC.id)).toBeNull();
    expect(await repo.findPostById(wsC.id, postInC.id)).not.toBeNull();

    // User A trying to access Workspace C -> FORBIDDEN (403)
    await expect(auth.requireWorkspaceAccess(userA.id, wsC.id, 'VIEWER')).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });

    // User A trying to schedule or retryFailedOnly on Workspace C -> FORBIDDEN (403)
    await expect(
      scheduler.schedulePost({
        userId: userA.id,
        workspaceId: wsC.id,
        postId: postInC.id,
        clientRequestId: 'cross-tenant-attack-1',
      })
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });

    await expect(
      scheduler.retryFailedOnly(userA.id, wsC.id, postInC.id)
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });

    // User B trying to access User A's Workspace A -> FORBIDDEN (403)
    await expect(auth.requireWorkspaceAccess(userB.id, wsA.id, 'VIEWER')).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  });

  it('enforces RBAC roles and BUSINESS approval_workflow before scheduling', async () => {
    const { repo, auth, scheduler, vault, seed } = await setupMultiTenantFixture();
    const wsBiz = seed.workspaces.demoBusiness; // BUSINESS plan -> approvalWorkflow = true
    const now = new Date().toISOString();

    // Invite an EDITOR and a VIEWER to Business workspace
    const editorRes = await auth.register({
      email: 'bien-tap@dangbaidakenh.vn',
      name: 'Editor User',
      password: 'Password@123',
    });
    const viewerRes = await auth.register({
      email: 'nguoi-xem@dangbaidakenh.vn',
      name: 'Viewer User',
      password: 'Password@123',
    });

    await repo.addWorkspaceMember({
      id: 'wm_editor_biz',
      workspaceId: wsBiz.id,
      userId: editorRes.user.id,
      role: 'EDITOR',
      createdAt: now,
    });
    await repo.addWorkspaceMember({
      id: 'wm_viewer_biz',
      workspaceId: wsBiz.id,
      userId: viewerRes.user.id,
      role: 'VIEWER',
      createdAt: now,
    });

    const encAcc = vault.encrypt('sbx_fb_biz', wsBiz.id);
    const bizAccount = await repo.createConnectedAccount({
      id: 'acc_biz_fb',
      workspaceId: wsBiz.id,
      channel: 'facebook',
      mode: 'sandbox',
      externalAccountId: 'ext_biz_fb',
      displayName: 'Biz Page',
      encryptedAccessToken: encAcc.ciphertext,
      encryptedRefreshToken: null,
      keyVersion: encAcc.keyVersion,
      tokenExpiresAt: null,
      status: 'ACTIVE',
      metadata: {},
      createdAt: now,
      updatedAt: now,
    });

    const post = await repo.createPost({
      id: 'post_biz_1',
      workspaceId: wsBiz.id,
      createdBy: editorRes.user.id,
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
      title: 'Bài cần duyệt BUSINESS',
      baseContent: 'Nội dung chạy quảng cáo',
      mediaUrls: [],
      status: 'DRAFT',
      scheduledAt: null,
      timezone: 'Asia/Ho_Chi_Minh',
      createdAt: now,
      updatedAt: now,
    });

    await repo.createChannelVariant({
      id: 'var_biz_fb',
      workspaceId: wsBiz.id,
      postId: post.id,
      channel: 'facebook',
      accountId: bizAccount.id,
      caption: 'Bài viết chuẩn SEO cho Facebook Page',
      hashtags: ['#lumina'],
      mediaItems: [],
      firstComment: null,
      platformOptions: {},
      status: 'READY',
      createdAt: now,
      updatedAt: now,
    });

    // VIEWER cannot schedule
    await expect(
      scheduler.schedulePost({
        userId: viewerRes.user.id,
        workspaceId: wsBiz.id,
        postId: post.id,
        clientRequestId: 'viewer-try',
      })
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });

    // EDITOR cannot schedule unapproved DRAFT under BUSINESS approval_workflow
    await expect(
      scheduler.schedulePost({
        userId: editorRes.user.id,
        workspaceId: wsBiz.id,
        postId: post.id,
        clientRequestId: 'editor-unapproved',
      })
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });

    // EDITOR submits for review -> IN_REVIEW, still cannot approve themselves
    const inReview = await scheduler.submitForReview(editorRes.user.id, wsBiz.id, post.id);
    expect(inReview.status).toBe('IN_REVIEW');

    await expect(
      scheduler.approvePost(editorRes.user.id, wsBiz.id, post.id)
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });

    // OWNER approves -> APPROVED -> EDITOR can now schedule!
    const approved = await scheduler.approvePost(seed.demoUser.id, wsBiz.id, post.id);
    expect(approved.status).toBe('APPROVED');
    expect(approved.approvedBy).toBe(seed.demoUser.id);

    const scheduled = await scheduler.schedulePost({
      userId: editorRes.user.id,
      workspaceId: wsBiz.id,
      postId: post.id,
      clientRequestId: 'editor-approved-ok',
    });
    expect(scheduled.post.status).toBe('SCHEDULED');
    expect(scheduled.jobs).toHaveLength(1);
  });

  it('enforces FREE plan QuotaGuard limits (channels, 15 posts/mo, 30 AI/mo, 1 member, 1 workspace)', async () => {
    const { repo, auth, quotaGuard, vault, seed } = await setupMultiTenantFixture();
    const freeWs = seed.workspaces.isolatedOther; // FREE plan, already has 1 member & 1 channel
    const freeOwner = seed.otherUser;

    // 1. Workspace limit on FREE = 1
    await expect(quotaGuard.assertCanCreateWorkspace(freeOwner.id)).rejects.toMatchObject({
      statusCode: 403,
      code: 'QUOTA_EXCEEDED',
      details: expect.objectContaining({ resource: 'workspaces', limit: 1, plan: 'FREE' }),
    });

    // 2. Member limit on FREE = 1 (already has owner)
    await expect(quotaGuard.assertCanInviteMember(freeWs.id)).rejects.toMatchObject({
      statusCode: 403,
      code: 'QUOTA_EXCEEDED',
      details: expect.objectContaining({ resource: 'members', limit: 1, plan: 'FREE' }),
    });

    // 3. Channel limit on FREE = 2 (already has 1 fb channel -> adding 2nd OK, 3rd blocked)
    await quotaGuard.assertCanAddChannel(freeWs.id, 1);
    const enc = vault.encrypt('tok_2', freeWs.id);
    await repo.createConnectedAccount({
      id: 'acc_free_2',
      workspaceId: freeWs.id,
      channel: 'tiktok',
      mode: 'sandbox',
      externalAccountId: 'ext_tt_free',
      displayName: 'Free TikTok',
      encryptedAccessToken: enc.ciphertext,
      encryptedRefreshToken: null,
      keyVersion: enc.keyVersion,
      tokenExpiresAt: null,
      status: 'ACTIVE',
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await expect(quotaGuard.assertCanAddChannel(freeWs.id, 1)).rejects.toMatchObject({
      statusCode: 403,
      code: 'QUOTA_EXCEEDED',
      details: expect.objectContaining({ resource: 'channels', limit: 2, current: 2, plan: 'FREE' }),
    });

    // 4. Monthly post limit on FREE = 15
    const period = getPeriodMonthUtc7();
    for (let i = 0; i < 15; i++) {
      await quotaGuard.consumePostQuota(freeWs.id, period, 1);
    }
    await expect(quotaGuard.consumePostQuota(freeWs.id, period, 1)).rejects.toMatchObject({
      statusCode: 403,
      code: 'QUOTA_EXCEEDED',
      details: expect.objectContaining({ resource: 'posts_per_month', limit: 15, current: 15, plan: 'FREE' }),
    });

    // 5. Monthly AI generation limit on FREE = 30
    await quotaGuard.consumeAiQuota(freeWs.id, period, 30);
    await expect(quotaGuard.consumeAiQuota(freeWs.id, period, 1)).rejects.toMatchObject({
      statusCode: 403,
      code: 'QUOTA_EXCEEDED',
      details: expect.objectContaining({
        resource: 'ai_generations_per_month',
        limit: 30,
        current: 30,
        plan: 'FREE',
      }),
    });

    // 6. Approval workflow feature blocked on FREE
    await expect(quotaGuard.assertFeatureEnabled(freeWs.id, 'approval_workflow')).rejects.toMatchObject({
      statusCode: 403,
      code: 'QUOTA_EXCEEDED',
    });

    // 7. Verify STARTER / PRO / BUSINESS plan constants match spec
    expect(PLAN_LIMITS.STARTER).toMatchObject({
      maxChannels: 6,
      maxPostsPerMonth: 120,
      maxAiGenerationsPerMonth: 300,
      maxMembersPerWorkspace: 2,
    });
    expect(PLAN_LIMITS.PRO).toMatchObject({
      maxWorkspaces: 3,
      maxPostsPerMonth: 600,
      maxAiGenerationsPerMonth: 1500,
      maxMembersPerWorkspace: 5,
    });
    expect(PLAN_LIMITS.BUSINESS).toMatchObject({
      maxWorkspaces: null,
      maxChannels: null,
      maxPostsPerMonth: null,
      approvalWorkflow: true,
    });

    // Also verify new registration works cleanly
    const reg = await auth.register({
      email: 'thanh-vien-moi@dangbaidakenh.vn',
      name: 'Newbie',
      password: 'StrongPassword99!',
    });
    expect(reg.workspaces).toHaveLength(1);
    expect(reg.workspaces[0]!.plan).toBe('FREE');
  });

  it('persists and reloads state cleanly via LocalStoreRepository JSON file fallback', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'omni-post-repo-'));
    const dbFile = path.join(tmpDir, 'store.json');

    try {
      const { seed } = await setupMultiTenantFixture(dbFile);
      const reloadedRepo = new LocalStoreRepository({ filePath: dbFile });
      const loadedUser = await reloadedRepo.findUserByEmail('dung-thu@dangbaidakenh.vn');
      expect(loadedUser?.id).toBe(seed.demoUser.id);
      const loadedAccounts = await reloadedRepo.listConnectedAccounts(seed.workspaces.demoPro.id);
      expect(loadedAccounts).toHaveLength(6);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('exposes pure Vietnamese plan labels, role labels, error messages, and dang-bai-da-kenh URLs', async () => {
    const { auth, quotaGuard, seed } = await setupMultiTenantFixture();

    expect(PLAN_LABELS).toEqual({
      FREE: 'Miễn phí',
      STARTER: 'Khởi đầu',
      PRO: 'Chuyên nghiệp',
      BUSINESS: 'Doanh nghiệp',
    });
    expect(WORKSPACE_ROLE_LABELS).toEqual({
      OWNER: 'Chủ sở hữu',
      ADMIN: 'Quản trị viên',
      EDITOR: 'Biên tập viên',
      VIEWER: 'Người xem',
    });

    expect(seed.workspaces.demoPro.name).toContain('Không gian Demo');
    expect(seed.workspaces.demoPro.slug).toBe('khong-gian-demo-lumina');
    expect(buildOAuthCallbackPath('facebook')).toBe('/xac-thuc/ket-noi/facebook/goi-lai');
    expect(buildQuickPostExportPath('bai-01', 'zalo')).toBe('/dang-bai-da-kenh/goi-dang-nhanh/bai-01/zalo');
    expect(buildSandboxPreviewUrl('tiktok', 'tt_123')).toContain('/dang-bai-da-kenh/xem-truoc/tiktok/tt_123');

    await expect(
      auth.requireWorkspaceAccess(seed.demoUser.id, seed.workspaces.isolatedOther.id, 'VIEWER')
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: expect.stringContaining('Từ chối truy cập chéo'),
    });

    await expect(quotaGuard.assertCanInviteMember(seed.workspaces.isolatedOther.id)).rejects.toMatchObject({
      code: 'QUOTA_EXCEEDED',
      message: expect.stringContaining('Gói Miễn phí'),
    });
  });
});
