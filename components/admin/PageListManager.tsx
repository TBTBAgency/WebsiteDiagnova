"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Lock, PencilLine, Save, Trash2 } from "lucide-react";
import { useAdminLang } from "@/components/admin/AdminLanguage";

/**
 * Kelola Halaman: urutan seluruh halaman (bawaan + kustom), aktif/nonaktif, edit, dan hapus.
 * - Halaman bawaan nonaktif → 404 di website, hilang dari sitemap, dan menu/footer yang menuju
 *   ke sana disembunyikan (lib/models/page-settings.model.ts). Homepage selalu aktif.
 * - Halaman kustom memakai status aktifnya sendiri (PATCH /api/admin/cms/pages) dan bisa dihapus.
 * - Halaman bawaan tidak dapat dihapus (halamannya bagian dari kode website) — nonaktifkan saja.
 */

export interface PageListItem {
  key: string;
  label: string;
  path: string;
  custom: boolean;
  isActive: boolean;
  layoutUpdatedAt: string | null;
}

interface Row extends PageListItem {
  locked: boolean;
}

export function PageListManager({
  pages,
  settingsUpdatedAt,
  onEdit,
  onChanged,
}: {
  pages: PageListItem[];
  settingsUpdatedAt: string | null;
  onEdit: (key: string) => void;
  onChanged: (message: string) => Promise<void> | void;
}) {
  const { t } = useAdminLang();
  const initial = useMemo<Row[]>(() => pages.map((p) => ({ ...p, locked: p.key === "home" })), [pages]);
  const [rows, setRows] = useState<Row[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => setRows(initial), [initial]);

  const dirty =
    rows.map((r) => r.key).join("|") !== initial.map((r) => r.key).join("|") ||
    rows.some((r) => initial.find((i) => i.key === r.key)?.isActive !== r.isActive);

  const move = (index: number, dir: -1 | 1) =>
    setRows((list) => {
      const target = index + dir;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const toggle = (key: string) => setRows((list) => list.map((r) => (r.key === key && !r.locked ? { ...r, isActive: !r.isActive } : r)));

  const request = async (url: string, init: RequestInit) => {
    const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || t("Gagal menyimpan.", "Failed to save."));
    return json;
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await request("/api/admin/cms/page-settings", {
        method: "PUT",
        body: JSON.stringify({
          order: rows.map((r) => r.key),
          disabled: rows.filter((r) => !r.custom && !r.isActive).map((r) => r.key),
          baseUpdatedAt: settingsUpdatedAt,
        }),
      });
      // Status aktif halaman kustom disimpan di barisnya masing-masing.
      for (const r of rows) {
        const before = initial.find((i) => i.key === r.key);
        if (r.custom && before && before.isActive !== r.isActive) {
          await request("/api/admin/cms/pages", {
            method: "PATCH",
            body: JSON.stringify({ key: r.key, isActive: r.isActive, baseUpdatedAt: r.layoutUpdatedAt }),
          });
        }
      }
      await onChanged(t("Daftar halaman disimpan. Website diperbarui.", "Page list saved. Website updated."));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Gagal menyimpan.", "Failed to save."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: Row) => {
    if (dirty) {
      setError(t("Simpan atau batalkan perubahan urutan dulu sebelum menghapus halaman.", "Save or discard order changes before deleting a page."));
      return;
    }
    if (!window.confirm(t(`Hapus halaman "${row.label}" (${row.path}) secara permanen?`, `Permanently delete page "${row.label}" (${row.path})?`))) return;
    setError("");
    try {
      await request(`/api/admin/cms/pages?key=${encodeURIComponent(row.key)}`, { method: "DELETE" });
      await onChanged(t("Halaman dihapus.", "Page deleted."));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Gagal menghapus.", "Failed to delete."));
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3" data-testid="page-list-manager">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{t("Kelola Halaman", "Manage Pages")}</h2>
          <p className="text-[11px] text-slate-500">
            {t(
              "Atur urutan halaman, aktifkan/nonaktifkan, edit, atau hapus. Halaman nonaktif tidak bisa dibuka pengunjung dan menu yang menuju ke sana otomatis disembunyikan.",
              "Reorder, activate/deactivate, edit, or delete pages. Inactive pages cannot be opened by visitors and menu links to them are hidden automatically."
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {dirty && (
            <button
              type="button"
              onClick={() => setRows(initial)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t("Batal", "Discard")}
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            data-testid="save-page-list"
            className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? t("Menyimpan…", "Saving…") : t("Simpan Daftar Halaman", "Save Page List")}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="text-[11px] text-red-700">{error}</p>}
      {dirty && !error && <p className="text-[11px] text-amber-700">{t("Perubahan daftar halaman belum disimpan.", "Page list changes have not been saved.")}</p>}

      <ol className="space-y-1.5">
        {rows.map((r, index) => (
          <li
            key={r.key}
            data-testid={`page-row-${r.key}`}
            className={"flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 " + (r.isActive ? "border-slate-200 bg-white" : "border-dashed border-slate-300 bg-slate-50/70")}
          >
            <span className="w-6 text-center text-xs font-bold text-slate-400">{index + 1}</span>
            <div className="flex-1 min-w-[160px]">
              <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                {r.locked && <Lock className="h-3 w-3 text-slate-400" />}
                {r.label}
                <span className={"px-1.5 py-0.5 rounded text-[10px] font-bold " + (r.custom ? "bg-[#EEF4FF] text-[#0E56D8]" : "bg-slate-100 text-slate-500")}>
                  {r.custom ? t("KUSTOM", "CUSTOM") : t("BAWAAN", "BUILT-IN")}
                </span>
              </p>
              <p className="text-[11px] text-slate-500">{r.path}</p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label={t("Naikkan", "Move up")} onClick={() => move(index, -1)} disabled={index === 0}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-30 hover:bg-slate-50" data-testid={`page-up-${r.key}`}>
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" aria-label={t("Turunkan", "Move down")} onClick={() => move(index, 1)} disabled={index === rows.length - 1}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-30 hover:bg-slate-50" data-testid={`page-down-${r.key}`}>
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={r.locked}
                onClick={() => toggle(r.key)}
                data-testid={`page-toggle-${r.key}`}
                title={r.locked ? t("Homepage selalu aktif", "The homepage is always active") : undefined}
                className={
                  "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border disabled:opacity-40 " +
                  (r.isActive ? "border-emerald-200 text-emerald-700 bg-emerald-50" : "border-slate-300 text-slate-600 bg-white")
                }
              >
                {r.isActive ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {r.isActive ? t("Aktif", "Active") : t("Nonaktif", "Inactive")}
              </button>
              <button
                type="button"
                onClick={() => onEdit(r.key)}
                data-testid={`page-edit-${r.key}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <PencilLine className="h-3.5 w-3.5" /> {t("Edit", "Edit")}
              </button>
              {r.isActive && (
                <a href={r.path} target="_blank" rel="noreferrer" aria-label={t("Lihat halaman", "View page")}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {r.custom ? (
                <button type="button" aria-label={t("Hapus halaman", "Delete page")} onClick={() => remove(r)} data-testid={`page-delete-${r.key}`}
                  className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span
                  className="p-1.5 rounded-lg border border-slate-100 text-slate-300 cursor-not-allowed"
                  title={t("Halaman bawaan tidak bisa dihapus — nonaktifkan saja.", "Built-in pages cannot be deleted — deactivate instead.")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
