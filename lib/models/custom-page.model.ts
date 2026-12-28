import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { recordAuditLog } from "@/lib/models/audit.model";
import { assertNotStale } from "@/lib/models/site-content.model";
import { getAdminLoginPath, RESERVED_SEGMENTS } from "@/lib/admin-route";
import {
  CUSTOM_PAGE_PREFIX,
  CUSTOM_PAGE_SECTIONS,
  CUSTOM_PAGE_SLUG_PATTERN,
  customPageKey,
  isCustomPageKey,
  resolveLayoutForDefinition,
  slugFromCustomPageKey,
  type ResolvedSection,
  type StoredSection,
} from "@/lib/cms-layout";
import { CmsLayoutError, buildStoredSections, sectionSchema, writeLayoutRow } from "@/lib/models/cms-layout.model";
import { syncCustomPageNav } from "@/lib/models/custom-page-nav.model";

/**
 * Halaman kustom yang dibuat admin (menu Halaman & Section › Tambah Halaman).
 * Penyimpanan: satu baris cms_sections per halaman — lihat catatan di lib/cms-layout.ts.
 */

/** Batas jumlah halaman kustom agar CMS tetap terkelola. */
export const MAX_CUSTOM_PAGES = 30;

/** Segmen URL tambahan yang tidak boleh dipakai halaman kustom (selain RESERVED_SEGMENTS). */
const EXTRA_RESERVED = ["login", "logout", "masuk", "dashboard", "lis", "next", "static", "public", "home", "index", "halaman-tidak-ditemukan", "not-found", "404", "500"];

type CmsRow = NonNullable<Awaited<ReturnType<typeof db.cmsSection.findUnique>>>;

interface CustomPageExtra {
  nameId?: string;
  nameEn?: string;
  sections?: StoredSection[];
}

const extraOf = (row: CmsRow): CustomPageExtra =>
  (row.extraContent && typeof row.extraContent === "object" && !Array.isArray(row.extraContent) ? row.extraContent : {}) as CustomPageExtra;

function definitionFor(row: CmsRow) {
  const extra = extraOf(row);
  const slug = slugFromCustomPageKey(row.sectionKey);
  return {
    key: row.sectionKey,
    label: extra.nameId || slug,
    path: `/${slug}`,
    heroSectionKey: null,
    sections: CUSTOM_PAGE_SECTIONS,
  };
}

/** Data lengkap untuk editor admin (format sama dengan halaman bawaan di GET /api/admin/cms/layout). */
function toAdminPage(row: CmsRow) {
  const extra = extraOf(row);
  const def = definitionFor(row);
  return {
    key: row.sectionKey,
    custom: true as const,
    slug: slugFromCustomPageKey(row.sectionKey),
    label: extra.nameId || def.label,
    nameId: extra.nameId || "",
    nameEn: extra.nameEn || "",
    path: def.path,
    isActive: row.isPublished,
    heroSectionKey: null,
    layoutSaved: true,
    layoutUpdatedAt: row.updatedAt,
    hero: {
      badgeId: row.badgeId || "",
      badgeEn: row.badgeEn || "",
      titleId: row.titleId || "",
      titleEn: row.titleEn || "",
      subtitleId: row.subtitleId || "",
      subtitleEn: row.subtitleEn || "",
    },
    sections: resolveLayoutForDefinition(def, row.extraContent),
  };
}

export type CustomPageAdminData = ReturnType<typeof toAdminPage>;

