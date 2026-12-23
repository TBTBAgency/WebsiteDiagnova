import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getClientInfo } from "@/lib/auth-guard";
import { revalidateArticlePaths } from "@/lib/article-revalidate";
import { recordAuditLog } from "@/lib/models/audit.model";
import {
  ArticleError,
  articleInputSchema,
  createArticle,
  firstZodMessage,
  listArticlesForAdmin,
} from "@/lib/models/article.model";
import { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";

/** GET /api/admin/articles — semua artikel (draft & terbit). */
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    return NextResponse.json<ApiResponse>({ success: true, message: "Artikel dimuat.", data: await listArticlesForAdmin() });
  } catch (error) {
    console.error("GET articles error:", error);
    return NextResponse.json<ApiResponse>({ success: false, message: "Gagal memuat artikel." }, { status: 500 });
  }
}

/** POST /api/admin/articles — buat artikel baru. */
export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = articleInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ApiResponse>(
      { success: false, message: firstZodMessage(parsed.error), errors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const article = await createArticle(parsed.data, guard.session.userId);
    const { ipAddress, userAgent } = getClientInfo(request.headers);
    await recordAuditLog({
      userId: guard.session.userId,
      action: "ARTICLE_CREATED",
      entity: "Article",
      recordId: article.id,
      newValue: { title: article.title, slug: article.slug, isPublished: article.isPublished, sortOrder: article.sortOrder },
      ipAddress,
      userAgent,
    });
    revalidateArticlePaths([article.slug]);
    return NextResponse.json<ApiResponse>(
      { success: true, message: article.isPublished ? "Artikel diterbitkan." : "Artikel disimpan sebagai draft.", data: article },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ArticleError) {
      return NextResponse.json<ApiResponse>({ success: false, message: error.message }, { status: error.httpStatus });
    }
    console.error("POST article error:", error);
    return NextResponse.json<ApiResponse>({ success: false, message: "Gagal menyimpan artikel." }, { status: 500 });
  }
}
