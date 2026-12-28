"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import { AuditLogRecord } from "@/types";
import { cn } from "@/lib/utils";
import { useAdminLang } from "@/components/admin/AdminLanguage";

interface Facets {
  actions: string[];
  entities: string[];
  actors: { id: string; name: string; email: string }[];
}

interface Filters {
  search: string;
  from: string;
  to: string;
  action: string;
  entity: string;
  role: string;
}

const EMPTY_FILTERS: Filters = { search: "", from: "", to: "", action: "", entity: "", role: "" };

/** Nama ramah untuk entitas (jenis data yang terkena aksi). Yang tidak terdaftar ditampilkan apa adanya. */
const ENTITY_LABELS: Record<string, [string, string]> = {
  Article: ["Artikel", "Article"],
  Lead: ["Permohonan Demo", "Demo Request"],
  User: ["Akun Pengguna", "User Account"],
  LabOrder: ["Order Lab (Demo)", "Lab Order (Demo)"],
  Specimen: ["Spesimen (Demo)", "Specimen (Demo)"],
  cms_sections: ["Konten Halaman", "Page Content"],
  cms_hero_slides: ["Slide Hero", "Hero Slide"],
  cms_comparison_items: ["Tabel Perbandingan", "Comparison Table"],
  CmsNavigation: ["Menu Navigasi", "Navigation Menu"],
  CustomPage: ["Halaman Kustom", "Custom Page"],
  PageSettings: ["Daftar Halaman", "Page List"],
};
const PAGE_SIZE = 25;

const fieldCls =
  "h-9 rounded-xl bg-white border border-[#E8EBEF] px-3 text-xs text-[#17191D] focus:border-[#087BEE] focus:outline-hidden";

