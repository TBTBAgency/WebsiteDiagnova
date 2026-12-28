"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Eye, EyeOff, FilePlus2, Info, Save, Settings2, Trash2, X } from "lucide-react";
import { useAdminLang } from "@/components/admin/AdminLanguage";
import { CUSTOM_PAGE_SLUG_PATTERN, slugify } from "@/lib/cms-layout";

/**
 * Form halaman kustom di menu Halaman & Section:
 *  - NewCustomPageForm   : membuat halaman baru (nama + URL)
 *  - CustomPageSettings  : nama, URL, status aktif, teks hero, hapus halaman
 */

const inputCls =
  "w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-hidden";

export interface CustomPageHero {
  badgeId: string;
  badgeEn: string;
  titleId: string;
  titleEn: string;
  subtitleId: string;
  subtitleEn: string;
}

export interface CustomPageInfo {
  key: string;
  slug: string;
  nameId: string;
  nameEn: string;
  path: string;
  isActive: boolean;
  layoutUpdatedAt: string | null;
  hero: CustomPageHero;
}

async function send(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) throw new Error(json.message || "Gagal memproses permintaan.");
  return json;
}

function slugError(slug: string, t: (id: string, en: string) => string): string {
  if (!slug) return t("URL wajib diisi.", "URL is required.");
  if (!CUSTOM_PAGE_SLUG_PATTERN.test(slug))
    return t(
      "Gunakan huruf kecil, angka, dan tanda hubung (2–40 karakter), tanpa tanda hubung di awal/akhir.",
      "Use lowercase letters, numbers and hyphens (2–40 characters), not starting or ending with a hyphen."
    );
  return "";
}

function SlugInput({ value, onChange, testId }: { value: string; onChange: (v: string) => void; testId?: string }) {
  return (
    <div className="flex items-stretch rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-blue-500 overflow-hidden">
      <span className="px-3 flex items-center text-xs text-slate-400 font-mono border-r border-slate-200 bg-slate-100">/</span>
      <input
        data-testid={testId}
        className="flex-1 px-3 py-2 bg-transparent text-xs text-slate-900 font-mono focus:outline-hidden"
        value={value}
        onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
        placeholder="tentang-kami"
      />
    </div>
  );
}

export function NewCustomPageForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (key: string) => void }) {
  const { t } = useAdminLang();
  const [nameId, setNameId] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(nameId));
  }, [nameId, slugTouched]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (nameId.trim().length < 2) return setError(t("Nama halaman (ID) minimal 2 karakter.", "Page name (ID) must be at least 2 characters."));
    const sErr = slugError(slug, t);
    if (sErr) return setError(sErr);
    setSaving(true);
    try {
      const json = await send("POST", "/api/admin/cms/pages", { nameId: nameId.trim(), nameEn: nameEn.trim(), slug });
      onCreated(json.data.key);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal membuat halaman.", "Failed to create page."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} data-testid="new-page-form" className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <FilePlus2 className="h-4 w-4 text-blue-600" /> {t("Tambah Halaman Baru", "Add New Page")}
        </h2>
        <button type="button" onClick={onCancel} aria-label={t("Tutup", "Close")} className="p-1.5 rounded-lg hover:bg-white text-slate-500">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700">{t("Nama Halaman (ID) *", "Page Name (ID) *")}</span>
          <input data-testid="new-page-nameId" className={inputCls} value={nameId} onChange={(e) => setNameId(e.target.value)} placeholder="Tentang Kami" maxLength={80} autoFocus />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700">{t("Nama Halaman (EN)", "Page Name (EN)")}</span>
          <input data-testid="new-page-nameEn" className={inputCls} value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="About Us" maxLength={80} />
        </label>
      </div>
      <label className="block space-y-1 text-xs">
        <span className="font-semibold text-slate-700">{t("Alamat URL *", "URL Address *")}</span>
        <SlugInput
          testId="new-page-slug"
          value={slug}
          onChange={(v) => {
            setSlugTouched(true);
            setSlug(v);
          }}
        />
        <span className="block text-[11px] text-slate-500">{t("Dibuat otomatis dari nama; boleh diubah.", "Generated from the name; you can change it.")}</span>
      </label>
      <p className="text-[11px] text-slate-600 flex items-start gap-1.5">
        <Info className="h-3.5 w-3.5 mt-px shrink-0 text-blue-600" />
        {t(
          "Halaman baru dibuat dalam keadaan Nonaktif (belum tampil di website). Isi hero dan section-nya, lalu aktifkan.",
          "New pages start Inactive (not shown on the website). Fill in the hero and sections, then activate it."
        )}
      </p>
      {error && <p role="alert" className="text-[11px] text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
          {t("Batal", "Cancel")}
        </button>
        <button type="submit" disabled={saving} data-testid="new-page-submit" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50">
          <FilePlus2 className="h-3.5 w-3.5" /> {saving ? t("Membuat…", "Creating…") : t("Buat Halaman", "Create Page")}
        </button>
      </div>
    </form>
  );
}

