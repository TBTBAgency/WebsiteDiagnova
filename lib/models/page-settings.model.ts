import { z } from "zod";
import { db } from "@/lib/db";
import { recordAuditLog } from "@/lib/models/audit.model";
import { CmsLayoutError, writeLayoutRow } from "@/lib/models/cms-layout.model";
import { reorderCmsNavigationMenu, withCmsHubWriteLock } from "@/lib/models/cms.model";
import { MANAGED_PAGES, PAGE_SETTINGS_KEY, isCustomPageKey, slugFromCustomPageKey, type ManagedPageKey } from "@/lib/cms-layout";

/**
 * Pengaturan daftar halaman (satu baris cms_sections, sectionKey = "page_settings"):
 *   extraContent = { order: string[], disabled: ManagedPageKey[] }
 * - order    : urutan tab halaman di admin (halaman bawaan + kustom).
 * - disabled : halaman BAWAAN yang dinonaktifkan → 404 di publik, hilang dari sitemap,
 *              dan tautan navbar/footer ke halaman itu disembunyikan.
 * Termasuk halaman non-CMS (Artikel). Homepage tidak dapat dinonaktifkan. Halaman kustom memakai status aktifnya sendiri.
 */

export interface PageSettings {
  order: string[];
  disabled: ManagedPageKey[];
  updatedAt: Date | null;
}

/** Halaman bawaan yang boleh dinonaktifkan (semua kecuali homepage). */
const TOGGLEABLE = new Set<string>(MANAGED_PAGES.filter((p) => p.key !== "home").map((p) => p.key));

function parse(extra: unknown): { order: string[]; disabled: ManagedPageKey[] } {
  const obj = (extra && typeof extra === "object" && !Array.isArray(extra) ? extra : {}) as Record<string, unknown>;
  const order = Array.isArray(obj.order) ? obj.order.filter((k): k is string => typeof k === "string") : [];
  const disabled = Array.isArray(obj.disabled)
    ? (obj.disabled.filter((k): k is ManagedPageKey => typeof k === "string" && TOGGLEABLE.has(k)) as ManagedPageKey[])
    : [];
  return { order, disabled };
}

export async function getPageSettings(): Promise<PageSettings> {
  const row = await db.cmsSection.findUnique({ where: { sectionKey: PAGE_SETTINGS_KEY } });
  return { ...parse(row?.extraContent), updatedAt: row?.updatedAt ?? null };
}

/** Halaman bawaan yang nonaktif; gagal memuat → dianggap semua aktif (tampilan tidak rusak). */
export async function getDisabledPages(): Promise<ManagedPageKey[]> {
  try {
    return (await getPageSettings()).disabled;
  } catch (error) {
    console.error("Gagal memuat pengaturan halaman, semua halaman dianggap aktif:", error);
    return [];
  }
}

export async function isBuiltinPageDisabled(page: ManagedPageKey): Promise<boolean> {
  return (await getDisabledPages()).includes(page);
}

/** Path publik halaman bawaan yang nonaktif (untuk menyaring tautan navbar/footer/sitemap). */
export async function getDisabledPagePaths(): Promise<string[]> {
  const disabled = await getDisabledPages();
  // Halaman kustom yang nonaktif juga disembunyikan dari navbar/footer.
  const inactiveCustom = await db.cmsSection
    .findMany({ where: { sectionKey: { startsWith: "cpage_" }, isPublished: false }, select: { sectionKey: true } })
    .then((rows) => rows.map((r) => `/${slugFromCustomPageKey(r.sectionKey)}`))
    .catch(() => [] as string[]);
  return [...MANAGED_PAGES.filter((p) => disabled.includes(p.key)).map((p) => p.path), ...inactiveCustom];
}

/** Ganti key halaman di urutan tersimpan (dipakai saat URL halaman kustom diubah). */
export async function renamePageInOrder(oldKey: string, newKey: string): Promise<void> {
  if (oldKey === newKey) return;
  const row = await db.cmsSection.findUnique({ where: { sectionKey: PAGE_SETTINGS_KEY } });
  if (!row) return;
  const { order, disabled } = parse(row.extraContent);
  if (!order.includes(oldKey)) return;
  await db.cmsSection.update({
    where: { sectionKey: PAGE_SETTINGS_KEY },
    data: { extraContent: { ...(row.extraContent as object), order: order.map((k) => (k === oldKey ? newKey : k)), disabled } },
  });
}

/** Mengurutkan daftar halaman (key) sesuai pengaturan; halaman baru/tak dikenal di akhir. */
export function sortByPageOrder<T extends { key: string }>(pages: T[], order: string[]): T[] {
  const rank = new Map(order.map((k, i) => [k, i]));
  return pages
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (rank.get(a.p.key) ?? 1000 + a.i) - (rank.get(b.p.key) ?? 1000 + b.i))
    .map(({ p }) => p);
}

