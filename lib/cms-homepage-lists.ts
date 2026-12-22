/**
 * Daftar item section homepage yang dapat ditambah / dihapus / diurutkan / dinonaktifkan:
 *   - Alur Kerja   (cms_sections "workflow".extraContent.steps)
 *   - Infrastruktur (cms_sections "infrastructure".extraContent.cards)
 *
 * Modul ini aman untuk client & server: dipakai editor admin (pilihan ikon, batas jumlah),
 * komponen publik (ikon), dan server (validasi saat simpan).
 */

export const WORKFLOW_MAX_STEPS = 6;
export const INFRA_MAX_CARDS = 6;

export const WORKFLOW_ICON_OPTIONS = [
  { value: "qrcode", label: "Barcode / QR" },
  { value: "cpu", label: "Mesin / Analyzer" },
  { value: "activity", label: "Grafik / Monitoring" },
  { value: "check", label: "Centang / Selesai" },
  { value: "flask", label: "Tabung Lab" },
  { value: "shield", label: "Perisai / Keamanan" },
  { value: "send", label: "Kirim" },
  { value: "file", label: "Dokumen / Laporan" },
] as const;

export const INFRA_ICON_OPTIONS = [
  { value: "automation", label: "Petir / Otomatisasi" },
  { value: "integration", label: "Jaringan / Integrasi" },
  { value: "ai", label: "Kilau / AI" },
  { value: "shield", label: "Perisai / Keamanan" },
  { value: "cpu", label: "Mesin / Prosesor" },
  { value: "database", label: "Database / Data" },
  { value: "clock", label: "Jam / Kecepatan" },
  { value: "chart", label: "Grafik / Analitik" },
] as const;

export type WorkflowIcon = (typeof WORKFLOW_ICON_OPTIONS)[number]["value"];
export type InfraIcon = (typeof INFRA_ICON_OPTIONS)[number]["value"];

/** Ikon bawaan langkah/kartu asli (dipakai bila item lama belum menyimpan pilihan ikon). */
export const WORKFLOW_DEFAULT_ICONS: Record<string, WorkflowIcon> = {
  "step-1": "qrcode",
  "step-2": "cpu",
  "step-3": "activity",
  "step-4": "check",
};
export const INFRA_DEFAULT_ICONS: Record<string, InfraIcon> = {
  automation: "automation",
  integration: "integration",
  "nova-ai": "ai",
};

export const newListItemId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type Result<T> = { ok: true; value: T[] } | { ok: false; error: string };

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,40}$/;

function str(v: unknown, max: number, label: string, errors: string[]): string {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") {
    errors.push(`${label} harus berupa teks.`);
    return "";
  }
  const s = v.trim();
  if (s.length > max) errors.push(`${label} maksimal ${max} karakter.`);
  return s;
}

/**
 * Validasi & normalisasi daftar item (langkah / kartu).
 * Item baru (id bukan bawaan) wajib punya judul & deskripsi; minimal satu item aktif.
 */
function sanitizeList<I extends string>(
  raw: unknown,
  opts: {
    max: number;
    noun: string;
    icons: readonly { value: I }[];
    builtinIds: string[];
    extraTextFields?: { key: string; max: number; label: string }[];
  }
): Result<Record<string, unknown>> {
  if (!Array.isArray(raw)) return { ok: false, error: `Daftar ${opts.noun} tidak valid.` };
  if (raw.length === 0) return { ok: false, error: `Minimal harus ada 1 ${opts.noun}.` };
  if (raw.length > opts.max) return { ok: false, error: `Maksimal ${opts.max} ${opts.noun}.` };
  const iconValues = opts.icons.map((i) => i.value as string);
  const seen = new Set<string>();
  const out: Record<string, unknown>[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    const n = i + 1;
    if (!item || typeof item !== "object") return { ok: false, error: `${opts.noun} #${n} tidak valid.` };
    const r = item as Record<string, unknown>;
    const errors: string[] = [];
    const id = typeof r.id === "string" ? r.id : "";
    if (!ID_PATTERN.test(id)) return { ok: false, error: `ID ${opts.noun} #${n} tidak valid.` };
    if (seen.has(id)) return { ok: false, error: `ID ${opts.noun} '${id}' duplikat.` };
    seen.add(id);
    const icon = typeof r.icon === "string" && r.icon !== "" ? r.icon : undefined;
    if (icon !== undefined && !iconValues.includes(icon)) return { ok: false, error: `Ikon ${opts.noun} #${n} tidak dikenal.` };
    const titleId = str(r.titleId, 120, `Judul (ID) ${opts.noun} #${n}`, errors);
    const titleEn = str(r.titleEn, 120, `Judul (EN) ${opts.noun} #${n}`, errors);
    const descriptionId = str(r.descriptionId, 400, `Deskripsi (ID) ${opts.noun} #${n}`, errors);
    const descriptionEn = str(r.descriptionEn, 400, `Deskripsi (EN) ${opts.noun} #${n}`, errors);
    const extra: Record<string, string> = {};
    for (const f of opts.extraTextFields ?? []) extra[f.key] = str(r[f.key], f.max, `${f.label} ${opts.noun} #${n}`, errors);
    if (errors.length) return { ok: false, error: errors[0] };
    // Item bawaan boleh kosong (memakai teks bawaan); item baru wajib diisi.
    if (!opts.builtinIds.includes(id) && (!(titleId || titleEn) || !(descriptionId || descriptionEn))) {
      return { ok: false, error: `${opts.noun} #${n} wajib memiliki judul dan deskripsi.` };
    }
    out.push({
      id,
      ...(icon && { icon }),
      titleId,
      titleEn,
      descriptionId,
      descriptionEn,
      ...extra,
      isActive: r.isActive !== false,
    });
  }
  if (!out.some((x) => x.isActive)) {
    return { ok: false, error: `Minimal satu ${opts.noun} harus aktif. Untuk menyembunyikan semuanya, nonaktifkan section.` };
  }
  return { ok: true, value: out };
}

