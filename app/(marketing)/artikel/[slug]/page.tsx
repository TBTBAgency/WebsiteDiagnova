import React from "react";
import { isBuiltinPageDisabled } from "@/lib/models/page-settings.model";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, UserRound } from "lucide-react";
import { getPublishedArticleBySlug } from "@/lib/models/article.model";
import { ArticleContent } from "@/components/article/ArticleContent";

export const revalidate = 60;

type Params = { params: { slug: string } };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const article = await getPublishedArticleBySlug(params.slug);
  if (!article) return { title: "Artikel tidak ditemukan — Diagnova", robots: { index: false } };
  const description = article.excerpt || article.content.replace(/[#*>\[\]()!_-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  return {
    title: `${article.title} — Diagnova`,
    description,
    alternates: { canonical: `/artikel/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.title,
      description,
      publishedTime: article.publishedAt ?? undefined,
      images: article.coverImage ? [{ url: article.coverImage }] : undefined,
    },
  };
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
}

export default async function ArticleDetailPage({ params }: Params) {
  // Halaman Artikel dinonaktifkan admin (Kelola Halaman) → 404.
  if (await isBuiltinPageDisabled("artikel")) notFound();
  const article = await getPublishedArticleBySlug(params.slug);
  if (!article) notFound();

  return (
    <article className="bg-white pt-[calc(112px+var(--announcement-bar-height,0px))] lg:pt-[calc(132px+var(--announcement-bar-height,0px))] pb-16 sm:pb-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Link
          href="/artikel"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2568BA] hover:text-[#1D5496]"
        >
          <ArrowLeft className="h-4 w-4" />
          Semua artikel
        </Link>

        <header className="mt-5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-slate-900">
            {article.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" />
              {formatDate(article.publishedAt || article.createdAt)}
            </span>
            {article.authorName && (
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-4 w-4" />
                {article.authorName}
              </span>
            )}
          </div>
          {article.excerpt && <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600">{article.excerpt}</p>}
        </header>

        {article.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.coverImage}
            alt={article.title}
            className="mt-8 aspect-[16/9] w-full rounded-2xl border border-slate-200 object-cover"
          />
        )}

        <div className="mt-8">
          <ArticleContent content={article.content} />
        </div>

        {/* Ajakan demo */}
        <aside className="mt-12 rounded-2xl border border-blue-200/70 bg-gradient-to-br from-[#DCEBFA] via-[#ECF4FD] to-[#F8FBFF] p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-slate-900">Ingin melihat Diagnova secara langsung?</h2>
          <p className="mt-2 text-sm text-slate-600">
            Jadwalkan demo privat dan konsultasikan alur laboratorium Anda bersama tim kami.
          </p>
          <Link
            href="/request-demo"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#2568BA] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D5496]"
          >
            Jadwalkan Demo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </aside>
      </div>
    </article>
  );
}
