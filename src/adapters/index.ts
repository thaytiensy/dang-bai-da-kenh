import { ChannelId } from '../core/types/backend';
import { ChannelAdapter } from './types';
import { FacebookAdapter } from './facebook.adapter';
import { TikTokAdapter } from './tiktok.adapter';
import { YouTubeAdapter } from './youtube.adapter';
import { ZaloAdapter, isWithinZaloBroadcastWindowUtc7 } from './zalo.adapter';
import { InstagramAdapter } from './instagram.adapter';
import { ThreadsAdapter } from './threads.adapter';
import { MockChannelAdapter } from './mock.adapter';
import { UniversalWebhookAdapter } from './universal-webhook.adapter';

export * from './types';
export * from './universal-webhook.adapter';
export { MockChannelAdapter } from './mock.adapter';
export { FacebookAdapter } from './facebook.adapter';
export { TikTokAdapter } from './tiktok.adapter';
export { YouTubeAdapter } from './youtube.adapter';
export { ZaloAdapter, isWithinZaloBroadcastWindowUtc7 } from './zalo.adapter';
export { InstagramAdapter } from './instagram.adapter';
export { ThreadsAdapter } from './threads.adapter';
export { UniversalWebhookAdapter } from './universal-webhook.adapter';

export type AdapterMap = Record<ChannelId, ChannelAdapter>;

export function createDefaultAdapterRegistry(overrides?: Partial<AdapterMap>): AdapterMap {
  return {
    facebook: overrides?.facebook ?? new FacebookAdapter(),
    tiktok: overrides?.tiktok ?? new TikTokAdapter(),
    youtube: overrides?.youtube ?? new YouTubeAdapter(),
    zalo: overrides?.zalo ?? new ZaloAdapter(),
    instagram: overrides?.instagram ?? new InstagramAdapter(),
    threads: overrides?.threads ?? new ThreadsAdapter(),
  };
}

export function createMockAdapterRegistry(
  options?: ConstructorParameters<typeof MockChannelAdapter>[1]
): AdapterMap {
  return {
    facebook: new MockChannelAdapter('facebook', options),
    tiktok: new MockChannelAdapter('tiktok', options),
    youtube: new MockChannelAdapter('youtube', options),
    zalo: new MockChannelAdapter('zalo', options),
    instagram: new MockChannelAdapter('instagram', options),
    threads: new MockChannelAdapter('threads', options),
  };
}
