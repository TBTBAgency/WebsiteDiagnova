import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/** Error domain yang dipetakan ke HTTP 4xx oleh route handler. */
export class ArticleError extends Error {
  constructor(
    message: string,
    public readonly httpStatus: 400 | 404 | 409 = 400
  ) {
    super(message);
    this.name = "ArticleError";
  }
}

export interface ArticleRecord {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  coverImage: string | null;
  authorName: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  /** Urutan tampil manual (1 = paling atas); null = otomatis, terbaru dulu. */
  sortOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Ringkasan untuk daftar (tanpa isi lengkap). */
export type ArticleSummary = Omit<ArticleRecord, "content">;

type ArticleRow = Prisma.ArticleGetPayload<object>;

function toRecord(row: ArticleRow): ArticleRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    coverImage: row.coverImage,
    authorName: row.authorName,
    isPublished: row.isPublished,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    sortOrder: row.sortOrder ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toSummary(row: ArticleRow): ArticleSummary {
  const { content: _content, ...rest } = toRecord(row);
  return rest;
}

/** "Tips Memilih LIS untuk RS!" -> "tips-memilih-lis-untuk-rs" */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150)
    .replace(/-+$/g, "");
}

/** Gambar cover: URL https (Vercel Blob) atau path unggahan lokal (/uploads/...). Tidak menerima javascript:, data:, dsb. */
const imageUrl = z
  .string()
  .trim()
  .max(500, "URL gambar terlalu panjang")
  .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//i.test(v), "URL gambar tidak valid")
  .optional()
  .nullable();

export const articleInputSchema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(200, "Judul maksimal 200 karakter"),
  slug: z
    .string()
    .trim()
    .max(150, "Slug maksimal 150 karakter")
    .regex(/^[a-z0-9-]*$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-)")
    .optional()
    .nullable(),
  excerpt: z.string().trim().max(400, "Ringkasan maksimal 400 karakter").optional().nullable(),
  content: z.string().trim().min(20, "Isi artikel minimal 20 karakter").max(100_000, "Isi artikel terlalu panjang"),
  coverImage: imageUrl,
  authorName: z.string().trim().max(100, "Nama penulis maksimal 100 karakter").optional().nullable(),
  isPublished: z.boolean().default(false),
  /** Kosong (null) = otomatis. Angka kecil tampil lebih dulu. */
  sortOrder: z
    .number({ invalid_type_error: "Urutan harus berupa angka" })
    .int("Urutan harus bilangan bulat")
    .min(1, "Urutan minimal 1")
    .max(9999, "Urutan maksimal 9999")
    .optional()
    .nullable(),
});

export type ArticleInput = z.infer<typeof articleInputSchema>;

/** Slug unik: bila sudah dipakai artikel lain, tambahkan -2, -3, ... */
async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = base || "artikel";
  for (let i = 1; i < 200; i++) {
    const candidate = i === 1 ? root : `${root.slice(0, 145)}-${i}`;
    const existing = await db.article.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!existing || existing.id === excludeId) return candidate;
  }
  throw new ArticleError("Tidak dapat membuat slug unik. Ubah judul atau slug artikel.", 409);
}

function emptyToNull(v: string | null | undefined): string | null {
  return v && v.trim() !== "" ? v.trim() : null;
}

/* ------------------------------------------------------------------ */
/* Publik                                                              */
/* ------------------------------------------------------------------ */

/**
 * Urutan tampil: artikel bernomor (sortOrder kecil dulu), lalu yang tanpa nomor, terbaru dulu.
 * Dipakai halaman publik dan daftar admin supaya admin melihat urutan yang sama dengan pengunjung.
 */
const DISPLAY_ORDER: Prisma.ArticleOrderByWithRelationInput[] = [
  { sortOrder: { sort: "asc", nulls: "last" } },
  { publishedAt: { sort: "desc", nulls: "last" } },
  { createdAt: "desc" },
];

/** Artikel terbit sesuai urutan tampil. */
export async function getPublishedArticles(): Promise<ArticleSummary[]> {
  const rows = await db.article.findMany({
    where: { isPublished: true },
    orderBy: DISPLAY_ORDER,
  });
  return rows.map(toSummary);
}

