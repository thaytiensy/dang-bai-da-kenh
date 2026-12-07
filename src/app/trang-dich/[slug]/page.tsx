import React from 'react';
import { notFound } from 'next/navigation';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { appRuntime } from '@/lib/services/app-runtime';
import { PublicLandingCtaButton } from '@/components/ui/products/PublicLandingCtaButton';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ slug: string }> };

export default async function TrangDichCongKhai({ params }: PageProps) {
  const { slug } = await params;
  const page = await appRuntime.getPublicLandingPageBySlug(slug, true);
  if (!page) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 py-10 px-4">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
          {page.heroImageUrl ? (
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={page.heroImageUrl}
                alt={page.title}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div
              className="h-28 w-full flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${page.themeColor}, #0f172a)`,
              }}
            >
              <Sparkles className="w-8 h-8 text-white/90" />
            </div>
          )}

          <div className="p-6 sm:p-7 space-y-5">
            <div className="space-y-2 text-center">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                {page.title}
              </h1>
              {page.subtitle && (
                <p className="text-sm text-slate-600 leading-relaxed">{page.subtitle}</p>
              )}
            </div>

            {page.highlights.length > 0 && (
              <ul className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                {page.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            <PublicLandingCtaButton
              slug={page.slug}
              href={page.ctaUrl}
              label={page.ctaLabel}
              themeColor={page.themeColor}
              variant="primary"
            />

            {page.links.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 text-center">
                  Liên kết nhanh khác
                </p>
                {page.links.map((lnk, idx) => (
                  <PublicLandingCtaButton
                    key={idx}
                    slug={page.slug}
                    href={lnk.url}
                    label={lnk.label}
                    badge={lnk.badge}
                    variant="secondary"
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          Trang giới thiệu chiến dịch · Đăng Bài Đa Kênh
        </p>
      </div>
    </main>
  );
}
