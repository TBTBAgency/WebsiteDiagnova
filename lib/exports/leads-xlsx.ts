import ExcelJS from "exceljs";
import type { DemoRequestRecord } from "@/types";

/**
 * Berkas Excel (.xlsx) permohonan demo untuk admin.
 * Dibanding CSV: kolom tidak bergeser di Excel berlocale Indonesia (pemisah ;), tanggal tampil dalam WIB
 * sebagai tanggal sungguhan (bisa diurutkan/difilter), nomor telepon tetap teks (0 di depan tidak hilang),
 * dan label status berbahasa Indonesia. Teks disimpan sebagai string, jadi isian yang diawali "=" tidak
 * pernah dijalankan sebagai rumus.
 */

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const NAVY = "FF0E234B";
const ZEBRA = "FFF5F8FC";
const BORDER = "FFD9E1EC";

const STATUS_CRM: Record<number, string> = { 1: "Baru", 2: "Dihubungi", 3: "Jadwal Demo", 4: "Selesai", 5: "Dibatalkan" };
const APPROVAL: Record<string, string> = { PENDING: "Menunggu Review", APPROVED: "Disetujui", REJECTED: "Ditolak" };
const INSTITUTION: Record<string, string> = {
  hospital: "Rumah Sakit",
  "clinical-lab": "Laboratorium Klinis",
  "pathology-center": "Pusat Patologi",
  "microbiology-center": "Pusat Mikrobiologi",
  "blood-bank": "Bank Darah",
  other: "Lainnya",
};

/** Excel tidak mengenal zona waktu: geser ke WIB supaya jam yang tampil = jam WIB. */
function wib(iso?: string | null): Date | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : new Date(t + WIB_OFFSET_MS);
}

function wibStamp(d: Date): string {
  const w = new Date(d.getTime() + WIB_OFFSET_MS);
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${w.getUTCDate()} ${months[w.getUTCMonth()]} ${w.getUTCFullYear()}, ${pad(w.getUTCHours())}.${pad(w.getUTCMinutes())} WIB`;
}

type Col = {
  header: string;
  width: number;
  value: (_lead: DemoRequestRecord, _index: number) => string | number | Date | null;
  kind?: "date" | "text" | "wrap" | "center";
};

const COLUMNS: Col[] = [
  { header: "No", width: 6, value: (_l, i) => i + 1, kind: "center" },
  { header: "Tanggal Masuk", width: 18, value: (l) => wib(l.createdAt), kind: "date" },
  { header: "Nama Lengkap", width: 24, value: (l) => l.name },
  { header: "Institusi / RS", width: 30, value: (l) => l.institution, kind: "wrap" },
  { header: "Jenis Institusi", width: 20, value: (l) => INSTITUTION[l.institutionType] ?? l.institutionType },
  { header: "Jabatan", width: 20, value: (l) => l.jobTitle },
  { header: "Email", width: 30, value: (l) => l.email },
  { header: "No. Telepon / WA", width: 18, value: (l) => l.phone, kind: "text" },
  { header: "Status CRM", width: 14, value: (l) => STATUS_CRM[l.status] ?? `Status ${l.status}` },
  { header: "Status Approval", width: 17, value: (l) => APPROVAL[l.approvalStatus] ?? l.approvalStatus },
  { header: "Disetujui Pada", width: 18, value: (l) => wib(l.approvedAt), kind: "date" },
  { header: "Jadwal Diajukan", width: 18, value: (l) => wib(l.requestedDemoDate), kind: "date" },
  { header: "Jadwal Dikonfirmasi", width: 19, value: (l) => wib(l.confirmedDemoDate), kind: "date" },
  { header: "Durasi Demo (hari)", width: 12, value: (l) => l.demoDurationDays ?? null, kind: "center" },
  { header: "Akses Demo Berakhir", width: 19, value: (l) => wib(l.user?.demoExpiresAt), kind: "date" },
  { header: "Catatan Kebutuhan", width: 45, value: (l) => l.notes ?? null, kind: "wrap" },
  { header: "Alasan Penolakan", width: 32, value: (l) => l.rejectionReason ?? null, kind: "wrap" },
  { header: "Alasan Pembatalan", width: 32, value: (l) => (l.status === 5 ? l.cancellationReason || "-" : null), kind: "wrap" },
];

export async function buildLeadsWorkbook(leads: DemoRequestRecord[], generatedAt = new Date()): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Diagnova Admin";
  wb.created = generatedAt;

  const ws = wb.addWorksheet("Permohonan Demo", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 3, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws.columns = COLUMNS.map((c) => ({ width: c.width }));
  const lastCol = COLUMNS.length;

  // Baris 1–2: judul dan keterangan
  ws.mergeCells(1, 1, 1, lastCol);
  const title = ws.getCell(1, 1);
  title.value = "Data Permohonan Demo · Diagnova";
  title.font = { bold: true, size: 14, color: { argb: NAVY } };
  ws.getRow(1).height = 24;

  ws.mergeCells(2, 1, 2, lastCol);
  const sub = ws.getCell(2, 1);
  sub.value = `Diunduh ${wibStamp(generatedAt)} · ${leads.length} permohonan · semua waktu dalam WIB`;
  sub.font = { size: 10, color: { argb: "FF5B6B85" } };
  ws.getRow(2).height = 18;

  // Baris 3: header
  const header = ws.getRow(3);
  COLUMNS.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.alignment = { vertical: "middle", horizontal: c.kind === "center" ? "center" : "left", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: NAVY } } };
  });
  header.height = 30;

  // Data
  leads.forEach((lead, idx) => {
    const row = ws.getRow(4 + idx);
    COLUMNS.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      const v = c.value(lead, idx);
      cell.value = v === null || v === "" ? null : v;
      if (c.kind === "date") cell.numFmt = "dd mmm yyyy hh:mm";
      if (c.kind === "text") cell.numFmt = "@";
      cell.alignment = {
        vertical: "top",
        horizontal: c.kind === "center" ? "center" : "left",
        wrapText: c.kind === "wrap",
      };
      cell.font = { size: 10 };
      cell.border = { bottom: { style: "thin", color: { argb: BORDER } } };
      if (idx % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
    });
  });

  ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + Math.max(leads.length, 1), column: lastCol } };

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

/** Nama berkas: diagnova_permohonan_demo_2026-12-22.xlsx (tanggal WIB). */
export function leadsWorkbookFilename(now = new Date()): string {
  const d = new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
  return `diagnova_permohonan_demo_${d}.xlsx`;
}
