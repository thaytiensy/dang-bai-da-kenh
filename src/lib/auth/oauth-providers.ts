import type { ChannelId } from '@/core/types/backend';

export interface ProviderOAuthConfig {
  channel: ChannelId;
  clientIdEnv: string;
  clientSecretEnv: string;
  clientId: string;
  clientSecret: string;
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
}

export interface ExchangedOAuthAccount {
  accessToken: string;
  refreshToken: string | null;
  expiresInSeconds: number | null;
  externalAccountId: string;
  displayName: string;
  accountHandle?: string;
  metadata?: Record<string, unknown>;
}

const PROVIDER_SPECS: Record<
  ChannelId,
  {
    clientIdEnv: string;
    clientSecretEnv: string;
    authUrl: string;
    tokenUrl: string;
    scopes: string[];
  }
> = {
  youtube: {
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
    ],
  },
  facebook: {
    clientIdEnv: 'FACEBOOK_APP_ID',
    clientSecretEnv: 'FACEBOOK_APP_SECRET',
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v21.0/oauth/access_token',
    scopes: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts'],
  },
  instagram: {
    clientIdEnv: 'FACEBOOK_APP_ID',
    clientSecretEnv: 'FACEBOOK_APP_SECRET',
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v21.0/oauth/access_token',
    scopes: ['instagram_basic', 'instagram_content_publish', 'pages_show_list'],
  },
  tiktok: {
    clientIdEnv: 'TIKTOK_CLIENT_KEY',
    clientSecretEnv: 'TIKTOK_CLIENT_SECRET',
    authUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    scopes: ['user.info.basic', 'video.upload', 'video.publish'],
  },
  threads: {
    clientIdEnv: 'THREADS_APP_ID',
    clientSecretEnv: 'THREADS_APP_SECRET',
    authUrl: 'https://threads.net/oauth/authorize',
    tokenUrl: 'https://graph.threads.net/oauth/access_token',
    scopes: ['threads_basic', 'threads_content_publish'],
  },
  zalo: {
    clientIdEnv: 'ZALO_APP_ID',
    clientSecretEnv: 'ZALO_APP_SECRET',
    authUrl: 'https://oauth.zaloapp.com/v4/oa/permission',
    tokenUrl: 'https://oauth.zaloapp.com/v4/oa/access_token',
    scopes: ['oa.send', 'oa.article'],
  },
};

export function getProviderOAuthEnvNames(channel: ChannelId): {
  clientIdEnv: string;
  clientSecretEnv: string;
} {
  const spec = PROVIDER_SPECS[channel];
  return { clientIdEnv: spec.clientIdEnv, clientSecretEnv: spec.clientSecretEnv };
}

export function getConfiguredProviderOAuth(channel: ChannelId): ProviderOAuthConfig | null {
  const spec = PROVIDER_SPECS[channel];
  const clientId = process.env[spec.clientIdEnv]?.trim() || '';
  const clientSecret = process.env[spec.clientSecretEnv]?.trim() || '';
  if (!clientId || !clientSecret) {
    return null;
  }
  return {
    channel,
    clientIdEnv: spec.clientIdEnv,
    clientSecretEnv: spec.clientSecretEnv,
    clientId,
    clientSecret,
    authUrl: spec.authUrl,
    tokenUrl: spec.tokenUrl,
    scopes: spec.scopes,
  };
}

export function buildProviderAuthorizationUrl(params: {
  config: ProviderOAuthConfig;
  redirectUri: string;
  state: string;
}): string {
  const { config, redirectUri, state } = params;
  const url = new URL(config.authUrl);
  if (config.channel === 'tiktok') {
    url.searchParams.set('client_key', config.clientId);
    url.searchParams.set('scope', config.scopes.join(','));
  } else if (config.channel === 'zalo') {
    url.searchParams.set('app_id', config.clientId);
  } else {
    url.searchParams.set('client_id', config.clientId);
    url.searchParams.set('scope', config.scopes.join(' '));
  }
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('state', state);
  if (config.channel === 'youtube') {
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'consent');
  }
  return url.toString();
}

