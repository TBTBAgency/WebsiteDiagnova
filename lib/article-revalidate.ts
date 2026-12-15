import { revalidatePath } from "next/cache";

/** Segarkan halaman publik artikel yang terdampak perubahan admin. */
export function revalidateArticlePaths(slugs: string[]) {
  try {
    revalidatePath("/artikel");
    revalidatePath("/sitemap.xml");
    for (const slug of Array.from(new Set(slugs))) revalidatePath(`/artikel/${slug}`);
  } catch (e) {
    console.warn("revalidatePath warning:", e);
  }
}
