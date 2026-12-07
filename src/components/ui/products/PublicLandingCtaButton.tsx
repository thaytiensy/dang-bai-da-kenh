'use client';

import React from 'react';
import { ExternalLink } from 'lucide-react';

interface PublicLandingCtaButtonProps {
  slug: string;
  href: string;
  label: string;
  themeColor?: string;
  badge?: string;
  variant?: 'primary' | 'secondary';
}

export const PublicLandingCtaButton: React.FC<PublicLandingCtaButtonProps> = ({
  slug,
  href,
  label,
  themeColor = '#4f46e5',
  badge,
  variant = 'primary',
}) => {
  const handleClick = () => {
    try {
      const payload = JSON.stringify({ slug });
      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/v1/landing-pages/track', blob);
      } else {
        void fetch('/api/v1/landing-pages/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        });
      }
    } catch {
      // ignore tracking errors on navigation
    }
  };

  if (variant === 'secondary') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-indigo-300 hover:bg-indigo-50/40 transition"
      >
        <span className="truncate">{label}</span>
        <div className="flex items-center gap-2 shrink-0">
          {badge && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              {badge}
            </span>
          )}
          <ExternalLink className="w-4 h-4 text-slate-400" />
        </div>
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      style={{ backgroundColor: themeColor }}
      className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-bold text-white shadow-lg hover:opacity-95 transition"
    >
      <span>{label}</span>
      <ExternalLink className="w-4 h-4" />
    </a>
  );
};
