import { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/models/article.model";
import { listActiveCustomPages } from "@/lib/models/custom-page.model";
import { getDisabledPagePaths } from "@/lib/models/page-settings.model";

// Daftar artikel berasal dari database: disegarkan saat admin menyimpan artikel, atau tiap jam.
export const revalidate = 3600;

/**
 * Hanya URL kanonik yang benar-benar dirender. Sub-halaman lama (/platform/workflow,
 * /solutions/[slug], /modules/[slug], /integration/[slug], /nova-ai/how-it-works, ...)
 * dialihkan (redirect) ke anchor pada halaman induk lewat next.config.mjs, sehingga
 * tidak dimasukkan ke sitemap.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://diagnova.id";

  // Halaman bawaan yang dinonaktifkan admin tidak dimasukkan.
  const disabledPaths = await getDisabledPagePaths();
  const pages: MetadataRoute.Sitemap = ["", "/platform", "/solutions", "/modules", "/nova-ai", "/integration", "/request-demo", "/artikel"]
    .filter((route) => !disabledPaths.includes(route))
    .map(
    (route) => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1.0 : 0.8,
    })
  );

  // Sitemap tetap tersedia walau database sedang tidak dapat dihubungi.
  const articles = disabledPaths.includes("/artikel") ? [] : await getPublishedArticles().catch(() => []);
  const articlePages: MetadataRoute.Sitemap = articles.map((a) => ({
    url: `${baseUrl}/artikel/${a.slug}`,
    lastModified: new Date(a.updatedAt),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // Halaman kustom buatan admin yang aktif.
  const customPages = await listActiveCustomPages().catch(() => []);
  const customPageEntries: MetadataRoute.Sitemap = customPages.map((p) => ({
    url: `${baseUrl}/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...pages, ...customPageEntries, ...articlePages];
}