export async function listCustomPagesForAdmin(): Promise<CustomPageAdminData[]> {
  const rows = await db.cmsSection.findMany({
    where: { sectionKey: { startsWith: CUSTOM_PAGE_PREFIX } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toAdminPage);
}

/** Halaman kustom yang aktif — untuk sitemap dan saran URL menu navigasi. */
export async function listActiveCustomPages(): Promise<{ slug: string; nameId: string; nameEn: string; updatedAt: Date }[]> {
  const rows = await db.cmsSection.findMany({
    where: { sectionKey: { startsWith: CUSTOM_PAGE_PREFIX }, isPublished: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((r) => {
    const extra = extraOf(r);
    return { slug: slugFromCustomPageKey(r.sectionKey), nameId: extra.nameId || "", nameEn: extra.nameEn || "", updatedAt: r.updatedAt };
  });
}

export interface PublicCustomPage {
  slug: string;
  nameId: string;
  nameEn: string;
  hero: { badgeId: string | null; badgeEn: string | null; titleId: string | null; titleEn: string | null; subtitleId: string | null; subtitleEn: string | null };
  layout: ResolvedSection[];
  cta: { section?: unknown } | null;
}

/**
 * Data halaman kustom untuk website publik; null bila tidak ada / nonaktif (→ 404).
 * Section kustom yang disembunyikan tidak dikirim ke browser.
 */
export async function getPublicCustomPage(slug: string): Promise<PublicCustomPage | null> {
  if (!CUSTOM_PAGE_SLUG_PATTERN.test(slug)) return null;
  const [row, ctaRow] = await Promise.all([
    db.cmsSection.findUnique({ where: { sectionKey: customPageKey(slug) } }),
    db.cmsSection.findUnique({ where: { sectionKey: "cta" } }).catch(() => null),
  ]);
  if (!row || !row.isPublished) return null;
  const extra = extraOf(row);
  const layout = resolveLayoutForDefinition(definitionFor(row), row.extraContent)
    .filter((s) => s.isActive || s.type === "builtin")
    .map(({ key, type, isActive, sortOrder, content, locked }) => ({
      key,
      type,
      isActive,
      sortOrder,
      locked,
      label: "",
      ...(content && isActive && { content }),
    }));
  const cta =
    ctaRow && ctaRow.isPublished
      ? {
          section: {
            sectionKey: ctaRow.sectionKey,
            badgeId: ctaRow.badgeId,
            badgeEn: ctaRow.badgeEn,
            titleId: ctaRow.titleId,
            titleEn: ctaRow.titleEn,
            subtitleId: ctaRow.subtitleId,
            subtitleEn: ctaRow.subtitleEn,
            extraContent: ctaRow.extraContent,
            isPublished: ctaRow.isPublished,
          },
        }
      : null;
  return {
    slug,
    nameId: extra.nameId || slug,
    nameEn: extra.nameEn || extra.nameId || slug,
    hero: {
      badgeId: row.badgeId,
      badgeEn: row.badgeEn,
      titleId: row.titleId,
      titleEn: row.titleEn,
      subtitleId: row.subtitleId,
      subtitleEn: row.subtitleEn,
    },
    layout,
    cta,
  };
}

// ------------------------------------------------------------------
// Validasi
// ------------------------------------------------------------------

const text = (max: number) => z.string().trim().max(max, `Maksimal ${max} karakter`);

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(CUSTOM_PAGE_SLUG_PATTERN, "URL hanya boleh huruf kecil, angka, dan tanda hubung (2–40 karakter), tanpa tanda hubung di awal/akhir");

const heroSchema = z
  .object({
    badgeId: text(120).optional(),
    badgeEn: text(120).optional(),
    titleId: text(300).optional(),
    titleEn: text(300).optional(),
    subtitleId: text(1500).optional(),
    subtitleEn: text(1500).optional(),
  })
  .strict();

const createSchema = z.object({
  slug: slugSchema,
  nameId: text(80).min(2, "Nama halaman (ID) minimal 2 karakter"),
  nameEn: text(80).optional(),
});

const updateSchema = z.object({
  key: z.string().refine(isCustomPageKey, "Halaman tidak dikenal"),
  slug: slugSchema.optional(),
  nameId: text(80).min(2, "Nama halaman (ID) minimal 2 karakter").optional(),
  nameEn: text(80).optional(),
  isActive: z.boolean().optional(),
  hero: heroSchema.optional(),
  baseUpdatedAt: z.unknown().optional(),
});

function firstIssue(error: z.ZodError, prefix: string): never {
  const issue = error.issues[0];
  throw new CmsLayoutError(`${prefix}: ${issue.message}`);
}

/** URL tidak boleh bentrok dengan halaman bawaan, area sistem, atau path login admin rahasia. */
function assertSlugAvailable(slug: string) {
  if (RESERVED_SEGMENTS.has(slug) || EXTRA_RESERVED.includes(slug)) {
    throw new CmsLayoutError(`URL "/${slug}" sudah dipakai oleh halaman bawaan atau sistem. Pilih URL lain.`, 409);
  }
  const secret = getAdminLoginPath();
  if (secret && secret.slice(1).toLowerCase() === slug) {
    throw new CmsLayoutError(`URL "/${slug}" tidak dapat dipakai. Pilih URL lain.`, 409);
  }
}

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// ------------------------------------------------------------------
// Tulis
// ------------------------------------------------------------------

export async function createCustomPage(input: unknown, userId?: string) {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) firstIssue(parsed.error, "Data halaman tidak valid");
  const { slug, nameId, nameEn } = parsed.data;
  assertSlugAvailable(slug);

  const count = await db.cmsSection.count({ where: { sectionKey: { startsWith: CUSTOM_PAGE_PREFIX } } });
  if (count >= MAX_CUSTOM_PAGES) throw new CmsLayoutError(`Maksimal ${MAX_CUSTOM_PAGES} halaman kustom.`, 409);

  const sections: StoredSection[] = CUSTOM_PAGE_SECTIONS.map((s, i) => ({ key: s.key, type: "builtin", isActive: true, sortOrder: (i + 1) * 10 }));
  let row: CmsRow;
  try {
    row = await db.cmsSection.create({
      data: {
        sectionKey: customPageKey(slug),
        titleId: nameId,
        titleEn: nameEn || null,
        // Dibuat nonaktif agar admin dapat mengisi isinya dulu sebelum tampil di website.
        isPublished: false,
        extraContent: { nameId, nameEn: nameEn || "", sections } as unknown as Prisma.InputJsonValue,
        ...(userId && { updatedBy: userId }),
      },
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new CmsLayoutError(`URL "/${slug}" sudah dipakai halaman lain. Pilih URL lain.`, 409);
    throw e;
  }

  await recordAuditLog({
    userId,
    action: "CUSTOM_PAGE_CREATED",
    entity: "CustomPage",
    recordId: row.sectionKey,
    newValue: { slug, nameId, nameEn: nameEn || null, isActive: false },
  });

  return { page: toAdminPage(row), paths: [`/${slug}`] };
}

/** Ubah pengaturan halaman: nama, URL, aktif/nonaktif, dan teks hero. */
export async function updateCustomPage(input: unknown, userId?: string) {
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) firstIssue(parsed.error, "Data halaman tidak valid");
  const { key, slug, nameId, nameEn, isActive, hero, baseUpdatedAt } = parsed.data;

  const existing = await db.cmsSection.findUnique({ where: { sectionKey: key } });
  if (!existing) throw new CmsLayoutError("Halaman tidak ditemukan. Muat ulang daftar halaman.", 404);
  const stale = "Halaman ini telah diubah oleh admin lain. Muat ulang lalu ulangi perubahan.";
  if (!assertNotStale(existing.updatedAt, baseUpdatedAt)) throw new CmsLayoutError(stale, 409);

  const oldSlug = slugFromCustomPageKey(key);
  const newSlug = slug ?? oldSlug;
  if (newSlug !== oldSlug) assertSlugAvailable(newSlug);

  const prevExtra = extraOf(existing);
  const nextExtra: CustomPageExtra = {
    ...prevExtra,
    ...(nameId !== undefined && { nameId }),
    ...(nameEn !== undefined && { nameEn }),
  };
  const heroData = hero
    ? Object.fromEntries(
        (["badgeId", "badgeEn", "titleId", "titleEn", "subtitleId", "subtitleEn"] as const).map((f) => [f, hero[f] ? hero[f] : null])
      )
    : {};

  let res;
  try {
    res = await db.cmsSection.updateMany({
      where: { sectionKey: key, updatedAt: existing.updatedAt },
      data: {
        sectionKey: customPageKey(newSlug),
        ...heroData,
        ...(isActive !== undefined && { isPublished: isActive }),
        extraContent: nextExtra as unknown as Prisma.InputJsonValue,
        ...(userId && { updatedBy: userId }),
      },
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new CmsLayoutError(`URL "/${newSlug}" sudah dipakai halaman lain. Pilih URL lain.`, 409);
    throw e;
  }
  if (res.count !== 1) throw new CmsLayoutError(stale, 409);
  const saved = (await db.cmsSection.findUnique({ where: { sectionKey: customPageKey(newSlug) } }))!;

  await recordAuditLog({
    userId,
    action: "CUSTOM_PAGE_UPDATED",
    entity: "CustomPage",
    recordId: saved.sectionKey,
    oldValue: {
      slug: oldSlug,
      nameId: prevExtra.nameId ?? null,
      nameEn: prevExtra.nameEn ?? null,
      isActive: existing.isPublished,
      ...(hero && { hero: { badgeId: existing.badgeId, titleId: existing.titleId, subtitleId: existing.subtitleId } }),
    },
    newValue: {
      slug: newSlug,
      nameId: nextExtra.nameId ?? null,
      nameEn: nextExtra.nameEn ?? null,
      isActive: saved.isPublished,
      ...(hero && { hero: { badgeId: saved.badgeId, titleId: saved.titleId, subtitleId: saved.subtitleId } }),
    },
  });

  // Menu navbar halaman ini ikut diperbarui (tambah saat diaktifkan, ganti URL/nama).
  await syncCustomPageNav(
    {
      oldKey: key,
      newKey: saved.sectionKey,
      oldPath: `/${oldSlug}`,
      newPath: `/${newSlug}`,
      oldNameId: prevExtra.nameId,
      oldNameEn: prevExtra.nameEn,
      nameId: nextExtra.nameId || newSlug,
      nameEn: nextExtra.nameEn,
      activated: !existing.isPublished && saved.isPublished,
    },
    userId
  ).catch((error) => console.error("Gagal memperbarui menu navigasi halaman kustom:", error));

  return { page: toAdminPage(saved), paths: Array.from(new Set([`/${oldSlug}`, `/${newSlug}`])) };
}

/** Simpan urutan, tampil/sembunyi, dan section kustom halaman kustom. */
export async function saveCustomPageLayout(input: unknown, userId?: string) {
  const parsed = z
    .object({ page: z.string().refine(isCustomPageKey, "Halaman tidak dikenal"), sections: z.array(sectionSchema).max(40, "Maksimal 40 section per halaman") })
    .safeParse(input);
  if (!parsed.success) firstIssue(parsed.error, "Data tata letak tidak valid");
  const { page, sections } = parsed.data;

  const row = await db.cmsSection.findUnique({ where: { sectionKey: page } });
  if (!row) throw new CmsLayoutError("Halaman tidak ditemukan. Muat ulang daftar halaman.", 404);
  const def = definitionFor(row);
  const stored = buildStoredSections(def, sections);

  const { existing, saved } = await writeLayoutRow(
    page,
    (input as { baseUpdatedAt?: unknown })?.baseUpdatedAt,
    (prev) => ({ ...prev, sections: stored }),
    userId,
    "Tata letak halaman ini telah diubah oleh admin lain. Muat ulang lalu ulangi perubahan."
  );

  await recordAuditLog({
    userId,
    action: "UPDATE_PAGE_LAYOUT",
    entity: "CustomPage",
    recordId: page,
    oldValue: { sections: (existing?.extraContent as { sections?: unknown } | null)?.sections ?? null } as Record<string, unknown>,
    newValue: { sections: stored } as unknown as Record<string, unknown>,
  });

  return { page, sections: resolveLayoutForDefinition(def, saved.extraContent), path: def.path };
}

export async function deleteCustomPage(key: string, userId?: string) {
  if (!isCustomPageKey(key)) throw new CmsLayoutError("Halaman tidak dikenal.");
  const existing = await db.cmsSection.findUnique({ where: { sectionKey: key } });
  if (!existing) throw new CmsLayoutError("Halaman tidak ditemukan atau sudah dihapus.", 404);
  await db.cmsSection.delete({ where: { sectionKey: key } });
  const extra = extraOf(existing);
  const slug = slugFromCustomPageKey(key);
  await recordAuditLog({
    userId,
    action: "CUSTOM_PAGE_DELETED",
    entity: "CustomPage",
    recordId: key,
    oldValue: {
      slug,
      nameId: extra.nameId ?? null,
      isActive: existing.isPublished,
      hero: { badgeId: existing.badgeId, titleId: existing.titleId, subtitleId: existing.subtitleId },
      sections: (extra.sections ?? null) as unknown,
    } as Record<string, unknown>,
  });
  // Menu navbar yang menuju halaman ini ikut dihapus.
  await syncCustomPageNav(
    { oldKey: key, newKey: key, oldPath: `/${slug}`, newPath: `/${slug}`, nameId: extra.nameId || slug, activated: false, deleted: true },
    userId
  ).catch((error) => console.error("Gagal menghapus menu navigasi halaman kustom:", error));
  return { paths: [`/${slug}`] };
}

