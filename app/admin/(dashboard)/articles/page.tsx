"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Newspaper,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useAdminLang } from "@/components/admin/AdminLanguage";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { ListItemControls } from "@/components/admin/ListItemControls";
import { ArticleContent } from "@/components/article/ArticleContent";
import type { ArticleRecord } from "@/lib/models/article.model";

type FormState = {
  title: string;
  slug: string;
  excerpt: string;
  authorName: string;
  coverImage: string;
  content: string;
  isPublished: boolean;
  /** Teks dari input angka; kosong = urutan otomatis. */
  sortOrder: string;
};

const EMPTY_FORM: FormState = {
  title: "",
  slug: "",
  excerpt: "",
  authorName: "",
  coverImage: "",
  content: "",
  isPublished: false,
  sortOrder: "",
};

/** Sama dengan slugify di server; hanya untuk pratinjau URL. */
function previewSlug(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150);
}

const inputCls =
  "w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-hidden";

export default function AdminArticlesPage() {
  const { t, locale } = useAdminLang();
  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const modalErrorRef = useRef<HTMLDivElement>(null);

  const [toDelete, setToDelete] = useState<ArticleRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingList, setIsUpdatingList] = useState(false);

  const fetchArticles = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/articles", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) setArticles(json.data);
      else setErrorMessage(json.message || t("Gagal memuat artikel.", "Failed to load articles."));
    } catch {
      setErrorMessage(t("Terjadi kesalahan jaringan saat memuat artikel.", "A network error occurred while loading articles."));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchArticles();
    // Muat sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Naik/turunkan artikel: urutan seluruh daftar disimpan (1 = paling atas di website). */
  const moveArticle = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= articles.length) return;
    const ids = articles.map((a) => a.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setIsUpdatingList(true);
    setErrorMessage("");
    try {
      const res = await fetch("/api/admin/articles/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: ids }),
      });
      const json = await res.json();
      if (res.ok && json.success) setSuccessMessage(t("Urutan artikel disimpan.", "Article order saved."));
      else setErrorMessage(json.message || t("Gagal menyimpan urutan.", "Failed to save order."));
    } catch {
      setErrorMessage(t("Gagal menyimpan urutan.", "Failed to save order."));
    } finally {
      setIsUpdatingList(false);
      await fetchArticles();
    }
  };

  /** Terbitkan / jadikan draft langsung dari daftar. */
  const togglePublish = async (a: ArticleRecord) => {
    setIsUpdatingList(true);
    setErrorMessage("");
    try {
      const res = await fetch(`/api/admin/articles/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !a.isPublished }),
      });
      const json = await res.json();
      if (res.ok && json.success) setSuccessMessage(json.message);
      else setErrorMessage(json.message || t("Gagal mengubah status artikel.", "Failed to change article status."));
    } catch {
      setErrorMessage(t("Gagal mengubah status artikel.", "Failed to change article status."));
    } finally {
      setIsUpdatingList(false);
      await fetchArticles();
    }
  };

  useEffect(() => {
    if (modalError) modalErrorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [modalError]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSlugTouched(false);
    setShowPreview(false);
    setModalError("");
    setEditorOpen(true);
  };

  const openEdit = (a: ArticleRecord) => {
    setEditingId(a.id);
    setForm({
      title: a.title,
      slug: a.slug,
      excerpt: a.excerpt || "",
      authorName: a.authorName || "",
      coverImage: a.coverImage || "",
      content: a.content,
      isPublished: a.isPublished,
      sortOrder: a.sortOrder != null ? String(a.sortOrder) : "",
    });
    setSlugTouched(true);
    setShowPreview(false);
    setModalError("");
    setEditorOpen(true);
  };

  const patch = (p: Partial<FormState>) => setForm((cur) => ({ ...cur, ...p }));

  // Tombol di bawah form menentukan status: "Simpan sebagai Draft" atau "Simpan & Terbitkan".
  // Enter di kolom input memicu tombol submit pertama (Draft), jadi tidak ada terbit tanpa sengaja.
  const publishIntentRef = useRef(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const isPublished = publishIntentRef.current;
    publishIntentRef.current = false;
    setIsSaving(true);
    setModalError("");
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await fetch(editingId ? `/api/admin/articles/${editingId}` : "/api/admin/articles", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          isPublished,
          slug: slugTouched ? form.slug : "",
          sortOrder: form.sortOrder.trim() === "" ? null : Number(form.sortOrder),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSuccessMessage(json.message);
        setEditorOpen(false);
        fetchArticles();
      } else {
        setModalError(json?.message || t("Gagal menyimpan artikel.", "Failed to save the article."));
      }
    } catch {
      setModalError(t("Terjadi kesalahan jaringan.", "A network error occurred."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await fetch(`/api/admin/articles/${toDelete.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSuccessMessage(t(`Artikel "${toDelete.title}" dihapus.`, `Article "${toDelete.title}" deleted.`));
        fetchArticles();
      } else {
        setErrorMessage(json?.message || t("Gagal menghapus artikel.", "Failed to delete the article."));
      }
    } catch {
      setErrorMessage(t("Terjadi kesalahan jaringan.", "A network error occurred."));
    } finally {
      setIsDeleting(false);
      setToDelete(null);
    }
  };

  const fmtDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : "—";

  const publishedCount = articles.filter((a) => a.isPublished).length;
  const urlSlug = slugTouched ? form.slug : previewSlug(form.title);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 font-display flex items-center gap-2">
            <Newspaper className="h-5 w-5 text-blue-600" />
            {t("Artikel", "Articles")}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              "Kelola artikel untuk halaman publik /artikel. Urutan daftar di bawah sama dengan urutan di halaman publik.",
              "Manage articles for the public /artikel page. The list below follows the same order as the public page."
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/artikel"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t("Lihat Halaman", "View Page")}
          </a>
          <button
            type="button"
            onClick={fetchArticles}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-blue-600" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Tulis Artikel", "Write Article")}
          </button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: t("Total", "Total"), value: articles.length },
          { label: t("Terbit", "Published"), value: publishedCount },
          { label: t("Draft", "Draft"), value: articles.length - publishedCount },
        ].map((m) => (
          <div key={m.label} className="p-3.5 rounded-2xl bg-white border border-slate-200">
            <p className="text-[10px] uppercase font-bold text-slate-400">{m.label}</p>
            <p className="text-xl font-bold text-slate-900">{m.value}</p>
          </div>
        ))}
      </div>

      {successMessage && (
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {successMessage}
          </span>
          <button type="button" onClick={() => setSuccessMessage("")} className="text-emerald-600" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {errorMessage && (
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            {errorMessage}
          </span>
          <button type="button" onClick={() => setErrorMessage("")} className="text-rose-600" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Daftar */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {isLoading && articles.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">{t("Memuat artikel...", "Loading articles...")}</p>
        ) : articles.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">{t("Belum ada artikel.", "No articles yet.")}</p>
            <p className="text-xs text-slate-500">{t("Klik \"Tulis Artikel\" untuk membuat artikel pertama.", "Click \"Write Article\" to create the first one.")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {articles.map((a, index) => (
              <li key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100 border border-slate-200">
                  {a.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.coverImage} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Newspaper className="h-5 w-5 text-slate-300" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.sortOrder != null && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-blue-50 text-blue-700 border-blue-200"
                        title={t("Urutan tampil", "Display order")}
                      >
                        {t("Urutan", "Order")} {a.sortOrder}
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        a.isPublished
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {a.isPublished ? t("Terbit", "Published") : t("Draft", "Draft")}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {a.isPublished
                        ? `${t("Terbit", "Published")} ${fmtDate(a.publishedAt)}`
                        : `${t("Diperbarui", "Updated")} ${fmtDate(a.updatedAt)}`}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">{a.title}</p>
                  <p className="truncate text-[11px] font-mono text-slate-400">/artikel/{a.slug}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <ListItemControls
                    index={index}
                    total={articles.length}
                    isActive={a.isPublished}
                    disabled={isUpdatingList}
                    testId={`article-${a.slug}`}
                    onMove={(dir) => moveArticle(index, dir)}
                    onToggle={() => togglePublish(a)}
                  />
                  {a.isPublished && (
                    <a
                      href={`/artikel/${a.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t("Lihat", "View")}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(a)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(a)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                    aria-label={t("Hapus artikel", "Delete article")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* EDITOR */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-3xl max-h-[calc(100vh-2rem)] overflow-y-auto bg-white border border-slate-200 rounded-3xl shadow-2xl">
            <div className="sticky top-0 z-10 p-5 border-b border-slate-100 flex items-center justify-between bg-white/95 backdrop-blur">
              <h3 className="text-base font-bold text-slate-900 font-display">
                {editingId ? t("Edit Artikel", "Edit Article") : t("Tulis Artikel Baru", "Write New Article")}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label={t("Tutup", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">{t("Judul *", "Title *")}</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => patch({ title: e.target.value })}
                  placeholder={t("Contoh: 5 Tanda Laboratorium Anda Butuh LIS", "Example: 5 Signs Your Lab Needs a LIS")}
                  className={inputCls}
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">{t("Alamat (slug)", "URL (slug)")}</label>
                <div className="flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                  <span className="text-slate-400 font-mono">/artikel/</span>
                  <input
                    type="text"
                    value={urlSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      // Saat mengetik, tanda hubung di ujung dibiarkan; server merapikannya saat menyimpan.
                      patch({
                        slug: e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, "-")
                          .replace(/-{2,}/g, "-")
                          .slice(0, 150),
                      });
                    }}
                    className="flex-1 bg-transparent font-mono text-slate-900 focus:outline-hidden"
                    aria-label="slug"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {t(
                    "Dibuat otomatis dari judul. Bila sudah dipakai artikel lain, sistem menambahkan angka di belakangnya.",
                    "Generated from the title. If already used, a number is appended."
                  )}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">{t("Penulis", "Author")}</label>
                  <input
                    type="text"
                    value={form.authorName}
                    onChange={(e) => patch({ authorName: e.target.value })}
                    placeholder={t("Contoh: Tim Diagnova", "Example: Diagnova Team")}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="article-sort-order" className="font-semibold text-slate-700">
                    {t("Urutan tampil", "Display order")}
                  </label>
                  <input
                    id="article-sort-order"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={9999}
                    step={1}
                    value={form.sortOrder}
                    onChange={(e) => patch({ sortOrder: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })}
                    placeholder={t("Otomatis", "Automatic")}
                    className={inputCls}
                  />
                </div>
              </div>
              <p className="-mt-2 text-[11px] text-slate-500">
                {t(
                  "Urutan: 1 tampil paling atas. Kosongkan agar otomatis, diurutkan dari yang terbaru setelah artikel bernomor.",
                  "Order: 1 shows first. Leave empty for automatic, newest first after numbered articles."
                )}
              </p>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">{t("Ringkasan", "Summary")}</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={form.excerpt}
                  onChange={(e) => patch({ excerpt: e.target.value })}
                  placeholder={t(
                    "1–2 kalimat yang tampil di daftar artikel dan hasil pencarian Google.",
                    "1–2 sentences shown in the article list and Google results."
                  )}
                  className={inputCls}
                />
                <p className="text-right text-[10px] text-slate-400">{form.excerpt.length}/400</p>
              </div>

              <ImageUploader
                value={form.coverImage}
                onChange={(url) => patch({ coverImage: url })}
                label={t("Gambar Cover", "Cover Image")}
                aspectRatio="video"
              />

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700">{t("Isi Artikel *", "Article Content *")}</label>
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {showPreview ? t("Kembali menulis", "Back to writing") : t("Pratinjau", "Preview")}
                  </button>
                </div>
                {showPreview ? (
                  <div className="min-h-[280px] rounded-xl border border-slate-200 bg-white p-4">
                    {form.content.trim() ? (
                      <ArticleContent content={form.content} />
                    ) : (
                      <p className="text-slate-400">{t("Belum ada isi.", "No content yet.")}</p>
                    )}
                  </div>
                ) : (
                  <textarea
                    required
                    rows={14}
                    value={form.content}
                    onChange={(e) => patch({ content: e.target.value })}
                    placeholder={t("Tulis isi artikel di sini...", "Write the article here...")}
                    className={`${inputCls} font-mono leading-relaxed`}
                  />
                )}
                <div className="rounded-xl bg-blue-50/60 border border-blue-200 p-3 text-[11px] text-blue-900 space-y-0.5">
                  <p className="font-semibold">{t("Format penulisan:", "Formatting:")}</p>
                  <p>
                    <code>## Subjudul</code> · <code>### Subjudul kecil</code> · <code>**tebal**</code> · <code>*miring*</code> ·{" "}
                    <code>- butir list</code> · <code>1. list bernomor</code> · <code>&gt; kutipan</code>
                  </p>
                  <p>
                    <code>[teks tautan](https://...)</code> · <code>![keterangan](URL gambar)</code>{" "}
                    {t("(gambar di baris sendiri)", "(image on its own line)")}
                  </p>
                  <p>{t("Pisahkan paragraf dengan satu baris kosong.", "Separate paragraphs with a blank line.")}</p>
                </div>
              </div>

              {modalError && (
                <div
                  ref={modalErrorRef}
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  <span className="font-medium">{modalError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
                {editingId && (
                  <span className="mr-auto text-[11px] text-slate-500">
                    {t("Status saat ini:", "Current status:")}{" "}
                    <span className={`font-semibold ${form.isPublished ? "text-emerald-700" : "text-slate-700"}`}>
                      {form.isPublished ? t("Terbit", "Published") : t("Draft", "Draft")}
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                >
                  {t("Batal", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  onClick={() => (publishIntentRef.current = false)}
                  title={
                    editingId && form.isPublished
                      ? t("Artikel akan ditarik dari halaman publik", "The article will be removed from the public site")
                      : undefined
                  }
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 font-semibold text-slate-800 disabled:opacity-50"
                >
                  {t("Simpan sebagai Draft", "Save as Draft")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  onClick={() => (publishIntentRef.current = true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold text-white disabled:opacity-50 shadow-xs"
                >
                  {isSaving ? t("Menyimpan...", "Saving...") : t("Simpan & Terbitkan", "Save & Publish")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KONFIRMASI HAPUS */}
      {toDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 text-center">
            <div className="h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600 mb-3">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">{t("Hapus Artikel", "Delete Article")}</h3>
            <p className="text-xs text-slate-500 mt-1">
              {t("Yakin ingin menghapus", "Delete")} <strong>{toDelete.title}</strong>?{" "}
              {t("Artikel akan hilang dari website dan tidak dapat dikembalikan.", "It will be removed from the website and cannot be restored.")}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
              >
                {t("Batal", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white disabled:opacity-50"
              >
                {isDeleting ? t("Menghapus...", "Deleting...") : t("Ya, Hapus", "Yes, Delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