export function sanitizeWorkflowSteps(raw: unknown) {
  return sanitizeList(raw, {
    max: WORKFLOW_MAX_STEPS,
    noun: "langkah",
    icons: WORKFLOW_ICON_OPTIONS,
    builtinIds: Object.keys(WORKFLOW_DEFAULT_ICONS),
    extraTextFields: [
      { key: "shortTitleId", max: 60, label: "Judul singkat (ID)" },
      { key: "shortTitleEn", max: 60, label: "Judul singkat (EN)" },
    ],
  });
}

export function sanitizeInfraCards(raw: unknown) {
  return sanitizeList(raw, {
    max: INFRA_MAX_CARDS,
    noun: "kartu",
    icons: INFRA_ICON_OPTIONS,
    builtinIds: Object.keys(INFRA_DEFAULT_ICONS),
  });
}

// ------------------------------------------------------------------
// Tata letak kartu Alur Kerja di atas gambar DNA (desktop)
// ------------------------------------------------------------------

/**
 * Titik-titik pada untai DNA (fraksi lebar & tinggi kanvas) yang dikalibrasi dari desain
 * 4 langkah asli. Dipakai untuk menempatkan kartu bila jumlah langkah bukan 4.
 */
const DNA_ANCHORS: [x: number, y: number][] = [
  [0.114, 0.421],
  [0.374, 0.709],
  [0.648, 0.736],
  [0.871, 0.527],
];

function dnaY(x: number): number {
  const a = DNA_ANCHORS;
  let y: number;
  if (x <= a[0][0]) y = a[0][1] + ((a[1][1] - a[0][1]) / (a[1][0] - a[0][0])) * (x - a[0][0]);
  else if (x >= a[a.length - 1][0]) {
    const [p, q] = [a[a.length - 2], a[a.length - 1]];
    y = q[1] + ((q[1] - p[1]) / (q[0] - p[0])) * (x - q[0]);
  } else {
    let k = 0;
    while (x > a[k + 1][0]) k++;
    const [p, q] = [a[k], a[k + 1]];
    y = p[1] + ((q[1] - p[1]) / (q[0] - p[0])) * (x - p[0]);
  }
  return Math.min(0.75, Math.max(0.3, y));
}

export interface WorkflowCardPlacement {
  left: number;
  top: number;
  width: number;
  height: number;
  lineOffset: number;
  lineHeight: number;
}

/**
 * Posisi kartu (px, relatif kanvas) untuk n langkah pada kanvas berukuran w × h.
 * Kartu bergantian di dua baris agar kartu yang berdekatan tidak bertumpuk; garis penghubung
 * turun dari tengah kartu ke titik DNA di bawahnya.
 */
export function computeWorkflowLayout(n: number, w: number, h: number): WorkflowCardPlacement[] {
  if (n <= 0 || w <= 0 || h <= 0) return [];
  const width = n <= 4 ? 330 : n === 5 ? 290 : 250;
  const height = n <= 4 ? 138 : 174;
  const rowA = Math.round(0.02 * h);
  const rowB = n <= 4 ? Math.round(0.17 * h) : rowA + height + 18;
  const first = DNA_ANCHORS[0][0];
  const last = DNA_ANCHORS[DNA_ANCHORS.length - 1][0];
  return Array.from({ length: n }, (_, i) => {
    const fx = n === 1 ? 0.5 : first + ((last - first) * i) / (n - 1);
    const dotX = fx * w;
    const left = Math.round(Math.min(Math.max(dotX - width * 0.47, 0), Math.max(w - width, 0)));
    const top = i % 2 === 0 ? rowA : rowB;
    const dotY = dnaY(fx) * h;
    return {
      left,
      top,
      width,
      height,
      lineOffset: Math.round(dotX - left),
      lineHeight: Math.max(24, Math.round(dotY - top - height)),
    };
  });
}
