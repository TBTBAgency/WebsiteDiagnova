import React from "react";
import ModulesPageClient from "./ModulesPageClient";
import { notFound } from "next/navigation";
import { getInnerPageCmsData } from "@/lib/models/cms-layout.model";
import { isBuiltinPageDisabled } from "@/lib/models/page-settings.model";

// ISR: hero, tata letak section (urutan/aktif/teks header/section kustom) dan CTA diambil dari CMS;
// disegarkan tiap 60 detik dan saat admin menyimpan CMS. Gagal memuat => teks & urutan bawaan.
export const revalidate = 60;

export default async function ModulesPage() {
  // Halaman dinonaktifkan admin (Halaman & Section) → 404.
  if (await isBuiltinPageDisabled("modules")) notFound();
  const { cmsHero, layout, cta, content, workflow } = await getInnerPageCmsData("modules");
  return <ModulesPageClient cmsHero={cmsHero} layout={layout} cta={cta} content={content} workflow={workflow} />;
}
