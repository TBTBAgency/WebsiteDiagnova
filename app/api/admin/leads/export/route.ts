import { NextRequest } from "next/server";
import { exportLeadsXlsxController } from "@/lib/controllers/lead.controller";

export const dynamic = "force-dynamic";

/** GET /api/admin/leads/export — unduh semua permohonan demo sebagai Excel (.xlsx). */
export async function GET(request: NextRequest) {
  return exportLeadsXlsxController(request);
}
