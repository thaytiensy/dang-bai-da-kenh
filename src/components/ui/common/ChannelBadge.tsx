'use client';

import React from 'react';
import {
  AtSign,
  Camera,
  MessageCircle,
  Music2,
} from 'lucide-react';
import type { ChannelId } from '@/types/saas';
import { CHANNEL_META } from '@/utils/channelRules';

function FacebookIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function YoutubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3v6Z" />
    </svg>
  );
}

export const ChannelIcon: React.FC<{
  channel: ChannelId;
  className?: string;
}> = ({ channel, className = 'w-4 h-4' }) => {
  switch (channel) {
    case 'facebook':
      return <FacebookIcon className={className} />;
    case 'tiktok':
      return <Music2 className={className} />;
    case 'youtube':
      return <YoutubeIcon className={className} />;
    case 'instagram':
      return <Camera className={className} />;
    case 'threads':
      return <AtSign className={className} />;
    case 'zalo':
      return <MessageCircle className={className} />;
  }
};

export const ChannelBadge: React.FC<{
  channel: ChannelId;
  compact?: boolean;
}> = ({ channel, compact = false }) => {
  const meta = CHANNEL_META[channel];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${meta.badgeBgClass}`}
    >
      <ChannelIcon channel={channel} className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
};
