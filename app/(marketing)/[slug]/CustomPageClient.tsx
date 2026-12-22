"use client";

import React from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { PageHero } from "@/components/sections/PageHero";
import { CTABanner } from "@/components/sections/CTABanner";
import { CmsSectionList, CmsSlot } from "@/components/cms/CmsSectionList";
import type { PublicCustomPage } from "@/lib/models/custom-page.model";

const pick = (id: string | null | undefined, en: string | null | undefined, lang: "ID" | "EN") => {
  const primary = lang === "ID" ? id : en;
  const secondary = lang === "ID" ? en : id;
  return (primary && primary.trim()) || (secondary && secondary.trim()) || "";
};

/** Hero + section kustom + CTA penutup bersama, sesuai tata letak dari CMS. */
export default function CustomPageClient({ page }: { page: PublicCustomPage }) {
  const { language } = useLanguage();
  const name = pick(page.nameId, page.nameEn, language);
  const title = pick(page.hero.titleId, page.hero.titleEn, language) || name;
  const badge = pick(page.hero.badgeId, page.hero.badgeEn, language) || name;
  const subtitle = pick(page.hero.subtitleId, page.hero.subtitleEn, language);

  return (
    <CmsSectionList layout={page.layout}>
      <CmsSlot id="hero">
        <PageHero
          badge={badge}
          title={title}
          subtitle={subtitle}
          metrics={[]}
          className="lg:min-h-[70dvh]"
          cms={{ badge, title, subtitle }}
        />
      </CmsSlot>
      <CmsSlot id="cta">
        <CTABanner initialData={page.cta ?? undefined} bgClassName="bg-white border-t border-slate-200/60" topColor="#FFFFFF" />
      </CmsSlot>
    </CmsSectionList>
  );
}
