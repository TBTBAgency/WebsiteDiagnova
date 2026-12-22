import { NextRequest, NextResponse } from "next/server";
import { getAuditLogFacets, queryAuditLogs } from "@/lib/models/audit.model";
import { requireAdmin } from "@/lib/auth-guard";
import { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/audit-logs
 * Query: from, to (YYYY-MM-DD, hari WIB), action, entity, userId, role (ADMIN|USER), search, page, pageSize,
 * facets=1 (sertakan pilihan dropdown filter).
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const sp = request.nextUrl.searchParams;
    const text = (key: string, max = 100) => {
      const v = sp.get(key)?.trim();
      return v ? v.slice(0, max) : undefined;
    };
    const num = (key: string) => {
      const n = Number(sp.get(key));
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };

    const [result, facets] = await Promise.all([
      queryAuditLogs({
        from: text("from", 10),
        to: text("to", 10),
        action: text("action"),
        entity: text("entity"),
        userId: text("userId", 50),
        role: text("role", 10)?.toUpperCase(),
        search: text("search"),
        page: num("page"),
        pageSize: num("pageSize"),
      }),
      sp.get("facets") === "1" ? getAuditLogFacets() : Promise.resolve(undefined),
    ]);

    return NextResponse.json<ApiResponse>(
      {
        success: true,
        message: "Data audit trail berhasil dimuat.",
        data: { ...result, ...(facets ? { facets } : {}) },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Audit log API error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Gagal memuat jejak audit." },
      { status: 500 }
    );
  }
}