/** Path publik sebuah halaman (bawaan atau kustom) dari key-nya. */
function pathOfPage(key: string): string | null {
  if (isCustomPageKey(key)) return `/${slugFromCustomPageKey(key)}`;
  return MANAGED_PAGES.find((p) => p.key === key)?.path ?? null;
}

/** Path tanpa anchor/query/garis miring akhir; null untuk URL luar & anchor homepage. */
export function menuPath(menu: { url?: unknown; sectionKey?: unknown }): string | null {
  if (menu.sectionKey) return null;
  const url = typeof menu.url === "string" ? menu.url.trim() : "";
  if (!url.startsWith("/")) return null;
  const path = (url.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  return path === "/" ? null : path;
}

/**
 * Menyamakan urutan menu utama navbar dengan urutan halaman: menu yang menuju sebuah halaman
 * menempati posisi menu-halaman sesuai urutan Kelola Halaman; menu lain (mis. Artikel, menu grup,
 * tautan luar) tetap di posisinya. Tidak melakukan apa pun bila navigasi belum pernah disimpan.
 */
export async function syncNavigationToPageOrder(order: string[], userId?: string): Promise<boolean> {
  const nav = await db.cmsSection.findUnique({ where: { sectionKey: "navigation" } });
  const menus = (nav?.extraContent as { menus?: unknown } | null)?.menus;
  if (!Array.isArray(menus) || menus.length < 2) return false;
  const sorted = [...(menus as { id: string; sortOrder: number; url?: unknown; sectionKey?: unknown }[])].sort(
    (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)
  );
  const rank = new Map(order.map((k, i) => [pathOfPage(k), i] as const).filter(([p]) => !!p));
  const slots = sorted.map((m, i) => ({ m, i, r: rank.get(menuPath(m)) })).filter((x) => x.r !== undefined);
  if (slots.length < 2) return false;
  const reordered = [...slots].sort((a, b) => a.r! - b.r!);
  const next = [...sorted];
  slots.forEach((slot, j) => (next[slot.i] = reordered[j].m));
  if (next.every((m, i) => m.id === sorted[i].id)) return false;
  await withCmsHubWriteLock(() => reorderCmsNavigationMenu(null, next.map((m) => m.id), userId));
  return true;
}

const saveSchema = z.object({
  order: z.array(z.string().max(80)).max(80),
  disabled: z.array(z.string().max(40)).max(20),
  baseUpdatedAt: z.union([z.string(), z.null()]).optional(),
});

export async function savePageSettings(input: unknown, userId?: string) {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) throw new CmsLayoutError("Data pengaturan halaman tidak valid.");
  const { order, disabled, baseUpdatedAt } = parsed.data;

  if (disabled.includes("home")) throw new CmsLayoutError("Homepage tidak dapat dinonaktifkan.");
  const unknownDisabled = disabled.filter((k) => !TOGGLEABLE.has(k));
  if (unknownDisabled.length) throw new CmsLayoutError(`Halaman tidak dikenal: ${unknownDisabled.join(", ")}.`);

  // Urutan hanya boleh berisi halaman bawaan atau halaman kustom yang ada, tanpa duplikat.
  const customKeys = new Set(
    (await db.cmsSection.findMany({ where: { sectionKey: { startsWith: "cpage_" } }, select: { sectionKey: true } })).map((r) => r.sectionKey)
  );
  const builtinKeys = new Set<string>(MANAGED_PAGES.map((p) => p.key));
  if (new Set(order).size !== order.length) throw new CmsLayoutError("Urutan halaman berisi duplikat.");
  const invalid = order.filter((k) => !(builtinKeys.has(k) || (isCustomPageKey(k) && customKeys.has(k))));
  if (invalid.length) throw new CmsLayoutError(`Halaman tidak ditemukan: ${invalid.join(", ")}. Muat ulang lalu coba lagi.`, 409);

  const { existing, saved } = await writeLayoutRow(
    PAGE_SETTINGS_KEY,
    baseUpdatedAt ?? null,
    (prev) => ({ ...prev, order, disabled: Array.from(new Set(disabled)) }),
    userId,
    "Pengaturan halaman sudah diubah admin lain. Muat ulang lalu coba lagi."
  );

  const before = parse(existing?.extraContent);
  await recordAuditLog({
    userId,
    action: "PAGE_SETTINGS_UPDATED",
    entity: "PageSettings",
    recordId: PAGE_SETTINGS_KEY,
    oldValue: existing ? before : null,
    newValue: { order, disabled },
  });

  // Urutan navbar mengikuti urutan halaman.
  const navReordered = await syncNavigationToPageOrder(order, userId).catch((error) => {
    console.error("Gagal menyamakan urutan navigasi dengan urutan halaman:", error);
    return false;
  });

  // Halaman yang status aktifnya berubah perlu dirender ulang.
  const changed = MANAGED_PAGES.filter((p) => before.disabled.includes(p.key) !== disabled.includes(p.key)).map((p) => p.path);
  return { settings: { ...parse(saved.extraContent), updatedAt: saved.updatedAt }, paths: changed, navReordered };
}
