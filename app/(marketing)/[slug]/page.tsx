import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCustomPage } from "@/lib/models/custom-page.model";
import CustomPageClient from "./CustomPageClient";

/**
 * Halaman kustom buatan admin (Halaman & Section › Tambah Halaman), mis. /tentang-kami.
 * Rute statis lain (/platform, /artikel, ...) selalu didahulukan Next.js; slug yang tidak
 * terdaftar atau nonaktif menghasilkan 404 biasa.
 * ISR 60 detik + disegarkan saat admin menyimpan halaman.
 */
export const revalidate = 60;

type Params = { params: { slug: string } };

const load = (slug: string) =>
  getPublicCustomPage(slug).catch((err) => {
    console.error(`Gagal memuat halaman kustom /${slug}:`, err);
    return null;
  });

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = await load(params.slug);
  if (!page) return { title: "Halaman tidak ditemukan", robots: { index: false } };
  const description = (page.hero.subtitleId || page.hero.subtitleEn || "").replace(/\s+/g, " ").trim().slice(0, 160) || undefined;
  return {
    // Template judul di app/layout.tsx menambahkan " | Diagnova".
    title: page.nameId,
    description,
    alternates: { canonical: `/${page.slug}` },
    openGraph: { title: page.nameId, description },
  };
}

export default async function CustomPage({ params }: Params) {
  const page = await load(params.slug);
  if (!page) notFound();
  return <CustomPageClient page={page} />;
}
