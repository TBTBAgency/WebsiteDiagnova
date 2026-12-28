import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getClientInfo } from "@/lib/auth-guard";
import { revalidateArticlePaths } from "@/lib/article-revalidate";
import { recordAuditLog } from "@/lib/models/audit.model";
import { ArticleError, reorderArticles } from "@/lib/models/article.model";
import { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";

/** PUT /api/admin/articles/reorder — { orderedIds: string[] } (seluruh artikel, urutan tampil baru). */
export async function PUT(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => null);
  try {
    await reorderArticles(body?.orderedIds);
    const { ipAddress, userAgent } = getClientInfo(request.headers);
    await recordAuditLog({
      userId: guard.session.userId,
      action: "ARTICLES_REORDERED",
      entity: "Article",
      recordId: "order",
      newValue: { orderedIds: body.orderedIds },
      ipAddress,
      userAgent,
    });
    revalidateArticlePaths([]);
    return NextResponse.json<ApiResponse>({ success: true, message: "Urutan artikel disimpan." });
  } catch (error) {
    if (error instanceof ArticleError) {
      return NextResponse.json<ApiResponse>({ success: false, message: error.message }, { status: error.httpStatus });
    }
    console.error("Reorder articles error:", error);
    return NextResponse.json<ApiResponse>({ success: false, message: "Gagal menyimpan urutan artikel." }, { status: 500 });
  }
}
