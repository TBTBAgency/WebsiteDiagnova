"use client";

import React, { createContext, useContext } from "react";
import { isHiddenHref } from "@/lib/cms-layout";

/**
 * Path halaman bawaan yang dinonaktifkan admin (Halaman & Section › Kelola Halaman), disediakan
 * layout publik. Komponen memakainya untuk menyembunyikan tombol/tautan yang menuju halaman 404.
 */
const HiddenPathsContext = createContext<readonly string[]>([]);

export function HiddenPathsProvider({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  return <HiddenPathsContext.Provider value={paths}>{children}</HiddenPathsContext.Provider>;
}

export function useHiddenPaths(): readonly string[] {
  return useContext(HiddenPathsContext);
}

/** true bila tautan boleh ditampilkan (tidak menuju halaman yang dinonaktifkan). */
export function useLinkVisible(): (href: string | null | undefined) => boolean {
  const paths = useHiddenPaths();
  return (href) => !isHiddenHref(href, paths);
}
