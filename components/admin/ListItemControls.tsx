"use client";

import React from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff } from "lucide-react";
import { useAdminLang } from "@/components/admin/AdminLanguage";

/** Tombol naik/turun + tampil/sembunyi untuk satu item daftar CMS (dipakai di beberapa daftar admin). */
export function ListItemControls({
  index,
  total,
  isActive,
  onMove,
  onToggle,
  disabled = false,
  testId,
}: {
  index: number;
  total: number;
  isActive: boolean;
  onMove: (dir: -1 | 1) => void;
  onToggle?: () => void;
  disabled?: boolean;
  testId?: string;
}) {
  const { t } = useAdminLang();
  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        aria-label={t("Naikkan", "Move up")}
        title={t("Naikkan", "Move up")}
        onClick={() => onMove(-1)}
        disabled={disabled || index === 0}
        data-testid={testId ? `${testId}-up` : undefined}
        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30 hover:bg-slate-50"
      >
        <ArrowUp className="h-3 w-3" />
      </button>
      <button
        type="button"
        aria-label={t("Turunkan", "Move down")}
        title={t("Turunkan", "Move down")}
        onClick={() => onMove(1)}
        disabled={disabled || index === total - 1}
        data-testid={testId ? `${testId}-down` : undefined}
        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30 hover:bg-slate-50"
      >
        <ArrowDown className="h-3 w-3" />
      </button>
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          data-testid={testId ? `${testId}-toggle` : undefined}
          title={isActive ? t("Sembunyikan dari website", "Hide from website") : t("Tampilkan di website", "Show on website")}
          className={
            "inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border disabled:opacity-40 " +
            (isActive ? "border-emerald-200 text-emerald-700 bg-emerald-50" : "border-slate-300 text-slate-500 bg-white")
          }
        >
          {isActive ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          {isActive ? t("Tampil", "Visible") : t("Sembunyi", "Hidden")}
        </button>
      )}
    </div>
  );
}
