/**
 * Validasi & normalisasi nomor telepon/WhatsApp pemohon demo.
 *
 * Diterima:
 *  - Indonesia: 08xx / 628xx / +628xx (HP, 10–13 digit dengan 0 di depan),
 *    atau telepon rumah/kantor 0xx (mis. 021-xxxx, 9–12 digit dengan 0 di depan).
 *  - Nomor luar negeri yang diawali "+" (8–15 digit).
 *
 * Hasil normalisasi selalu berformat internasional yang mudah dibaca,
 * mis. "+62 812-3456-7890", supaya tim sales bisa langsung menelepon/WA.
 */

export type PhoneCheck =
  | { ok: true; normalized: string; isMobile: boolean }
  | { ok: false; reason: "chars" | "length" | "format" };

const ALLOWED = /^[0-9+\-\s().]+$/;

function groupMobile(national: string): string {
  // 8123456789 -> 812-3456-789 ; 81234567890 -> 812-3456-7890 ; 812345678901 -> 812-3456-78901
  return [national.slice(0, 3), national.slice(3, 7), national.slice(7)].filter(Boolean).join("-");
}

function groupLandline(national: string): string {
  // Kode area 2 digit untuk Jakarta/Bandung/Surabaya dst. (21, 22, 31, 24, 61), sisanya 3 digit.
  const twoDigitAreas = ["21", "22", "24", "31", "61"];
  const areaLen = twoDigitAreas.includes(national.slice(0, 2)) ? 2 : 3;
  return `${national.slice(0, areaLen)}-${national.slice(areaLen)}`;
}

export function checkPhone(raw: string): PhoneCheck {
  const value = (raw ?? "").trim();
  if (!value || !ALLOWED.test(value)) return { ok: false, reason: "chars" };
  // "+" hanya boleh di paling depan
  if (value.indexOf("+") > 0 || (value.match(/\+/g) ?? []).length > 1) return { ok: false, reason: "format" };

  const digits = value.replace(/\D/g, "");
  const hasPlus = value.startsWith("+");

  let national: string | null = null; // nomor Indonesia tanpa 0/62 di depan
  if (hasPlus) {
    if (digits.startsWith("62")) national = digits.slice(2);
    else {
      if (digits.length < 8 || digits.length > 15) return { ok: false, reason: "length" };
      return { ok: true, normalized: `+${digits}`, isMobile: false };
    }
  } else if (digits.startsWith("62")) {
    national = digits.slice(2);
  } else if (digits.startsWith("0")) {
    national = digits.slice(1);
  } else {
    return { ok: false, reason: "format" };
  }

  if (national.startsWith("0")) national = national.slice(1); // "+62 0812..." → toleransi salah ketik umum
  if (!/^[1-9]\d*$/.test(national)) return { ok: false, reason: "format" };

  if (national.startsWith("8")) {
    // HP: 08 + 8–11 digit → national 9–12 digit
    if (national.length < 9 || national.length > 12) return { ok: false, reason: "length" };
    return { ok: true, normalized: `+62 ${groupMobile(national)}`, isMobile: true };
  }
  // Telepon tetap: national 8–11 digit
  if (national.length < 8 || national.length > 11) return { ok: false, reason: "length" };
  return { ok: true, normalized: `+62 ${groupLandline(national)}`, isMobile: false };
}

export const PHONE_ERROR_ID: Record<"chars" | "length" | "format", string> = {
  chars: "Nomor hanya boleh berisi angka dan tanda + - ( ) spasi",
  length: "Jumlah digit nomor tidak sesuai. Contoh nomor HP yang benar: 0812 3456 7890",
  format: "Nomor harus diawali 08, 62, atau +62 (contoh: 0812 3456 7890)",
};

/** Pesan saat nomor sudah pernah dipakai untuk permohonan demo yang belum dibatalkan. */
export const PHONE_DUPLICATE_ID =
  "Nomor WhatsApp ini sudah pernah dipakai untuk permohonan demo. Jika ingin demo lagi, silakan hubungi tim Diagnova.";
export const PHONE_DUPLICATE_EN =
  "This WhatsApp number has already been used for a demo request. To request another demo, please contact the Diagnova team.";

export const PHONE_ERROR_EN: Record<"chars" | "length" | "format", string> = {
  chars: "Phone number may only contain digits and + - ( ) spaces",
  length: "The number of digits is not valid. Example: +62 812 3456 7890",
  format: "Number must start with 08, 62, or +62 (e.g. 0812 3456 7890), or + and a country code",
};
