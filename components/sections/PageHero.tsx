"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionBadge } from "@/components/ui/SectionBadge";
import { cn } from "@/lib/utils";
import type { ResolvedCmsHero } from "@/lib/cms-hero";
import { useLinkVisible } from "@/components/providers/HiddenPathsProvider";

export interface PageHeroMetric {
  value: string;
  label: string;
  sub: string;
}

export interface PageHeroProps {
  badge: string;
  badgeVariant?: "blue" | "dark" | "light" | "gray" | "white";
  title: React.ReactNode;
  subtitle: string;
  primaryCta?: {
    text: string;
    href: string;
    icon?: React.ReactNode;
  };
  secondaryCta?: {
    text: string;
    href: string;
  };
  metrics: PageHeroMetric[];
  className?: string;
  /** Teks dari CMS; bila terisi menggantikan badge/title/subtitle bawaan. */
  cms?: ResolvedCmsHero;
}

export function PageHero({
  badge,
  badgeVariant = "blue",
  title,
  subtitle,
  primaryCta: primaryCtaIn,
  secondaryCta: secondaryCtaIn,
  metrics,
  className,
  cms,
}: PageHeroProps) {
  // Tombol yang menuju halaman nonaktif (Kelola Halaman) tidak ditampilkan.
  const linkVisible = useLinkVisible();
  const primaryCta = primaryCtaIn && linkVisible(primaryCtaIn.href) ? primaryCtaIn : undefined;
  const secondaryCta = secondaryCtaIn && linkVisible(secondaryCtaIn.href) ? secondaryCtaIn : undefined;
  const heroBadge = cms?.badge ?? badge;
  // Judul dari CMS: baris baru (\n) dirender sebagai jeda baris pada layar sm ke atas
  const heroTitle = cms?.title
    ? cms.title.split("\n").map((line, i) => (
        <React.Fragment key={i}>
          {i > 0 && (
            <>
              {" "}
              <br className="hidden sm:inline" />
            </>
          )}
          {line}
        </React.Fragment>
      ))
    : title;
  const heroSubtitle = cms?.subtitle ?? subtitle;
  return (
    <section
      className={cn(
        // Desktop: minimal setinggi layar, tetapi boleh memanjang bila isi tidak muat (tidak pernah
        // memotong kartu statistik). Layar pendek (tinggi <= 860px) memakai jarak yang lebih rapat
        // (varian lg:[@media(max-height:860px)]) agar seluruh hero tetap terlihat tanpa zoom out.
        "relative w-full min-h-[600px] lg:min-h-[100dvh] pt-[calc(76px+var(--announcement-bar-height,0px))] lg:pt-[calc(96px+var(--announcement-bar-height,0px))] pb-3 sm:pb-4 px-3 sm:px-5 lg:px-6 bg-white flex flex-col transition-[padding-top] duration-300 ease-in-out",
        className
      )}
    >
      {/* ─── Framed Hero Card with Luminous Diagnova Blue Gradient ─── */}
      <div className="relative w-full flex-1 rounded-[24px] sm:rounded-[32px] lg:rounded-[36px] overflow-hidden bg-gradient-to-br from-[#DCEBFA] via-[#ECF4FD] to-[#F8FBFF] border border-blue-200/70 shadow-[0_14px_40px_-14px_rgba(37,104,186,0.12)] flex items-center justify-center px-5 py-9 sm:p-8 lg:p-12 lg:[@media(max-height:860px)]:py-6 lg:[@media(max-height:700px)]:!py-4">
        {/* Multi-layer Ambient Blue Gradient Glows */}
        <div className="absolute -top-36 -right-16 w-[520px] h-[520px] rounded-full bg-[#56ADE2]/25 blur-[115px] pointer-events-none z-0" />
        <div className="absolute -top-24 -left-24 w-[440px] h-[440px] rounded-full bg-[#2764B8]/12 blur-[120px] pointer-events-none z-0" />
        <div className="absolute -bottom-32 left-1/3 w-[480px] h-[480px] rounded-full bg-[#93C5FD]/25 blur-[110px] pointer-events-none z-0" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-white/75 via-white/25 to-transparent pointer-events-none z-0" />

        {/* Centered Content Wrapper: Perfectly balanced vertically with ample breathing room on top & bottom */}
        <div className="relative z-10 w-full max-w-[1560px] mx-auto px-0 sm:px-4 lg:px-10 my-auto flex flex-col items-center justify-center text-center">
          <div className="max-w-4xl mx-auto flex flex-col items-center w-full">
            {/* Section Badge */}
            <div className="mb-4 sm:mb-6 lg:[@media(max-height:860px)]:mb-3 lg:[@media(max-height:700px)]:!mb-2 animate-ll-hero" style={{ animationDelay: "0ms" }}>
              <SectionBadge variant={badgeVariant}>{heroBadge}</SectionBadge>
            </div>

            {/* Headline - Standardized font size & line-height */}
            <h1
              className="font-display text-3xl sm:text-5xl lg:text-[52px] xl:text-[54px] font-bold leading-[1.14] sm:leading-[1.16] tracking-tight text-slate-900 min-h-[72px] sm:min-h-[114px] lg:min-h-[126px] lg:[@media(max-height:860px)]:min-h-0 lg:[@media(max-height:860px)]:text-[42px] xl:[@media(max-height:860px)]:text-[44px] lg:[@media(max-height:700px)]:!text-[38px] xl:[@media(max-height:700px)]:!text-[38px] flex items-center justify-center animate-ll-hero"
              style={{ animationDelay: "80ms" }}
            >
              {heroTitle}
            </h1>

            {/* Subtitle - Generous breathing room, standardized typography */}
            <p
              className="mt-4 sm:mt-5 lg:[@media(max-height:860px)]:mt-3 text-sm sm:text-base lg:text-lg lg:[@media(max-height:860px)]:text-base leading-relaxed text-slate-500 max-w-2xl font-light min-h-[48px] sm:min-h-[56px] lg:[@media(max-height:860px)]:min-h-0 flex items-center justify-center animate-ll-hero"
              style={{ animationDelay: "160ms" }}
            >
              {heroSubtitle}
            </p>

            {/* CTA Buttons */}
            {(primaryCta || secondaryCta) && (
              <div
                className="mt-8 sm:mt-9 lg:[@media(max-height:860px)]:mt-5 lg:[@media(max-height:700px)]:!mt-4 flex flex-wrap items-center justify-center gap-3 sm:gap-4 animate-ll-hero"
                style={{ animationDelay: "240ms" }}
              >
                {primaryCta && (
                  <Link
                    href={primaryCta.href}
                    className="group relative inline-flex items-center justify-center gap-2 rounded-full bg-[#2764B8] hover:bg-[#1E5299] px-7 py-3 sm:px-8 sm:py-3.5 text-sm sm:text-base font-semibold text-white shadow-sm transition-all duration-200 active:scale-[0.98] overflow-hidden"
                  >
                    <span className="animate-shine-continuous" />
                    <span className="relative z-10">{primaryCta.text}</span>
                    <span className="relative z-10 transition-transform duration-200 group-hover:translate-x-1">
                      {primaryCta.icon || <ArrowRight className="h-4 w-4" />}
                    </span>
                  </Link>
                )}
                {secondaryCta && (
                  <a
                    href={secondaryCta.href}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200 px-6 py-3 sm:px-7 sm:py-3.5 text-sm sm:text-base font-semibold text-slate-700 transition-colors shadow-xs"
                  >
                    <span>{secondaryCta.text}</span>
                  </a>
                )}
              </div>
            )}

            {/* Architectural Hairline-Divided Hero Metric Strip (tidak dirender bila semua metrik dinonaktifkan) */}
            {metrics.length > 0 && (
            <div
              className="mt-10 sm:mt-12 lg:mt-14 lg:[@media(max-height:860px)]:mt-6 lg:[@media(max-height:700px)]:!mt-4 w-full max-w-4xl rounded-2xl bg-white/95 backdrop-blur-xs border border-slate-200/85 shadow-[0_4px_24px_-8px_rgba(15,23,42,0.06)] overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y divide-slate-200/75 lg:divide-y-0 lg:divide-x animate-ll-hero"
              style={{ animationDelay: "300ms" }}
            >
              {metrics.map((kpi, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "group px-5 py-4 sm:px-6 sm:py-5 lg:[@media(max-height:860px)]:py-3.5 lg:[@media(max-height:700px)]:!py-3 text-left transition-colors duration-200 hover:bg-[#F8FBFF]",
                    idx % 2 === 1 && "border-l border-slate-200/75 lg:border-l-0"
                  )}
                >
                  <p className="font-display text-2xl sm:text-[28px] lg:[@media(max-height:860px)]:text-2xl font-bold tracking-tight text-slate-900 group-hover:text-[#0073FC] transition-colors duration-200 tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="text-xs sm:text-[13px] font-semibold text-slate-800 mt-1">
                    {kpi.label}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {kpi.sub}
                  </p>
                </div>
              ))}
            </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