const HERO_FIELDS: { field: "badge" | "title" | "subtitle"; id: string; en: string; multiline: boolean; max: number }[] = [
  { field: "badge", id: "Badge Hero", en: "Hero Badge", multiline: false, max: 120 },
  { field: "title", id: "Judul Hero", en: "Hero Title", multiline: true, max: 300 },
  { field: "subtitle", id: "Deskripsi Hero", en: "Hero Description", multiline: true, max: 1500 },
];

export function CustomPageSettings({
  page,
  layoutDirty,
  onSaved,
  onDeleted,
}: {
  page: CustomPageInfo;
  layoutDirty: boolean;
  onSaved: (key: string, message: string) => void;
  onDeleted: (message: string) => void;
}) {
  const { t } = useAdminLang();
  const [form, setForm] = useState(page);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setForm(page);
    setError("");
  }, [page]);

  const dirty = JSON.stringify(form) !== JSON.stringify(page);
  const setHero = (k: keyof CustomPageHero, v: string) => setForm((f) => ({ ...f, hero: { ...f.hero, [k]: v } }));

  const save = async () => {
    setError("");
    if (form.nameId.trim().length < 2) return setError(t("Nama halaman (ID) minimal 2 karakter.", "Page name (ID) must be at least 2 characters."));
    const sErr = slugError(form.slug, t);
    if (sErr) return setError(sErr);
    if (
      layoutDirty &&
      !window.confirm(t("Perubahan tata letak section yang belum disimpan akan hilang. Lanjutkan?", "Unsaved section layout changes will be lost. Continue?"))
    )
      return;
    if (
      form.slug !== page.slug &&
      !window.confirm(
        t(
          `Ubah URL dari /${page.slug} menjadi /${form.slug}? Tautan lama (termasuk di menu navigasi) tidak lagi berfungsi dan perlu diperbarui.`,
          `Change URL from /${page.slug} to /${form.slug}? Old links (including navigation menus) will stop working and must be updated.`
        )
      )
    )
      return;
    setSaving(true);
    try {
      const json = await send("PATCH", "/api/admin/cms/pages", {
        key: page.key,
        slug: form.slug,
        nameId: form.nameId,
        nameEn: form.nameEn,
        isActive: form.isActive,
        hero: form.hero,
        baseUpdatedAt: page.layoutUpdatedAt,
      });
      onSaved(json.data.key, t(`Pengaturan halaman ${form.nameId} disimpan.`, `Settings for page ${form.nameId} saved.`));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal menyimpan.", "Failed to save."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (
      !window.confirm(
        t(
          `Hapus halaman "${page.nameId}" (/${page.slug}) beserta seluruh section-nya? Tindakan ini tidak dapat dibatalkan.`,
          `Delete page "${page.nameId}" (/${page.slug}) and all its sections? This cannot be undone.`
        )
      )
    )
      return;
    setSaving(true);
    setError("");
    try {
      await send("DELETE", `/api/admin/cms/pages?key=${encodeURIComponent(page.key)}`);
      onDeleted(t(`Halaman ${page.nameId} dihapus.`, `Page ${page.nameId} deleted.`));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal menghapus.", "Failed to delete."));
      setSaving(false);
    }
  };

  return (
    <div id="pengaturan-halaman" data-testid="custom-page-settings" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4 scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-blue-600" /> {t("Pengaturan Halaman", "Page Settings")}
          </h2>
          <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
            <span
              className={
                "px-1.5 py-0.5 rounded text-[10px] font-bold " + (page.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")
              }
            >
              {page.isActive ? t("AKTIF · tampil di website", "ACTIVE · shown on website") : t("NONAKTIF · belum tampil", "INACTIVE · not shown")}
            </span>
            {page.isActive && (
              <a href={page.path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline">
                {t("Lihat halaman", "View page")} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={remove}
            disabled={saving}
            data-testid="delete-custom-page"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> {t("Hapus Halaman", "Delete Page")}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            data-testid="save-custom-page"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? t("Menyimpan…", "Saving…") : t("Simpan Pengaturan", "Save Settings")}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
        <span className="text-xs font-semibold text-slate-700">{t("Status halaman:", "Page status:")}</span>
        <button
          type="button"
          data-testid="toggle-custom-page-active"
          onClick={() => setForm((f) => ({ ...f, isActive: !f.isActive }))}
          className={
            "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border " +
            (form.isActive ? "border-emerald-200 text-emerald-700 bg-emerald-50" : "border-slate-300 text-slate-600 bg-white")
          }
        >
          {form.isActive ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {form.isActive ? t("Aktif (tampil)", "Active (shown)") : t("Nonaktif (disembunyikan)", "Inactive (hidden)")}
        </button>
        <span className="text-[11px] text-slate-500">
          {t("Halaman nonaktif menampilkan 404 bagi pengunjung.", "Inactive pages show a 404 to visitors.")}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700">{t("Nama Halaman (ID) *", "Page Name (ID) *")}</span>
          <input data-testid="custom-page-nameId" className={inputCls} value={form.nameId} maxLength={80} onChange={(e) => setForm((f) => ({ ...f, nameId: e.target.value }))} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700">{t("Nama Halaman (EN)", "Page Name (EN)")}</span>
          <input className={inputCls} value={form.nameEn} maxLength={80} onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))} />
        </label>
      </div>
      <label className="block space-y-1 text-xs">
        <span className="font-semibold text-slate-700">{t("Alamat URL *", "URL Address *")}</span>
        <SlugInput testId="custom-page-slug" value={form.slug} onChange={(v) => setForm((f) => ({ ...f, slug: v }))} />
      </label>

      <div className="space-y-3 pt-1">
        <p className="text-xs font-bold text-slate-800">{t("Hero (bagian paling atas halaman)", "Hero (top of the page)")}</p>
        {HERO_FIELDS.map(({ field, id, en, multiline, max }) => {
          const Tag = multiline ? "textarea" : "input";
          return (
            <div key={field} className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {(["Id", "En"] as const).map((lang) => {
                const k = `${field}${lang}` as keyof CustomPageHero;
                return (
                  <label key={lang} className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">
                      {t(id, en)} ({lang === "Id" ? "ID" : "EN"})
                    </span>
                    <Tag
                      data-testid={`custom-page-hero-${k}`}
                      className={inputCls + (multiline ? " min-h-[70px]" : "")}
                      maxLength={max}
                      value={form.hero[k]}
                      onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setHero(k, e.target.value)}
                    />
                  </label>
                );
              })}
            </div>
          );
        })}
        <p className="text-[11px] text-slate-500">
          {t("Kosongkan badge atau judul untuk memakai nama halaman.", "Leave the badge or title empty to use the page name.")}
        </p>
      </div>

      <p className="text-[11px] text-slate-600 flex items-start gap-1.5 rounded-xl bg-blue-50/60 border border-blue-100 p-2.5">
        <Info className="h-3.5 w-3.5 mt-px shrink-0 text-blue-600" />
        <span>
          {t("Saat halaman diaktifkan, menu", "When the page is activated, a")}{" "}
          <code className="font-mono font-semibold">{page.path}</code>{" "}
          {t("otomatis muncul di menu atas website. Label, urutan, atau submenu bisa diatur di", "menu is added to the website's top menu automatically. Its label, order, or submenus can be adjusted in")}{" "}
          <a href="/admin/cms?tab=navigation" className="font-semibold text-blue-600 hover:underline">
            {t("Pusat Konten › Navigasi Website", "Content Hub › Website Navigation")}
          </a>
          .
        </span>
      </p>
      {dirty && <p className="text-[11px] text-amber-700">{t("Pengaturan halaman belum disimpan.", "Page settings have not been saved.")}</p>}
      {error && <p role="alert" className="text-[11px] text-red-700">{error}</p>}
    </div>
  );
}
