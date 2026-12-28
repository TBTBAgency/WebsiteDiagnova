import React from "react";
import { notFound } from "next/navigation";
import { isBuiltinPageDisabled } from "@/lib/models/page-settings.model";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CalendarDays, Newspaper } from "lucide-react";
import { getPublishedArticles } from "@/lib/models/article.model";

// Disegarkan maksimal tiap 60 detik, dan segera setelah admin menyimpan (revalidatePath).
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Artikel — Diagnova",
  description: "Artikel, wawasan, dan kabar terbaru seputar laboratorium klinik dan sistem informasi laboratorium dari Diagnova.",
  alternates: { canonical: "/artikel" },
};

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
}

export default async function ArticlesPage() {
  // Halaman Artikel dinonaktifkan admin (Kelola Halaman) → 404.
  if (await isBuiltinPageDisabled("artikel")) notFound();
  const articles = await getPublishedArticles();

  return (
    <div className="bg-white pt-[calc(112px+var(--announcement-bar-height,0px))] lg:pt-[calc(132px+var(--announcement-bar-height,0px))] pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="relative overflow-hidden rounded-[24px] sm:rounded-[32px] border border-blue-200/70 bg-gradient-to-br from-[#DCEBFA] via-[#ECF4FD] to-[#F8FBFF] px-6 py-10 sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -top-24 -right-16 h-[360px] w-[360px] rounded-full bg-[#56ADE2]/25 blur-[100px]" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white/80 px-3 py-1 text-xs font-semibold text-[#2568BA]">
              <Newspaper className="h-3.5 w-3.5" />
              Artikel
            </span>
            <h1 className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Wawasan &amp; Kabar Terbaru
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Artikel seputar laboratorium klinik, alur kerja LIS, dan transformasi digital layanan kesehatan dari tim Diagnova.
            </p>
          </div>
        </header>

        {/* Daftar artikel */}
        {articles.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
            <Newspaper className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-slate-700">Belum ada artikel yang diterbitkan.</p>
            <p className="mt-1 text-xs text-slate-500">Silakan kembali lagi nanti.</p>
          </div>
        ) : (
          <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/artikel/${a.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_-16px_rgba(15,23,42,0.25)] transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_14px_32px_-16px_rgba(37,104,186,0.35)]"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#DCEBFA] to-[#F8FBFF]">
                    {a.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.coverImage}
                        alt={a.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Newspaper className="h-10 w-10 text-[#2568BA]/40" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {formatDate(a.publishedAt || a.createdAt)}
                    </p>
                    <h2 className="mt-2 font-display text-lg font-bold leading-snug text-slate-900 group-hover:text-[#2568BA]">
                      {a.title}
                    </h2>
                    {a.excerpt && <p className="mt-2 line-clamp-3 text-sm text-slate-600">{a.excerpt}</p>}
                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-[#2568BA]">
                      Baca selengkapnya
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
