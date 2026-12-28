import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getClientInfo } from "@/lib/auth-guard";
import { revalidateArticlePaths } from "@/lib/article-revalidate";
import { recordAuditLog } from "@/lib/models/audit.model";
import {
  ArticleError,
  articleInputSchema,
  deleteArticle,
  firstZodMessage,
  getArticleById,
  setArticlePublished,
  updateArticle,
} from "@/lib/models/article.model";
import { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

function errorResponse(error: unknown, fallback: string) {
  if (error instanceof ArticleError) {
    return NextResponse.json<ApiResponse>({ success: false, message: error.message }, { status: error.httpStatus });
  }
  console.error(fallback, error);
  return NextResponse.json<ApiResponse>({ success: false, message: fallback }, { status: 500 });
}

/** GET /api/admin/articles/[id] */
export async function GET(_request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const article = await getArticleById(params.id);
  if (!article) return NextResponse.json<ApiResponse>({ success: false, message: "Artikel tidak ditemukan." }, { status: 404 });
  return NextResponse.json<ApiResponse>({ success: true, message: "Artikel dimuat.", data: article });
}

/** PUT /api/admin/articles/[id] — sunting artikel (termasuk terbit / jadikan draft). */
export async function PUT(request: NextRequest, { params }: Ctx) {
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
    const { article, previousSlug } = await updateArticle(params.id, parsed.data, guard.session.userId);
    const { ipAddress, userAgent } = getClientInfo(request.headers);
    await recordAuditLog({
      userId: guard.session.userId,
      action: "ARTICLE_UPDATED",
      entity: "Article",
      recordId: article.id,
      newValue: { title: article.title, slug: article.slug, isPublished: article.isPublished, sortOrder: article.sortOrder },
      ipAddress,
      userAgent,
    });
    revalidateArticlePaths([article.slug, previousSlug]);
    return NextResponse.json<ApiResponse>({
      success: true,
      message: article.isPublished ? "Artikel disimpan dan tampil di website." : "Artikel disimpan sebagai draft (tidak tampil di website).",
      data: article,
    });
  } catch (error) {
    return errorResponse(error, "Gagal menyimpan artikel.");
  }
}

/** PATCH /api/admin/articles/[id] — { isPublished } : terbitkan / jadikan draft dari daftar artikel. */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => null);
  if (typeof body?.isPublished !== "boolean") {
    return NextResponse.json<ApiResponse>({ success: false, message: "Parameter 'isPublished' wajib berupa true/false." }, { status: 400 });
  }
  try {
    const article = await setArticlePublished(params.id, body.isPublished, guard.session.userId);
    const { ipAddress, userAgent } = getClientInfo(request.headers);
    await recordAuditLog({
      userId: guard.session.userId,
      action: "ARTICLE_UPDATED",
      entity: "Article",
      recordId: article.id,
      newValue: { title: article.title, isPublished: article.isPublished },
      ipAddress,
      userAgent,
    });
    revalidateArticlePaths([article.slug]);
    return NextResponse.json<ApiResponse>({
      success: true,
      message: article.isPublished ? "Artikel diterbitkan." : "Artikel dijadikan draft (tidak tampil di website).",
      data: article,
    });
  } catch (error) {
    return errorResponse(error, "Gagal mengubah status artikel.");
  }
}

/** DELETE /api/admin/articles/[id] */
export async function DELETE(request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    const removed = await deleteArticle(params.id);
    const { ipAddress, userAgent } = getClientInfo(request.headers);
    await recordAuditLog({
      userId: guard.session.userId,
      action: "ARTICLE_DELETED",
      entity: "Article",
      recordId: removed.id,
      oldValue: { title: removed.title, slug: removed.slug, isPublished: removed.isPublished },
      ipAddress,
      userAgent,
    });
    revalidateArticlePaths([removed.slug]);
    return NextResponse.json<ApiResponse>({ success: true, message: "Artikel dihapus.", data: { id: removed.id } });
  } catch (error) {
    return errorResponse(error, "Gagal menghapus artikel.");
  }
}