export default function AdminAuditLogsPage() {
  const { t, locale } = useAdminLang();
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [facets, setFacets] = useState<Facets>({ actions: [], entities: [], actors: [] });
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [searchDraft, setSearchDraft] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLogs = useCallback(
    async (withFacets = false) => {
      setIsLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
        (Object.keys(filters) as (keyof Filters)[]).forEach((k) => {
          if (filters[k]) params.set(k, filters[k]);
        });
        if (withFacets) params.set("facets", "1");
        const res = await fetch(`/api/admin/audit-logs?${params}`, { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          setLogs(json.data.items);
          setTotal(json.data.total);
          if (json.data.facets) setFacets(json.data.facets);
        } else {
          setError(json.message || t("Gagal memuat log audit.", "Failed to load audit logs."));
        }
      } catch (err) {
        console.error("Error fetching audit logs:", err);
        setError(t("Terjadi kesalahan jaringan.", "A network error occurred."));
      } finally {
        setIsLoading(false);
      }
    },
    [filters, page, t]
  );

  // Pilihan dropdown dimuat sekali saat halaman dibuka (dan saat Refresh).
  const [facetsLoaded, setFacetsLoaded] = useState(false);
  useEffect(() => {
    fetchLogs(!facetsLoaded);
    if (!facetsLoaded) setFacetsLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, page]);

  const setFilter = (patch: Partial<Filters>) => {
    setPage(1);
    setFilters((cur) => ({ ...cur, ...patch }));
  };

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter({ search: searchDraft.trim() });
  };

  const resetFilters = () => {
    setSearchDraft("");
    setPage(1);
    setFilters(EMPTY_FILTERS);
  };

  const entityLabel = (en: string) => {
    const l = ENTITY_LABELS[en];
    return l ? t(l[0], l[1]) : en;
  };

  const roleBadge = (role?: string | null) =>
    role === "ADMIN" || role === "USER" ? (
      <span
        className={cn(
          "ml-1.5 align-middle px-1.5 py-px rounded text-[10px] font-semibold",
          role === "ADMIN" ? "bg-violet-50 text-violet-700 border border-violet-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"
        )}
      >
        {role === "ADMIN" ? "Admin" : "User"}
      </span>
    ) : null;

  const activeFilterCount = (Object.keys(filters) as (keyof Filters)[]).filter((k) => filters[k]).length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstRow = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(page * PAGE_SIZE, total);

  const actorCell = (log: AuditLogRecord) => {
    if (log.userName || log.userEmail) {
      return (
        <>
          <p className="font-semibold text-[#17191D]">
            {log.userName || log.userEmail}
            {roleBadge(log.userRole)}
          </p>
          {log.userName && log.userEmail && <p className="text-[11px] text-[#747B86]">{log.userEmail}</p>}
        </>
      );
    }
    // Percobaan login gagal mencatat email yang dicoba di newValue.
    const triedEmail = typeof log.newValue?.email === "string" ? (log.newValue.email as string) : null;
    if (log.userId) {
      return (
        <>
          <p className="font-semibold text-[#17191D]">{t("Pengguna terhapus", "Deleted user")}</p>
          <p className="text-[11px] font-mono text-[#747B86]">{log.userId.slice(0, 10)}</p>
        </>
      );
    }
    return (
      <>
        <p className="font-semibold text-[#747B86]">{t("Sistem / Tamu", "System / Guest")}</p>
        {triedEmail && <p className="text-[11px] text-[#747B86]">{triedEmail}</p>}
      </>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E8EBEF]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#17191D] font-display">
              {t("Jejak Audit Sistem (Audit Trail)", "System Audit Trail")}
            </h2>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#16A374]">
              {t("ISO 15189 Kepatuhan", "ISO 15189 Compliance")}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#747B86] mt-1">
            {t(
              "Rekam jejak setiap aksi medis, perubahan data spesimen, dan otorisasi sistem yang tidak dapat dimanipulasi.",
              "Tamper-proof record of every medical action, specimen data change, and system authorization."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchLogs(true)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E8EBEF] hover:bg-[#F5F6F8] text-xs font-semibold text-[#17191D] transition-colors shadow-2xs disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin text-[#087BEE]")} />
            <span>{t("Refresh Log", "Refresh Log")}</span>
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="rounded-2xl border border-[#E8EBEF] bg-white p-4 space-y-3 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        <form onSubmit={applySearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#747B86]" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder={t(
                "Cari nama/email pengguna, aksi, jenis data, ID target, atau IP...",
                "Search user name/email, action, entity, target ID, or IP..."
              )}
              className={cn(fieldCls, "w-full pl-8")}
              aria-label={t("Cari log audit", "Search audit logs")}
            />
          </div>
          <button
            type="submit"
            className="h-9 px-4 rounded-xl bg-[#087BEE] hover:bg-[#0669CC] text-xs font-semibold text-white"
          >
            {t("Cari", "Search")}
          </button>
        </form>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#747B86]">{t("Dari tanggal", "From date")}</span>
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => setFilter({ from: e.target.value })}
              className={cn(fieldCls, "w-full")}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#747B86]">{t("Sampai tanggal", "To date")}</span>
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => setFilter({ to: e.target.value })}
              className={cn(fieldCls, "w-full")}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#747B86]">{t("Pengguna", "User")}</span>
            <select value={filters.role} onChange={(e) => setFilter({ role: e.target.value })} className={cn(fieldCls, "w-full")}>
              <option value="">{t("Semua pengguna", "All users")}</option>
              <option value="ADMIN">Admin</option>
              <option value="USER">{t("User (pengguna demo)", "User (demo users)")}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#747B86]">{t("Aksi", "Action")}</span>
            <select value={filters.action} onChange={(e) => setFilter({ action: e.target.value })} className={cn(fieldCls, "w-full")}>
              <option value="">{t("Semua aksi", "All actions")}</option>
              {facets.actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span
              className="text-[11px] font-semibold text-[#747B86]"
              title={t("Jenis data yang terkena aksi, mis. Artikel, Permohonan Demo, Akun Pengguna.", "Type of data affected by the action.")}
            >
              {t("Jenis Data", "Data Type")}
            </span>
            <select value={filters.entity} onChange={(e) => setFilter({ entity: e.target.value })} className={cn(fieldCls, "w-full")}>
              <option value="">{t("Semua jenis data", "All data types")}</option>
              {facets.entities.map((en) => (
                <option key={en} value={en}>
                  {entityLabel(en)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#747B86]">
          <span>
            {t(`${total.toLocaleString(locale)} catatan ditemukan`, `${total.toLocaleString(locale)} records found`)}
            {activeFilterCount > 0 && ` · ${t(`${activeFilterCount} filter aktif`, `${activeFilterCount} active filters`)}`}
          </span>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#087BEE] hover:underline"
            >
              <X className="h-3 w-3" />
              {t("Hapus semua filter", "Clear all filters")}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
      )}

      {/* Audit Log Table Container */}
      <div className="rounded-2xl border border-[#E8EBEF] bg-white overflow-hidden shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F6F8]/60 border-b border-[#E8EBEF] text-[#747B86] font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-5">{t("Waktu", "Time")}</th>
                <th className="py-3.5 px-5">{t("Aktor / Pengguna", "Actor / User")}</th>
                <th className="py-3.5 px-5">{t("Aksi", "Action")}</th>
                <th className="py-3.5 px-5">{t("Jenis Data & Target", "Data Type & Target")}</th>
                <th className="py-3.5 px-5">{t("Detail Perubahan", "Change Details")}</th>
                <th className="py-3.5 px-5">{t("IP Address", "IP Address")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EBEF] text-[#17191D]">
              {isLoading && logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#747B86]">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-[#087BEE] mb-2" />
                    <span>{t("Memuat log audit...", "Loading audit logs...")}</span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#747B86]">
                    {activeFilterCount > 0
                      ? t("Tidak ada catatan yang cocok dengan filter.", "No records match the filters.")
                      : t("Belum ada rekaman audit log di sistem.", "No audit log records in the system yet.")}
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className={cn("hover:bg-[#F5F6F8]/40 transition-colors", isLoading && "opacity-60")}>
                    <td className="py-3.5 px-5 whitespace-nowrap text-[#747B86] font-sans">
                      {new Date(log.createdAt).toLocaleString(locale, {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>
                    <td className="py-3.5 px-5 min-w-[180px]">{actorCell(log)}</td>
                    <td className="py-3.5 px-5">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200/80 font-semibold text-[#087BEE] text-[11px] whitespace-nowrap">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-[#17191D]">
                      <p className="font-medium">{entityLabel(log.entity)}</p>
                      {log.recordId && (
                        <p className="text-[10px] font-mono text-[#747B86]" title={log.recordId}>
                          {log.recordId.slice(0, 10)}…
                        </p>
                      )}
                    </td>
                    <td
                      className="py-3.5 px-5 max-w-xs truncate text-[#747B86] font-mono text-[10px]"
                      title={log.newValue ? JSON.stringify(log.newValue, null, 2) : undefined}
                    >
                      {log.newValue ? JSON.stringify(log.newValue) : "-"}
                    </td>
                    <td className="py-3.5 px-5 text-[#747B86] whitespace-nowrap font-mono text-[11px]">
                      {log.ipAddress || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Halaman */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EBEF] px-5 py-3 text-[11px] text-[#747B86]">
          <span>
            {t(
              `Menampilkan ${firstRow}–${lastRow} dari ${total.toLocaleString(locale)}`,
              `Showing ${firstRow}–${lastRow} of ${total.toLocaleString(locale)}`
            )}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8EBEF] bg-white font-semibold text-[#17191D] hover:bg-[#F5F6F8] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {t("Sebelumnya", "Previous")}
            </button>
            <span className="px-2 font-semibold text-[#17191D]">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8EBEF] bg-white font-semibold text-[#17191D] hover:bg-[#F5F6F8] disabled:opacity-40"
            >
              {t("Berikutnya", "Next")}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