export async function exchangeProviderOAuthCode(params: {
  config: ProviderOAuthConfig;
  code: string;
  redirectUri: string;
}): Promise<ExchangedOAuthAccount> {
  const { config, code, redirectUri } = params;

  if (config.channel === 'youtube') {
    const tokenRes = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
      throw new Error(
        typeof tokenData.error_description === 'string'
          ? tokenData.error_description
          : `Google OAuth từ chối mã xác thực (HTTP ${tokenRes.status}).`
      );
    }

    const chRes = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );
    const chJson = (await chRes.json().catch(() => ({}))) as {
      items?: Array<{ id?: string; snippet?: { title?: string; customUrl?: string } }>;
    };
    const firstChannel = chJson.items?.[0];
    if (!chRes.ok || !firstChannel?.id) {
      throw new Error('Đã đăng nhập Google nhưng tài khoản chưa có kênh YouTube hoạt động.');
    }

    return {
      accessToken: tokenData.access_token,
      refreshToken: typeof tokenData.refresh_token === 'string' ? tokenData.refresh_token : null,
      expiresInSeconds:
        typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 3600,
      externalAccountId: firstChannel.id,
      displayName: firstChannel.snippet?.title || `Kênh YouTube (${firstChannel.id})`,
      accountHandle: firstChannel.snippet?.customUrl || undefined,
      metadata: { provider: 'google_youtube_v3' },
    };
  }

  if (config.channel === 'facebook' || config.channel === 'instagram') {
    const tokenUrl = new URL(config.tokenUrl);
    tokenUrl.searchParams.set('client_id', config.clientId);
    tokenUrl.searchParams.set('client_secret', config.clientSecret);
    tokenUrl.searchParams.set('redirect_uri', redirectUri);
    tokenUrl.searchParams.set('code', code);

    const tokenRes = await fetch(tokenUrl.toString(), { method: 'GET' });
    const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
      throw new Error(`Meta OAuth từ chối mã xác thực (HTTP ${tokenRes.status}).`);
    }

    const pagesRes = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${encodeURIComponent(tokenData.access_token)}`
    );
    const pagesJson = (await pagesRes.json().catch(() => ({}))) as {
      data?: Array<{
        id?: string;
        name?: string;
        access_token?: string;
        instagram_business_account?: { id?: string };
      }>;
    };
    const page = pagesJson.data?.[0];
    if (!pagesRes.ok || !page?.id || !page.access_token) {
      throw new Error('Không tìm thấy Trang Facebook được cấp quyền quản lý.');
    }
    if (config.channel === 'instagram') {
      const igId = page.instagram_business_account?.id;
      if (!igId) {
        throw new Error(`Trang "${page.name || page.id}" chưa liên kết Instagram Chuyên nghiệp.`);
      }
      return {
        accessToken: page.access_token,
        refreshToken: null,
        expiresInSeconds: typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 5184000,
        externalAccountId: igId,
        displayName: `${page.name || 'Instagram'} (IG)`,
        metadata: { provider: 'meta_graph', pageId: page.id },
      };
    }
    return {
      accessToken: page.access_token,
      refreshToken: null,
      expiresInSeconds: typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 5184000,
      externalAccountId: page.id,
      displayName: page.name || `Trang Facebook (${page.id})`,
      metadata: { provider: 'meta_graph' },
    };
  }

  if (config.channel === 'tiktok') {
    const tokenRes = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: config.clientId,
        client_secret: config.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });
    const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
      throw new Error(`TikTok OAuth từ chối mã xác thực (HTTP ${tokenRes.status}).`);
    }
    const openId = typeof tokenData.open_id === 'string' ? tokenData.open_id : 'tiktok_user';
    return {
      accessToken: tokenData.access_token,
      refreshToken: typeof tokenData.refresh_token === 'string' ? tokenData.refresh_token : null,
      expiresInSeconds: typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 86400,
      externalAccountId: openId,
      displayName: `TikTok (${openId.slice(0, 10)})`,
      metadata: { provider: 'tiktok_v2' },
    };
  }

  if (config.channel === 'threads') {
    const tokenRes = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code,
      }),
    });
    const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
      throw new Error(`Threads OAuth từ chối mã xác thực (HTTP ${tokenRes.status}).`);
    }
    const userId = String(tokenData.user_id ?? 'threads_user');
    return {
      accessToken: tokenData.access_token,
      refreshToken: null,
      expiresInSeconds: 5184000,
      externalAccountId: userId,
      displayName: `Threads (${userId})`,
      metadata: { provider: 'threads_graph' },
    };
  }

  // Zalo OA v4
  const tokenRes = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      secret_key: config.clientSecret,
    },
    body: new URLSearchParams({
      code,
      app_id: config.clientId,
      grant_type: 'authorization_code',
    }),
  });
  const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
  if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
    throw new Error(`Zalo OAuth từ chối mã xác thực (HTTP ${tokenRes.status}).`);
  }
  const oaId = typeof tokenData.oa_id === 'string' ? tokenData.oa_id : 'zalo_oa';
  return {
    accessToken: tokenData.access_token,
    refreshToken: typeof tokenData.refresh_token === 'string' ? tokenData.refresh_token : null,
    expiresInSeconds: typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 86400,
    externalAccountId: oaId,
    displayName: `Zalo OA (${oaId})`,
    metadata: { provider: 'zalo_oa_v4' },
  };
}
