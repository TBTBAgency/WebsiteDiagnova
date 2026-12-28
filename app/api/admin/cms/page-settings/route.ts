import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-guard";
import { CmsLayoutError } from "@/lib/models/cms-layout.model";
import { getPageSettings, savePageSettings } from "@/lib/models/page-settings.model";
import { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Pengaturan daftar halaman (menu Halaman & Section › Kelola Halaman).
 *   GET → { order, disabled, updatedAt }
 *   PUT { order: string[], disabled: string[], baseUpdatedAt } → simpan urutan & halaman bawaan nonaktif
 */

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    return NextResponse.json<ApiResponse>({ success: true, message: "Pengaturan halaman dimuat.", data: await getPageSettings() });
  } catch (error) {
    console.error("GET page settings error:", error);
    return NextResponse.json<ApiResponse>({ success: false, message: "Gagal memuat pengaturan halaman." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiResponse>({ success: false, message: "Body JSON tidak valid." }, { status: 400 });
  }
  try {
    const result = await savePageSettings(body, guard.session.userId);
    // Navbar & footer (layout publik) menyaring tautan ke halaman nonaktif → segarkan seluruh layout.
    for (const p of result.paths) {
      try {
        revalidatePath(p);
      } catch (e) {
        console.warn("revalidatePath warning:", e);
      }
    }
    try {
      revalidatePath("/", "layout");
      revalidatePath("/sitemap.xml");
    } catch (e) {
      console.warn("revalidatePath warning:", e);
    }
    return NextResponse.json<ApiResponse>({ success: true, message: "Pengaturan halaman disimpan.", data: result.settings });
  } catch (error) {
    if (error instanceof CmsLayoutError) {
      return NextResponse.json<ApiResponse>({ success: false, message: error.message }, { status: error.httpStatus });
    }
    console.error("PUT page settings error:", error);
    return NextResponse.json<ApiResponse>({ success: false, message: "Gagal menyimpan pengaturan halaman." }, { status: 500 });
  }
}
