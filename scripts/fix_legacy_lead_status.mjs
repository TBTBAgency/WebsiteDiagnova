// Perbaikan data satu kali untuk revisi client No. 7 (Test Fungsi Back End).
//
// Sebelum revisi, setiap permohonan demo dari form langsung disimpan sebagai "Dihubungi" (2).
// Aturan baru: permohonan baru = "Baru" (1), dan baru menjadi "Dihubungi" setelah admin
// mengirim konfirmasi via WhatsApp / email.
//
// Script ini mengembalikan ke "Baru" HANYA lead yang:
//   - status = 2 (Dihubungi),
//   - approval masih PENDING (belum disetujui / ditolak, jadi belum ada magic link dikirim),
//   - tidak pernah diubah statusnya oleh admin (tidak ada audit LEAD_STATUS_CHANGED),
// artinya status "Dihubungi"-nya berasal dari aturan lama, bukan karena admin menghubungi.
//
// Pemakaian (default HANYA menampilkan daftar, tidak mengubah apa pun):
//   node --env-file=.env scripts/fix_legacy_lead_status.mjs            # cek (dry-run)
//   node --env-file=.env scripts/fix_legacy_lead_status.mjs --apply    # terapkan
// Untuk production, jalankan dengan DATABASE_URL production (mis. dari Vercel/Neon).
// Setiap perubahan dicatat di audit log (trigger: LEGACY_STATUS_FIX). Aman diulang.
import { PrismaClient } from "@prisma/client";

const APPLY = process.argv.includes("--apply");
const prisma = new PrismaClient();

async function main() {
  const host = (() => {
    try {
      return new URL(process.env.DATABASE_URL || "").host || "(tidak diketahui)";
    } catch {
      return "(tidak diketahui)";
    }
  })();
  console.log(`Database: ${host}`);
  console.log(APPLY ? "Mode: TERAPKAN (--apply)\n" : "Mode: CEK SAJA (dry-run). Tambahkan --apply untuk menerapkan.\n");

  const candidates = await prisma.lead.findMany({
    where: { status: 2, approvalStatus: "PENDING" },
    select: { id: true, name: true, institution: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const manual = await prisma.auditLog.findMany({
    where: { action: "LEAD_STATUS_CHANGED", recordId: { in: candidates.map((c) => c.id) } },
    select: { recordId: true },
  });
  const touched = new Set(manual.map((m) => m.recordId));
  const targets = candidates.filter((c) => !touched.has(c.id));

  console.log(`Lead "Dihubungi" yang masih Menunggu Review: ${candidates.length}`);
  console.log(`Pernah diubah statusnya oleh admin (dilewati): ${candidates.length - targets.length}`);
  console.log(`Akan dikembalikan ke "Baru": ${targets.length}\n`);
  for (const l of targets) {
    console.log(`  - ${l.createdAt.toISOString().slice(0, 10)}  ${l.name} (${l.institution})  [${l.id}]`);
  }

  if (!APPLY || targets.length === 0) return;

  let changed = 0;
  for (const l of targets) {
    // Atomik: hanya berubah bila status masih 2 dan approval masih PENDING.
    const res = await prisma.lead.updateMany({
      where: { id: l.id, status: 2, approvalStatus: "PENDING" },
      data: { status: 1 },
    });
    if (res.count === 1) {
      changed++;
      await prisma.auditLog.create({
        data: {
          action: "LEAD_STATUS_CHANGED",
          entity: "Lead",
          recordId: l.id,
          oldValue: { status: 2 },
          newValue: { status: 1, trigger: "LEGACY_STATUS_FIX" },
        },
      });
    }
  }
  console.log(`\nSelesai: ${changed} lead dikembalikan ke "Baru".`);
}

main()
  .catch((e) => {
    console.error("Gagal:", e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
