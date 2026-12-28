import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { recordAuditLog } from "@/lib/models/audit.model";
import { withCmsHubWriteLock, type CmsNavMenu } from "@/lib/models/cms.model";
import { getPageSettings, menuPath, renamePageInOrder, syncNavigationToPageOrder } from "@/lib/models/page-settings.model";

/**
 * Menu navbar untuk halaman kustom, diurus otomatis:
 * - halaman diaktifkan & belum ada menu yang menuju ke sana → menu utama baru ditambahkan
 *   (posisinya mengikuti urutan Kelola Halaman);
 * - URL halaman diubah → tautan menu ikut diganti; nama diubah → label menu bawaan ikut diganti;
 * - halaman dihapus → menu yang menuju ke sana ikut dihapus.
 * Halaman nonaktif tidak dihapus dari menu, melainkan disembunyikan (getDisabledPagePaths).
 * Bila navigasi belum pernah disimpan di CMS (navbar memakai menu bawaan), tidak ada yang diubah.
 */
export interface CustomPageNavChange {
  oldKey: string;
  newKey: string;
  oldPath: string;
  newPath: string;
  oldNameId?: string;
  oldNameEn?: string;
  nameId: string;
  nameEn?: string;
  /** true bila halaman baru saja berubah menjadi aktif. */
  activated: boolean;
  deleted?: boolean;
}

function retarget(url: string, oldPath: string, newPath: string): string {
  return url === oldPath || url.startsWith(oldPath + "#") || url.startsWith(oldPath + "?") || url.startsWith(oldPath + "/")
    ? newPath + url.slice(oldPath.length)
    : url;
}

export async function syncCustomPageNav(change: CustomPageNavChange, userId?: string): Promise<boolean> {
  if (change.oldKey !== change.newKey && !change.deleted) await renamePageInOrder(change.oldKey, change.newKey);
  let added = false;
  const changed = await withCmsHubWriteLock(async () => {
    const nav = await db.cmsSection.findUnique({ where: { sectionKey: "navigation" } });
    const extra = (nav?.extraContent as { menus?: unknown } | null) || {};
    if (!nav || !Array.isArray(extra.menus)) return false;
    const before = JSON.stringify(extra.menus);
    let menus = (extra.menus as CmsNavMenu[]).map((m) => ({ ...m, submenus: [...(m.submenus || [])] }));
    const pointsTo = (m: { url?: unknown; sectionKey?: unknown }, path: string) => menuPath(m) === path;

    if (change.deleted) {
      menus = menus
        .filter((m) => !pointsTo(m, change.oldPath))
        .map((m) => ({ ...m, submenus: m.submenus.filter((s) => !pointsTo(s, change.oldPath)) }));
    } else {
      if (change.oldPath !== change.newPath) {
        menus = menus.map((m) => ({
          ...m,
          url: m.sectionKey ? m.url : retarget(m.url || "", change.oldPath, change.newPath),
          submenus: m.submenus.map((s) => ({ ...s, url: s.sectionKey ? s.url : retarget(s.url || "", change.oldPath, change.newPath) })),
        }));
      }
      // Label menu yang masih sama dengan nama lama halaman ikut diganti.
      menus = menus.map((m) =>
        pointsTo(m, change.newPath)
          ? {
              ...m,
              labelId: change.oldNameId && m.labelId === change.oldNameId ? change.nameId : m.labelId,
              labelEn:
                m.labelEn === (change.oldNameEn || change.oldNameId) ? change.nameEn || change.nameId : m.labelEn,
            }
          : m
      );
      const linked = menus.some((m) => pointsTo(m, change.newPath) || m.submenus.some((s) => pointsTo(s, change.newPath)));
      if (change.activated && !linked) {
        menus.push({
          id: `menu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          labelId: change.nameId,
          labelEn: change.nameEn || change.nameId,
          descriptionId: "",
          descriptionEn: "",
          url: change.newPath,
          sectionKey: null,
          sortOrder: menus.length + 1,
          isActive: true,
          submenus: [],
        });
        added = true;
      }
    }

    if (JSON.stringify(menus) === before) return false;
    menus = [...menus].sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)).map((m, i) => ({ ...m, sortOrder: i + 1 }));
    await db.cmsSection.update({
      where: { sectionKey: "navigation" },
      data: { extraContent: { ...extra, menus } as unknown as Prisma.InputJsonValue },
    });
    await recordAuditLog({
      userId,
      action: change.deleted ? "NAV_MENU_REMOVED_FOR_PAGE" : added ? "NAV_MENU_ADDED_FOR_PAGE" : "NAV_MENU_UPDATED_FOR_PAGE",
      entity: "CmsNavigation",
      recordId: "navigation",
      newValue: { page: change.newPath, oldPage: change.oldPath },
    });
    return true;
  });
  // Menu baru ditempatkan sesuai urutan halaman.
  if (added) {
    const { order } = await getPageSettings();
    if (order.length) await syncNavigationToPageOrder(order, userId);
  }
  return changed;
}