/** Artikel terbit berdasarkan slug; null bila tidak ada / masih draft. */
export async function getPublishedArticleBySlug(slug: string): Promise<ArticleRecord | null> {
  const row = await db.article.findUnique({ where: { slug } });
  if (!row || !row.isPublished) return null;
  return toRecord(row);
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export async function listArticlesForAdmin(): Promise<ArticleRecord[]> {
  const rows = await db.article.findMany({ orderBy: DISPLAY_ORDER });
  return rows.map(toRecord);
}

export async function getArticleById(id: string): Promise<ArticleRecord | null> {
  const row = await db.article.findUnique({ where: { id } });
  return row ? toRecord(row) : null;
}

export async function createArticle(input: ArticleInput, updatedBy?: string): Promise<ArticleRecord> {
  const slug = await uniqueSlug(slugify(input.slug || input.title));
  const row = await db.article.create({
    data: {
      slug,
      title: input.title,
      excerpt: emptyToNull(input.excerpt),
      content: input.content,
      coverImage: emptyToNull(input.coverImage),
      authorName: emptyToNull(input.authorName),
      isPublished: input.isPublished,
      publishedAt: input.isPublished ? new Date() : null,
      sortOrder: input.sortOrder ?? null,
      updatedBy: updatedBy ?? null,
    },
  });
  return toRecord(row);
}

export async function updateArticle(
  id: string,
  input: ArticleInput,
  updatedBy?: string
): Promise<{ article: ArticleRecord; previousSlug: string }> {
  const current = await db.article.findUnique({ where: { id } });
  if (!current) throw new ArticleError("Artikel tidak ditemukan.", 404);

  const slug = await uniqueSlug(slugify(input.slug || input.title), id);
  // Tanggal terbit diisi saat pertama kali diterbitkan, dan tidak berubah saat artikel disunting.
  const publishedAt = input.isPublished ? current.publishedAt ?? new Date() : current.publishedAt;

  const row = await db.article.update({
    where: { id },
    data: {
      slug,
      title: input.title,
      excerpt: emptyToNull(input.excerpt),
      content: input.content,
      coverImage: emptyToNull(input.coverImage),
      authorName: emptyToNull(input.authorName),
      isPublished: input.isPublished,
      publishedAt,
      sortOrder: input.sortOrder ?? null,
      updatedBy: updatedBy ?? null,
    },
  });
  return { article: toRecord(row), previousSlug: current.slug };
}

export async function deleteArticle(id: string): Promise<ArticleRecord> {
  const current = await db.article.findUnique({ where: { id } });
  if (!current) throw new ArticleError("Artikel tidak ditemukan.", 404);
  await db.article.delete({ where: { id } });
  return toRecord(current);
}

/**
 * Simpan urutan tampil seluruh artikel (tombol naik/turun di admin): orderedIds harus berisi
 * SEMUA artikel; sortOrder ditulis ulang 1..n dalam satu transaksi.
 */
export async function reorderArticles(orderedIds: unknown): Promise<void> {
  if (!Array.isArray(orderedIds) || orderedIds.some((x) => typeof x !== "string")) {
    throw new ArticleError("Urutan artikel tidak valid.", 400);
  }
  const ids = orderedIds as string[];
  const existing = await db.article.findMany({ select: { id: true } });
  if (ids.length !== existing.length || new Set(ids).size !== ids.length || !existing.every((a) => ids.includes(a.id))) {
    throw new ArticleError("Daftar artikel sudah berubah. Muat ulang lalu ulangi.", 409);
  }
  await db.$transaction(ids.map((id, i) => db.article.update({ where: { id }, data: { sortOrder: i + 1 } })));
}

/** Terbitkan / jadikan draft tanpa membuka editor. Tanggal terbit pertama dipertahankan. */
export async function setArticlePublished(id: string, isPublished: boolean, updatedBy?: string): Promise<ArticleRecord> {
  const current = await db.article.findUnique({ where: { id } });
  if (!current) throw new ArticleError("Artikel tidak ditemukan.", 404);
  const row = await db.article.update({
    where: { id },
    data: { isPublished, publishedAt: isPublished ? current.publishedAt ?? new Date() : current.publishedAt, updatedBy: updatedBy ?? null },
  });
  return toRecord(row);
}

/** Pesan pertama dari error validasi zod, untuk ditampilkan ke admin. */
export function firstZodMessage(error: z.ZodError): string {
  return error.issues[0]?.message || "Data artikel tidak valid.";
}
