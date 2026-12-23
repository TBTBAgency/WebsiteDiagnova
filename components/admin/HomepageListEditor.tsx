"use client";

import React from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useAdminLang } from "@/components/admin/AdminLanguage";
import { newListItemId } from "@/lib/cms-homepage-lists";

/**
 * Editor daftar item section homepage (langkah Alur Kerja, kartu Infrastruktur):
 * tambah, edit, hapus, naik/turun, aktif/nonaktif, dan pilih ikon.
 * Perubahan hanya di form; disimpan oleh tombol Simpan section masing-masing.
 */

export interface ListItem {
  id: string;
  icon?: string;
  titleId?: string;
  titleEn?: string;
  descriptionId?: string;
  descriptionEn?: string;
  isActive?: boolean;
  [key: string]: unknown;
}

export function HomepageListEditor({
  items,
  onChange,
  editorLang,
  iconOptions,
  defaultIcons,
  builtinIds,
  max,
  noun,
  idPrefix,
  testId,
}: {
  items: ListItem[];
  onChange: (items: ListItem[]) => void;
  editorLang: "ID" | "EN";
  iconOptions: readonly { value: string; label: string }[];
  defaultIcons: Record<string, string>;
  builtinIds: string[];
  max: number;
  noun: { id: string; en: string };
  idPrefix: string;
  testId: string;
}) {
  const { t } = useAdminLang();
  const nounT = t(noun.id, noun.en);
  const activeCount = items.filter((s) => s.isActive !== false).length;

  const set = (idx: number, patch: Partial<ListItem>) => onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange(next);
  };
  const remove = (idx: number) => {
    const it = items[idx];
    const label = (editorLang === "ID" ? it.titleId : it.titleEn) || it.titleId || it.titleEn || `${nounT} ${idx + 1}`;
    if (!window.confirm(t(`Hapus ${noun.id.toLowerCase()} "${label}"? Perubahan berlaku setelah disimpan.`, `Delete ${noun.en.toLowerCase()} "${label}"? The change applies after saving.`))) return;
    onChange(items.filter((_, i) => i !== idx));
  };
  const add = () =>
    onChange([
      ...items,
      { id: newListItemId(idPrefix), icon: iconOptions[0]?.value, titleId: "", titleEn: "", descriptionId: "", descriptionEn: "", isActive: true },
    ]);

  const lk = editorLang === "ID" ? "Id" : "En";

  return (
    <div className="space-y-3" data-testid={testId}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item, idx) => {
          const on = item.isActive !== false;
          const isLastActive = on && activeCount <= 1;
          const isNew = !builtinIds.includes(item.id);
          const missing = isNew && (!(item.titleId || item.titleEn) || !(item.descriptionId || item.descriptionEn));
          const icon = (item.icon as string) || defaultIcons[item.id] || "";
          return (
            <div
              key={item.id}
              data-testid={`${testId}-item-${idx}`}
              className={`rounded-xl border p-4 space-y-3 transition-opacity ${
                on ? "border-slate-200 bg-slate-50/50" : "border-dashed border-slate-300 bg-white opacity-70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#087BEE]">
                <span className="flex items-center gap-2">
                  {nounT} {idx + 1}
                  <span
                    className={`px-1.5 py-px rounded text-[10px] font-semibold border ${
                      on ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-300"
                    }`}
                  >
                    {on ? t("Aktif", "Active") : t("Nonaktif", "Inactive")}
                  </span>
                  {isNew && <span className="px-1.5 py-px rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">{t("BARU", "NEW")}</span>}
                </span>
                <span className="flex items-center gap-1">
                  <button type="button" aria-label={t("Naikkan", "Move up")} disabled={idx === 0} onClick={() => move(idx, -1)}
                    className="p-1 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30 hover:bg-slate-100">
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button type="button" aria-label={t("Turunkan", "Move down")} disabled={idx === items.length - 1} onClick={() => move(idx, 1)}
                    className="p-1 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30 hover:bg-slate-100">
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    data-testid={`${testId}-toggle-${idx}`}
                    disabled={isLastActive}
                    title={
                      isLastActive
                        ? t("Minimal satu harus aktif. Untuk menyembunyikan semuanya, nonaktifkan section.", "At least one must stay active. To hide all, deactivate the section.")
                        : undefined
                    }
                    onClick={() => set(idx, { isActive: !on })}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      on ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-100" : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                    }`}
                  >
                    {on ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    {on ? t("Nonaktifkan", "Deactivate") : t("Aktifkan", "Activate")}
                  </button>
                  <button
                    type="button"
                    aria-label={t("Hapus", "Delete")}
                    data-testid={`${testId}-delete-${idx}`}
                    disabled={items.length <= 1 || isLastActive}
                    title={items.length <= 1 ? t("Minimal harus ada satu.", "At least one is required.") : undefined}
                    onClick={() => remove(idx)}
                    className="p-1 rounded-lg border border-red-200 bg-white text-red-600 disabled:opacity-30 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("Ikon", "Icon")}</label>
                <select
                  value={icon}
                  onChange={(e) => set(idx, { icon: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                >
                  {iconOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("Judul", "Title")} ({editorLang})</label>
                <input
                  type="text"
                  maxLength={120}
                  data-testid={`${testId}-title-${idx}`}
                  value={(item[`title${lk}`] as string) || ""}
                  onChange={(e) => set(idx, { [`title${lk}`]: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("Deskripsi", "Description")} ({editorLang})</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  data-testid={`${testId}-desc-${idx}`}
                  value={(item[`description${lk}`] as string) || ""}
                  onChange={(e) => set(idx, { [`description${lk}`]: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                />
              </div>
              {missing && (
                <p className="text-[11px] text-amber-700">
                  {t(`${noun.id} baru wajib diisi judul dan deskripsi sebelum disimpan.`, `A new ${noun.en.toLowerCase()} needs a title and description before saving.`)}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        data-testid={`${testId}-add`}
        disabled={items.length >= max}
        onClick={add}
        className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <Plus className="h-3.5 w-3.5" />
        {items.length >= max ? t(`Maksimal ${max} ${noun.id.toLowerCase()}`, `Maximum ${max} ${noun.en.toLowerCase()}s`) : t(`Tambah ${noun.id}`, `Add ${noun.en}`)}
      </button>
    </div>
  );
}
