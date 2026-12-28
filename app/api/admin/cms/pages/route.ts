import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-guard";
import { CmsLayoutError } from "@/lib/models/cms-layout.model";
import { createCustomPage, deleteCustomPage, listCustomPagesForAdmin, updateCustomPage } from "@/lib/models/custom-page.model";
import { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Halaman kustom (menu Halaman & Section › Tambah Halaman).
 *   POST   { slug, nameId, nameEn? }                                   → buat halaman (nonaktif)
 *   PATCH  { key, slug?, nameId?, nameEn?, isActive?, hero?, baseUpdatedAt } → ubah pengaturan
 *   DELETE ?key=cpage_<slug>                                            → hapus halaman
 * Urutan & section halaman disimpan lewat PUT /api/admin/cms/layout (action "layout").
 */

function refresh(paths: string[]) {
  for (const p of [...paths, "/sitemap.xml"]) {
    try {
      revalidatePath(p);
    } catch (e) {
      console.warn("revalidatePath warning:", e);
    }
  }
  // Menu navbar/footer (layout publik) bisa berubah: halaman diaktifkan, diganti URL, atau dihapus.
  try {
    revalidatePath("/", "layout");
  } catch (e) {
    console.warn("revalidatePath warning:", e);
  }
}

function fail(error: unknown, fallback: string) {
  if (error instanceof CmsLayoutError) {
    return NextResponse.json<ApiResponse>({ success: false, message: error.message }, { status: error.httpStatus });
  }
  console.error(fallback, error);
  return NextResponse.json<ApiResponse>({ success: false, message: fallback }, { status: 500 });
}

async function readBody(request: NextRequest): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** GET → daftar ringkas halaman kustom (untuk saran URL menu navigasi). */
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    const pages = await listCustomPagesForAdmin();
    return NextResponse.json<ApiResponse>({
      success: true,
      message: "Daftar halaman kustom dimuat.",
      data: pages.map((p) => ({ key: p.key, slug: p.slug, path: p.path, nameId: p.nameId, nameEn: p.nameEn, isActive: p.isActive })),
    });
  } catch (error) {
    return fail(error, "Gagal memuat daftar halaman kustom.");
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const body = await readBody(request);
  if (!body) return NextResponse.json<ApiResponse>({ success: false, message: "Body JSON tidak valid." }, { status: 400 });
  try {
    const result = await createCustomPage(body, guard.session.userId);
    refresh(result.paths);
    return NextResponse.json<ApiResponse>(
      { success: true, message: "Halaman baru dibuat (masih nonaktif). Isi kontennya lalu aktifkan.", data: result.page },
      { status: 201 }
    );
  } catch (error) {
    return fail(error, "Gagal membuat halaman baru.");
  }
}

export async function PATCH(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const body = await readBody(request);
  if (!body) return NextResponse.json<ApiResponse>({ success: false, message: "Body JSON tidak valid." }, { status: 400 });
  try {
    const result = await updateCustomPage(body, guard.session.userId);
    refresh(result.paths);
    return NextResponse.json<ApiResponse>({ success: true, message: "Pengaturan halaman disimpan.", data: result.page });
  } catch (error) {
    return fail(error, "Gagal menyimpan pengaturan halaman.");
  }
}

export async function DELETE(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const key = request.nextUrl.searchParams.get("key") || "";
  try {
    const result = await deleteCustomPage(key, guard.session.userId);
    refresh(result.paths);
    return NextResponse.json<ApiResponse>({ success: true, message: "Halaman dihapus." });
  } catch (error) {
    return fail(error, "Gagal menghapus halaman.");
  }
}
