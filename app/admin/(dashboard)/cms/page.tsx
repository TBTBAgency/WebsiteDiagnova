"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Globe,
  Save,
  RefreshCw,
  Plus,
  Trash2,
  Edit,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Layers,
  Image as ImageIcon,
  Quote,
  Check,
  X,
  ArrowRight,
  Sparkles,
  ShieldAlert,
  Upload,
  FolderUp,
  Eye,
  Star,
  CheckSquare,
  Compass,
  Cpu,
  Boxes,
  BrainCircuit,
  Network,
  ChevronDown,
  ChevronRight,
  Link as LinkIcon,
  Tag,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  EyeOff,
} from "lucide-react";
import ImageUploader, { UploadedFileItem } from "@/components/admin/ImageUploader";
import { CMS_PAGES } from "@/lib/cms-layout";
import { PAGE_CONTENT, type InnerPageKey } from "@/lib/cms-content";
import { InnerPageContentManager } from "@/components/admin/InnerPageContentManager";
import { useAdminLang } from "@/components/admin/AdminLanguage";

type CmsMainTab =
  | "navigation"
  | "homepage"
  | "platform"
  | "solutions"
  | "modules"
  | "nova_ai"
  | "integration";

/** Section Homepage di Pusat Konten (urutan = urutan di website). */
const HOMEPAGE_SECTIONS: { key: HomepageSubTab; label: string; labelEn: string; icon: any }[] = [
  { key: "hero", label: "Hero Carousel", labelEn: "Hero Carousel", icon: Layers },
  { key: "trusted_by", label: "Mitra / RS", labelEn: "Partners / Hospitals", icon: Globe },
  { key: "about", label: "Tentang Diagnova", labelEn: "About Diagnova", icon: Sparkles },
  { key: "comparison", label: "Komparasi", labelEn: "Comparison", icon: CheckSquare },
  { key: "workflow", label: "Alur Kerja", labelEn: "Workflow", icon: ArrowRight },
  { key: "infrastructure", label: "Infrastruktur", labelEn: "Infrastructure", icon: ShieldAlert },
  { key: "testimonials", label: "Testimonial", labelEn: "Testimonials", icon: Quote },
  { key: "cta", label: "Banner CTA", labelEn: "CTA Banner", icon: ExternalLink },
];

/** Tab halaman dalam (kunci = kunci halaman di CMS_PAGES). */
const INNER_PAGE_TABS: CmsMainTab[] = ["platform", "solutions", "modules", "nova_ai", "integration"];

/**
 * Hash submenu header yang di website membuka kartu lain (bukan kartu ber-id sama).
 * /solutions#blood-bank membuka tab Bank Darah di kartu Mikrobiologi (lihat SolutionsPageClient).
 */
const HEADER_HASH_ALIASES: Partial<Record<CmsMainTab, Record<string, string>>> = {
  solutions: { "blood-bank": "microbiology" },
};

type HomepageSubTab =
  | "hero"
  | "trusted_by"
  | "about"
  | "comparison"
  | "workflow"
  | "infrastructure"
  | "testimonials"
  | "cta";

export default function AdminCmsUnifiedHubPage() {
  const { t } = useAdminLang();
  const [mainTab, setMainTab] = useState<CmsMainTab>("homepage");
  const [homepageTab, setHomepageTab] = useState<HomepageSubTab>("hero");
  const [customPagePaths, setCustomPagePaths] = useState<string[]>([]);
  /** Section yang sedang diedit per halaman dalam. */
  const [innerSections, setInnerSections] = useState<Record<string, string>>({});
  /** Kartu yang dituju submenu header (mis. Solusi › Patologi Anatomi) per halaman dalam. */
  const [innerFocus, setInnerFocus] = useState<Record<string, { itemId: string; n: number } | null>>({});
  /** Tab yang dropdown section-nya sedang terbuka. */
  const [openTabMenu, setOpenTabMenu] = useState<string | null>(null);
  /** Catatan bila section halaman dalam memakai konten bersama dari Homepage. */
  const [sharedNotice, setSharedNotice] = useState<string | null>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);

  /** Daftar section yang dapat dipilih dari panah dropdown sebuah tab. */
  const pageSectionItems = (tab: CmsMainTab): { key: string; label: string; sharedWithHomepage?: HomepageSubTab }[] => {
    if (tab === "homepage") return HOMEPAGE_SECTIONS.map((s) => ({ key: s.key, label: t(s.label, s.labelEn) }));
    const def = CMS_PAGES.find((p) => p.key === tab);
    if (!def) return [];
    return def.sections.map((s) => {
      // Section tanpa konten sendiri (CTA penutup, Alur Kerja di Platform) memakai konten Homepage.
      const shared = !s.locked && !s.defaults && HOMEPAGE_SECTIONS.some((h) => h.key === s.key) ? (s.key as HomepageSubTab) : undefined;
      return { key: s.key, label: s.key === "hero" ? t(`Gambaran ${def.label}`, `${def.label} Overview`) : s.label, ...(shared && { sharedWithHomepage: shared }) };
    });
  };
  const currentSectionOf = (tab: CmsMainTab): string =>
    tab === "homepage" ? homepageTab : innerSections[tab] || "hero";

  /**
   * Isi panah dropdown halaman dalam = submenu header website (dari Navigasi), lalu section lain
   * yang tidak punya submenu. Tiap submenu diarahkan lewat URL-nya: tanpa # → Gambaran (hero),
   * #anchor section → section itu, #id kartu (mis. /solutions#pathology) → kartu di dalam section.
   */
  const headerMenuItems = (
    tab: CmsMainTab
  ): { id: string; label: string; sectionKey: string | null; itemId: string | null; sharedWithHomepage?: HomepageSubTab }[] => {
    const def = CMS_PAGES.find((p) => p.key === tab);
    if (!def) return [];
    const spec = PAGE_CONTENT[tab as InnerPageKey];
    const sectionItems = pageSectionItems(tab);
    const pathOf = (url: string) => (url || "").split("#")[0].split("?")[0].replace(/\/+$/, "") || "/";
    const root = navMenus.find((m: any) => !m.parentId && pathOf(m.url) === def.path);
    return ((root?.submenus || []) as any[])
      .filter((sub) => sub.isActive !== false)
      .map((sub) => {
        const hash = String(sub.url || "").split("#")[1] || "";
        let sectionKey: string | null = null;
        let itemId: string | null = null;
        if (pathOf(sub.url) === def.path) {
          if (!hash) sectionKey = "hero";
          else {
            const bySection = def.sections.find((s) => !s.locked && (s.anchor === hash || s.key === hash));
            if (bySection) sectionKey = bySection.key;
            else {
              const target = HEADER_HASH_ALIASES[tab]?.[hash] ?? hash;
              for (const s of def.sections) {
                const lists = spec?.defaults?.[s.key]?.lists || {};
                if (Object.values(lists).some((items) => items.some((it) => it.id === target))) {
                  sectionKey = s.key;
                  itemId = target;
                  break;
                }
              }
            }
          }
        }
        const shared = sectionItems.find((it) => it.key === sectionKey)?.sharedWithHomepage;
        return { id: String(sub.id), label: sub.labelId || sub.labelEn || sub.url, sectionKey, itemId, ...(shared && { sharedWithHomepage: shared }) };
      });
  };

  const closeItemForms = () => {
    setIsNavFormOpen(false);
    setIsSlideFormOpen(false);
    setIsPartnerFormOpen(false);
    setIsTestimonialFormOpen(false);
    setIsComparisonFormOpen(false);
  };

  /** Pindah ke tab + section (dari dropdown, pill section, atau deep-link ?tab=&section=). */
  const goToSection = (tab: CmsMainTab, sectionKey: string | null, itemId: string | null = null) => {
    closeItemForms();
    setOpenTabMenu(null);
    setSharedNotice(null);
    if (INNER_PAGE_TABS.includes(tab)) setInnerFocus((m) => ({ ...m, [tab]: itemId ? { itemId, n: (m[tab]?.n || 0) + 1 } : null }));
    if (tab === "navigation" || !sectionKey) {
      setMainTab(tab);
      return;
    }
    if (tab === "homepage") {
      setMainTab("homepage");
      setHomepageTab(sectionKey as HomepageSubTab);
      return;
    }
    const item = pageSectionItems(tab).find((it) => it.key === sectionKey);
    if (item?.sharedWithHomepage) {
      const pageLabel = CMS_PAGES.find((p) => p.key === tab)?.label;
      setMainTab("homepage");
      setHomepageTab(item.sharedWithHomepage);
      const homeSection = HOMEPAGE_SECTIONS.find((h) => h.key === item.sharedWithHomepage);
      const homeLabel = homeSection && t(homeSection.label, homeSection.labelEn);
      setSharedNotice(
        t(
          `Section "${item.label}" di halaman ${pageLabel} memakai konten yang sama dengan Homepage › ${homeLabel}. Perubahan di sini tampil di kedua halaman.`,
          `The "${item.label}" section on the ${pageLabel} page uses the same content as Homepage › ${homeLabel}. Changes here appear on both pages.`
        )
      );
      return;
    }
    setMainTab(tab);
    setInnerSections((m) => ({ ...m, [tab]: item ? sectionKey : "hero" }));
  };

  // Halaman kustom buatan admin (Halaman & Section) ikut disarankan sebagai URL menu navigasi.
  useEffect(() => {
    fetch("/api/admin/cms/pages", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.data)) setCustomPagePaths(j.data.map((p: { path: string }) => p.path));
      })
      .catch(() => {});
  }, []);

  // Dukung deep-link ?tab=<tab>&section=<section> (mis. dari Halaman & Section).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    const section = params.get("section");
    const validTabs: CmsMainTab[] = ["navigation", "homepage", ...INNER_PAGE_TABS];
    if (tab && (validTabs as string[]).includes(tab)) goToSection(tab as CmsMainTab, section, params.get("item"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dropdown tab ditutup dengan klik di luar atau Escape.
  useEffect(() => {
    if (!openTabMenu) return;
    const onDown = (e: MouseEvent) => {
      if (tabBarRef.current && !tabBarRef.current.contains(e.target as Node)) setOpenTabMenu(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenTabMenu(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openTabMenu]);
  const [editorLang, setEditorLang] = useState<"ID" | "EN">("ID");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Full CMS Data
  const [cmsData, setCmsData] = useState<any>(null);

  // Section forms (badge, title, subtitle, extraContent)
  const [sectionForms, setSectionForms] = useState<Record<string, any>>({});

  // Navigation Menus State
  const [navMenus, setNavMenus] = useState<any[]>([]);
  const [isNavFormOpen, setIsNavFormOpen] = useState(false);
  const [editingNavMenu, setEditingNavMenu] = useState<any | null>(null);
  const [expandedNavId, setExpandedNavId] = useState<string | null>(null);

  // Hero Slide Form / Multi-Draft State
  const [isSlideFormOpen, setIsSlideFormOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<any | null>(null);
  const [slideDraftQueue, setSlideDraftQueue] = useState<any[]>([]);
  const [activeSlideDraftIndex, setActiveSlideDraftIndex] = useState(0);

  // Partner Form / Multi-Draft State
  const [isPartnerFormOpen, setIsPartnerFormOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<any | null>(null);
  const [partnerDraftQueue, setPartnerDraftQueue] = useState<any[]>([]);

  // Testimonial Form / Multi-Draft State
  const [isTestimonialFormOpen, setIsTestimonialFormOpen] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<any | null>(null);
  const [testimonialDraftQueue, setTestimonialDraftQueue] = useState<any[]>([]);

  // Comparison Item Form
  const [isComparisonFormOpen, setIsComparisonFormOpen] = useState(false);
  const [editingComparison, setEditingComparison] = useState<any | null>(null);

  // Solution Item Form

  // Module Item Form
  const [isModuleFormOpen, setIsModuleFormOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<any | null>(null);

  // Integration Item Form
  const [isIntegrationFormOpen, setIsIntegrationFormOpen] = useState(false);
  const [editingIntegration, setEditingIntegration] = useState<any | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadCmsData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/cms/homepage");
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setCmsData(json.data);
        if (json.data.navigation) {
          setNavMenus(json.data.navigation);
        }

        const forms: Record<string, any> = {};
        // Process homepage sections
        if (json.data.homepage) {
          for (const [key, value] of Object.entries(json.data.homepage)) {
            const val = value as any;
            if (val && val.section) {
              forms[val.section.sectionKey] = {
                badgeId: val.section.badgeId || "",
                badgeEn: val.section.badgeEn || "",
                titleId: val.section.titleId || "",
                titleEn: val.section.titleEn || "",
                subtitleId: val.section.subtitleId || "",
                subtitleEn: val.section.subtitleEn || "",
                extraContent: val.section.extraContent || {},
                isPublished: val.section.isPublished ?? true,
              };
            }
          }
        }

        // Process other pages sections
        const otherPageKeys = ["platform", "solutions", "modules", "novaAi", "integrations"];
        for (const pKey of otherPageKeys) {
          const pageObj = json.data[pKey];
          if (pageObj && pageObj.section) {
            forms[pageObj.section.sectionKey] = {
              badgeId: pageObj.section.badgeId || "",
              badgeEn: pageObj.section.badgeEn || "",
              titleId: pageObj.section.titleId || "",
              titleEn: pageObj.section.titleEn || "",
              subtitleId: pageObj.section.subtitleId || "",
              subtitleEn: pageObj.section.subtitleEn || "",
              extraContent: pageObj.section.extraContent || {},
              isPublished: pageObj.section.isPublished ?? true,
            };
          }
        }

        setSectionForms(forms);
      } else {
        showToast(json.message || t("Gagal memuat konten CMS.", "Failed to load CMS content."), "error");
      }
    } catch (err: any) {
      console.error("Load CMS Error:", err);
      showToast(t("Terjadi kendala koneksi saat memuat CMS.", "Connection problem while loading the CMS."), "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCmsData();
  }, []);

  const handleSectionFieldChange = (sectionKey: string, field: string, value: any) => {
    setSectionForms((prev) => ({
      ...prev,
      [sectionKey]: {
        ...prev[sectionKey],
        [field]: value,
      },
    }));
  };

  const handleExtraContentChange = (sectionKey: string, path: string, value: any) => {
    setSectionForms((prev) => {
      const currentSection = prev[sectionKey] || {};
      const currentExtra = { ...(currentSection.extraContent || {}) };
      currentExtra[path] = value;
      return {
        ...prev,
        [sectionKey]: {
          ...currentSection,
          extraContent: currentExtra,
        },
      };
    });
  };

  const saveCurrentSection = async (sectionKey: string) => {
    setIsSaving(true);
    try {
      const formData = sectionForms[sectionKey];
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "section",
          sectionKey,
          data: formData,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t(`Section '${sectionKey}' berhasil disimpan dan dipublikasikan!`, `Section '${sectionKey}' saved and published!`));
        await loadCmsData();
      } else {
        showToast(json.message || t("Gagal menyimpan section.", "Failed to save section."), "error");
      }
    } catch (err) {
      showToast(t("Terjadi kesalahan saat menyimpan section.", "An error occurred while saving the section."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const cleanFileNameToTitle = (filename: string): string => {
    return filename
      .replace(/\.[^/.]+$/, "")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  // ===========================================================================
  // NAVIGATION CRUD
  // ===========================================================================
  const handleOpenNewNavMenu = (parentId: string | null = null) => {
    // Daftar submenu kelompok ini dibuka agar submenu baru langsung terlihat setelah disimpan.
    if (parentId) setExpandedNavId(parentId);
    setEditingNavMenu({
      id: "",
      parentId,
      labelId: "",
      labelEn: "",
      descriptionId: "",
      descriptionEn: "",
      url: "",
      sectionKey: null,
      iconName: "Layers",
      // Item baru ditempatkan di urutan terakhir kelompoknya.
      sortOrder: parentId
        ? (navMenus.find((m) => m.id === parentId)?.submenus?.length || 0) + 1
        : navMenus.length + 1,
      isActive: true,
    });
    setIsNavFormOpen(true);
  };

  const sendNavAction = async (action: "save" | "reorder", data: Record<string, unknown>, okMessage: string) => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "navigation", action, data }),
      });
      const json = await res.json();
      if (res.ok && json.success) showToast(okMessage);
      else showToast(json.message || t("Gagal menyimpan menu.", "Failed to save menu."), "error");
    } catch {
      showToast(t("Gagal menyimpan menu navigasi.", "Failed to save navigation menu."), "error");
    } finally {
      setIsSaving(false);
      await loadCmsData();
    }
  };

  /** Naik/turunkan submenu di dalam kelompok menu induknya. */
  const handleMoveSubmenu = (rootMenu: any, index: number, dir: -1 | 1) => {
    const subs: any[] = [...(rootMenu.submenus || [])];
    const target = index + dir;
    if (target < 0 || target >= subs.length) return;
    [subs[index], subs[target]] = [subs[target], subs[index]];
    sendNavAction("reorder", { parentId: rootMenu.id, orderedIds: subs.map((s) => s.id) }, t("Urutan submenu disimpan.", "Submenu order saved."));
  };

  /** Tampilkan / sembunyikan submenu tanpa membuka form. */
  const handleToggleSubmenu = (rootMenu: any, sub: any) =>
    sendNavAction(
      "save",
      { ...sub, parentId: rootMenu.id, isActive: !sub.isActive },
      sub.isActive ? t("Submenu disembunyikan dari navigasi.", "Submenu hidden from navigation.") : t("Submenu ditampilkan di navigasi.", "Submenu shown in navigation.")
    );

  /** Saran URL tujuan: halaman publik, section yang punya anchor, dan URL menu yang sudah ada. */
  const navUrlSuggestions: string[] = Array.from(
    new Set([
      ...customPagePaths,
      ...CMS_PAGES.flatMap((p) => [p.path, ...p.sections.filter((s) => s.anchor).map((s) => `${p.path === "/" ? "" : p.path}#${s.anchor}`)]),
      ...navMenus.flatMap((m: any) => [m.url, ...(m.submenus || []).map((s: any) => s.url)]),
    ].filter((u): u is string => typeof u === "string" && u.trim() !== ""))
  ).sort();

  const handleSaveNavMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "navigation",
          action: "save",
          data: editingNavMenu,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Menu navigasi berhasil disimpan ke CMS.", "Navigation menu saved to the CMS."));
        setIsNavFormOpen(false);
        setEditingNavMenu(null);
        await loadCmsData();
      } else {
        showToast(json.message || t("Gagal menyimpan menu.", "Failed to save menu."), "error");
      }
    } catch (err) {
      showToast(t("Gagal menyimpan menu navigasi.", "Failed to save navigation menu."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteNavMenu = async (menuId: string, isSubmenu = false) => {
    if (
      !confirm(
        isSubmenu
          ? t("Hapus submenu ini secara permanen? Untuk sementara menyembunyikannya, gunakan tombol Sembunyikan.", "Permanently delete this submenu? To hide it temporarily, use the Hide button instead.")
          : t("Hapus menu ini beserta seluruh submenunya?", "Delete this menu and all of its submenus?")
      )
    )
      return;
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "navigation",
          action: "delete",
          data: { id: menuId },
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Menu navigasi berhasil dihapus.", "Navigation menu deleted."));
        await loadCmsData();
      } else {
        showToast(json.message || t("Gagal menghapus menu navigasi.", "Failed to delete navigation menu."), "error");
      }
    } catch (err) {
      showToast(t("Gagal menghapus menu navigasi.", "Failed to delete navigation menu."), "error");
    }
  };

  // ===========================================================================
  // HERO SLIDE CRUD
  // ===========================================================================
  const handleOpenNewSlide = () => {
    setSlideDraftQueue([]);
    setActiveSlideDraftIndex(0);
    setEditingSlide({
      id: "",
      titleId: "",
      titleEn: "",
      subtitleId: "",
      subtitleEn: "",
      badgeId: "Platform Intelijen Laboratorium Berbasis AI",
      badgeEn: "AI-Powered Laboratory Intelligence Platform",
      ctaPrimaryTextId: "Jadwalkan Demo",
      ctaPrimaryTextEn: "Schedule Demo",
      ctaPrimaryUrl: "/request-demo",
      ctaSecondaryTextId: "Jelajahi Modul",
      ctaSecondaryTextEn: "Explore Modules",
      ctaSecondaryUrl: "/modules",
      imageUrl: "",
      imageAlt: "Diagnova Hero Banner",
      sortOrder: (cmsData?.homepage?.hero?.slides?.length || 0) + 1,
      isActive: true,
    });
    setIsSlideFormOpen(true);
  };

  const handleSlideMultiUpload = (files: UploadedFileItem[]) => {
    if (files.length === 0) return;
    const drafts = files.map((file, idx) => ({
      id: "",
      titleId: cleanFileNameToTitle(file.originalName),
      titleEn: cleanFileNameToTitle(file.originalName),
      subtitleId: "Solusi otomatisasi kecerdasan laboratorium klinis mutakhir.",
      subtitleEn: "Next-generation intelligent clinical laboratory automation.",
      badgeId: "Platform Intelijen Laboratorium Berbasis AI",
      badgeEn: "AI-Powered Laboratory Intelligence Platform",
      ctaPrimaryTextId: "Jadwalkan Demo",
      ctaPrimaryTextEn: "Schedule Demo",
      ctaPrimaryUrl: "/request-demo",
      ctaSecondaryTextId: "Jelajahi Modul",
      ctaSecondaryTextEn: "Explore Modules",
      ctaSecondaryUrl: "/modules",
      imageUrl: file.url,
      imageAlt: cleanFileNameToTitle(file.originalName),
      sortOrder: (cmsData?.homepage?.hero?.slides?.length || 0) + idx + 1,
      isActive: true,
    }));
    setSlideDraftQueue(drafts);
    setActiveSlideDraftIndex(0);
    setEditingSlide(drafts[0]);
    showToast(t(`Dibuat ${drafts.length} draf slide dari gambar yang diunggah.`, `Created ${drafts.length} slide drafts from the uploaded images.`));
  };

  const handleSaveSlide = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editingSlide?.imageUrl) {
      showToast(t("Harap unggah gambar background slide terlebih dahulu.", "Please upload a slide background image first."), "error");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "hero_slide",
          action: "save",
          data: editingSlide,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Slide carousel berhasil disimpan!", "Carousel slide saved!"));
        if (slideDraftQueue.length > activeSlideDraftIndex + 1) {
          const nextIdx = activeSlideDraftIndex + 1;
          setActiveSlideDraftIndex(nextIdx);
          setEditingSlide(slideDraftQueue[nextIdx]);
        } else {
          setIsSlideFormOpen(false);
          setEditingSlide(null);
          setSlideDraftQueue([]);
        }
        await loadCmsData();
      } else {
        showToast(json.message || t("Gagal menyimpan slide.", "Failed to save slide."), "error");
      }
    } catch (err) {
      showToast(t("Gagal menyimpan slide.", "Failed to save slide."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAllSlideDrafts = async () => {
    if (slideDraftQueue.length === 0) return;
    setIsSaving(true);
    try {
      let savedCount = 0;
      for (const draft of slideDraftQueue) {
        const res = await fetch("/api/admin/cms/homepage", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "hero_slide",
            action: "save",
            data: draft,
          }),
        });
        if (res.ok) savedCount++;
      }
      showToast(t(`Berhasil menyimpan ${savedCount} slide carousel baru!`, `Saved ${savedCount} new carousel slides!`));
      setIsSlideFormOpen(false);
      setEditingSlide(null);
      setSlideDraftQueue([]);
      await loadCmsData();
    } catch (err) {
      showToast(t("Gagal menyimpan seluruh draf slide.", "Failed to save all slide drafts."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSlide = async (id: string) => {
    if (!confirm(t("Hapus slide carousel ini?", "Delete this carousel slide?"))) return;
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "hero_slide",
          action: "delete",
          data: { id },
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Slide carousel berhasil dihapus.", "Carousel slide deleted."));
        await loadCmsData();
      }
    } catch (err) {
      showToast(t("Gagal menghapus slide.", "Failed to delete slide."), "error");
    }
  };

  // ===========================================================================
  // PARTNER (TRUSTED BY) CRUD
  // ===========================================================================
  const handleOpenNewPartner = () => {
    setPartnerDraftQueue([]);
    setEditingPartner({
      id: "",
      name: "",
      logoUrl: "",
      sortOrder: (cmsData?.homepage?.trustedBy?.partners?.length || 0) + 1,
      isActive: true,
    });
    setIsPartnerFormOpen(true);
  };

  const handlePartnerMultiUpload = (files: UploadedFileItem[]) => {
    if (files.length === 0) return;
    const drafts = files.map((file, idx) => ({
      id: "",
      name: cleanFileNameToTitle(file.originalName),
      logoUrl: file.url,
      sortOrder: (cmsData?.homepage?.trustedBy?.partners?.length || 0) + idx + 1,
      isActive: true,
    }));
    setPartnerDraftQueue(drafts);
    setEditingPartner(drafts[0]);
    showToast(t(`Dibuat ${drafts.length} draf mitra dari logo yang diunggah.`, `Created ${drafts.length} partner drafts from the uploaded logos.`));
  };

  const handleSavePartner = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editingPartner?.logoUrl) {
      showToast(t("Harap unggah logo mitra terlebih dahulu.", "Please upload a partner logo first."), "error");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "partner",
          action: "save",
          data: editingPartner,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Mitra laboratorium berhasil disimpan.", "Laboratory partner saved."));
        setIsPartnerFormOpen(false);
        setEditingPartner(null);
        setPartnerDraftQueue([]);
        await loadCmsData();
      } else {
        showToast(json.message || t("Gagal menyimpan mitra.", "Failed to save partner."), "error");
      }
    } catch (err) {
      showToast(t("Gagal menyimpan mitra.", "Failed to save partner."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAllPartnerDrafts = async () => {
    if (partnerDraftQueue.length === 0) return;
    setIsSaving(true);
    try {
      let saved = 0;
      for (const draft of partnerDraftQueue) {
        const res = await fetch("/api/admin/cms/homepage", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "partner",
            action: "save",
            data: draft,
          }),
        });
        if (res.ok) saved++;
      }
      showToast(t(`Berhasil menyimpan ${saved} mitra baru!`, `Saved ${saved} new partners!`));
      setIsPartnerFormOpen(false);
      setEditingPartner(null);
      setPartnerDraftQueue([]);
      await loadCmsData();
    } catch (err) {
      showToast(t("Gagal menyimpan batch mitra.", "Failed to save partner batch."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePartner = async (id: string) => {
    if (!confirm(t("Hapus logo mitra ini?", "Delete this partner logo?"))) return;
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "partner",
          action: "delete",
          data: { id },
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Logo mitra berhasil dihapus.", "Partner logo deleted."));
        await loadCmsData();
      }
    } catch (err) {
      showToast(t("Gagal menghapus mitra.", "Failed to delete partner."), "error");
    }
  };

  // ===========================================================================
  // TESTIMONIALS CRUD
  // ===========================================================================
  const handleOpenNewTestimonial = () => {
    setTestimonialDraftQueue([]);
    setEditingTestimonial({
      id: "",
      name: "",
      roleId: "Kepala Laboratorium Sentral",
      roleEn: "Head of Central Laboratory",
      institution: "RSUP Dr. Sardjito",
      quoteId: "",
      quoteEn: "",
      avatarUrl: "",
      rating: 5,
      sortOrder: (cmsData?.homepage?.testimonials?.items?.length || 0) + 1,
      isActive: true,
    });
    setIsTestimonialFormOpen(true);
  };

  const handleTestimonialMultiUpload = (files: UploadedFileItem[]) => {
    if (files.length === 0) return;
    const drafts = files.map((file, idx) => ({
      id: "",
      name: `dr. ${cleanFileNameToTitle(file.originalName)}`,
      roleId: "Spesialis Patologi Klinik",
      roleEn: "Clinical Pathology Specialist",
      institution: "Rumah Sakit Rujukan",
      quoteId: "Platform Diagnova mempermudah validasi hasil klinis dan monitoring laboratorium kami secara signifikan.",
      quoteEn: "Diagnova significantly simplifies clinical result validation and laboratory monitoring for our team.",
      avatarUrl: file.url,
      rating: 5,
      sortOrder: (cmsData?.homepage?.testimonials?.items?.length || 0) + idx + 1,
      isActive: true,
    }));
    setTestimonialDraftQueue(drafts);
    setEditingTestimonial(drafts[0]);
    showToast(t(`Dibuat ${drafts.length} draf testimoni dari foto dokter yang diunggah.`, `Created ${drafts.length} testimonial drafts from the uploaded doctor photos.`));
  };

  const handleSaveTestimonial = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "testimonial",
          action: "save",
          data: editingTestimonial,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Testimonial berhasil disimpan.", "Testimonial saved."));
        setIsTestimonialFormOpen(false);
        setEditingTestimonial(null);
        setTestimonialDraftQueue([]);
        await loadCmsData();
      } else {
        showToast(json.message || t("Gagal menyimpan testimonial.", "Failed to save testimonial."), "error");
      }
    } catch (err) {
      showToast(t("Gagal menyimpan testimonial.", "Failed to save testimonial."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    if (!confirm(t("Hapus ulasan testimonial ini?", "Delete this testimonial?"))) return;
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "testimonial",
          action: "delete",
          data: { id },
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Testimonial berhasil dihapus.", "Testimonial deleted."));
        await loadCmsData();
      }
    } catch (err) {
      showToast(t("Gagal menghapus testimonial.", "Failed to delete testimonial."), "error");
    }
  };

  // ===========================================================================
  // COMPARISON CRUD
  // ===========================================================================
  const handleOpenNewComparison = () => {
    setEditingComparison({
      id: "",
      number: String((cmsData?.homepage?.comparison?.items?.length || 0) + 1).padStart(2, "0"),
      conventionalTitleId: "",
      conventionalTitleEn: "",
      conventionalDescId: "",
      conventionalDescEn: "",
      diagnovaTitleId: "",
      diagnovaTitleEn: "",
      diagnovaDescId: "",
      diagnovaDescEn: "",
      impactMetric: "70% Lebih Efisien",
      sortOrder: (cmsData?.homepage?.comparison?.items?.length || 0) + 1,
      isActive: true,
    });
    setIsComparisonFormOpen(true);
  };

  const handleSaveComparison = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "comparison_item",
          action: "save",
          data: editingComparison,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Poin komparasi berhasil disimpan.", "Comparison point saved."));
        setIsComparisonFormOpen(false);
        setEditingComparison(null);
        await loadCmsData();
      } else {
        showToast(json.message || t("Gagal menyimpan komparasi.", "Failed to save comparison."), "error");
      }
    } catch (err) {
      showToast(t("Gagal menyimpan komparasi.", "Failed to save comparison."), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteComparison = async (id: string) => {
    if (!confirm(t("Hapus poin perbandingan ini?", "Delete this comparison point?"))) return;
    try {
      const res = await fetch("/api/admin/cms/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "comparison_item",
          action: "delete",
          data: { id },
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(t("Item komparasi berhasil dihapus.", "Comparison item deleted."));
        await loadCmsData();
      }
    } catch (err) {
      showToast(t("Gagal menghapus item komparasi.", "Failed to delete comparison item."), "error");
    }
  };

  // Main Tabs Navigation Definitions
  const mainTabsList: { key: CmsMainTab; label: string; icon: any }[] = [
    { key: "navigation", label: t("Navigasi Website", "Website Navigation"), icon: Compass },
    { key: "homepage", label: "Homepage", icon: Globe },
    { key: "platform", label: "Platform", icon: Cpu },
    { key: "solutions", label: t("Solusi", "Solutions"), icon: Boxes },
    { key: "modules", label: t("Modul", "Modules"), icon: Layers },
    { key: "nova_ai", label: "Nova AI", icon: BrainCircuit },
    { key: "integration", label: t("Integrasi", "Integrations"), icon: Network },
  ];

  const homepageSubTabsList: { key: HomepageSubTab; label: string; labelEn: string; icon: any }[] = HOMEPAGE_SECTIONS;

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center space-y-3">
        <RefreshCw className="h-7 w-7 animate-spin text-[#087BEE]" />
        <p className="text-xs font-semibold text-slate-500">{t("Memuat Pusat CMS Diagnova...", "Loading Diagnova CMS Hub...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold shadow-xl transition-all animate-in fade-in slide-in-from-bottom-3 ${
            toastMessage.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-rose-600 text-white"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header Hub Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#087BEE] border border-blue-200/60">
              {t("Pusat CMS Diagnova", "Diagnova CMS Hub")}
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500 font-medium">{t("Satu Pengelolaan Seluruh Halaman & Navigasi", "One place to manage all pages & navigation")}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            {t("Pusat Pengelolaan Konten (CMS)", "Content Management Hub (CMS)")}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {t("Kelola menu navigasi, beranda, modul, solusi, platform, Nova AI, dan integrasi dari satu tempat.", "Manage navigation menus, homepage, modules, solutions, platform, Nova AI, and integrations in one place.")}
          </p>
        </div>

        {/* Global Toolbar: Language Switcher & Preview */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200/70 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setEditorLang("ID")}
              className={`rounded-lg px-2.5 py-1 transition-all ${
                editorLang === "ID"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t("🇮🇩 Bahasa ID", "🇮🇩 Indonesian (ID)")}
            </button>
            <button
              type="button"
              onClick={() => setEditorLang("EN")}
              className={`rounded-lg px-2.5 py-1 transition-all ${
                editorLang === "EN"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              🇬🇧 English (EN)
            </button>
          </div>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            <Eye className="h-3.5 w-3.5 text-slate-500" />
            <span>{t("Lihat Website", "View Website")}</span>
          </a>
        </div>
      </div>

      {/* INTERNAL CMS NAVIGATION BAR — tiap halaman punya panah dropdown berisi daftar section-nya */}
      <div ref={tabBarRef} className="flex flex-wrap gap-1 border-b border-slate-200/80 pb-px" data-testid="cms-tab-bar">
        {mainTabsList.map((tab) => {
          const Icon = tab.icon;
          const isActive = mainTab === tab.key;
          const items = tab.key === "navigation" ? null : pageSectionItems(tab.key);
          const isOpen = openTabMenu === tab.key;
          return (
            <div key={tab.key} className="relative">
              <button
                type="button"
                data-testid={`cms-tab-${tab.key}`}
                aria-haspopup={items ? "menu" : undefined}
                aria-expanded={items ? isOpen : undefined}
                onClick={() => {
                  if (!items) {
                    goToSection("navigation", null);
                    return;
                  }
                  setOpenTabMenu(isOpen ? null : tab.key);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 ${
                  isActive
                    ? "border-[#087BEE] text-[#087BEE] bg-blue-50/50 shadow-xs"
                    : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-[#087BEE]" : "text-slate-400"}`} />
                <span>{tab.label}</span>
                {items && <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""} ${isActive ? "text-[#087BEE]" : "text-slate-400"}`} />}
              </button>
              {items && isOpen && (
                <div
                  role="menu"
                  data-testid={`cms-tab-menu-${tab.key}`}
                  className="absolute left-0 top-full z-40 mt-1.5 w-64 rounded-xl border border-slate-200/90 bg-white py-2 shadow-[0_14px_36px_-10px_rgba(15,23,42,0.18)]"
                >
                  {(() => {
                    const itemCls = (current: boolean) =>
                      `flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-[13px] transition-colors ${
                        current ? "text-[#087BEE] font-semibold bg-blue-50/60" : "text-slate-600 hover:text-[#087BEE] hover:bg-slate-50"
                      }`;
                    const sharedTag = <span className="text-[10px] font-medium text-slate-400">{t("di Homepage", "on Homepage")}</span>;
                    if (tab.key === "homepage") {
                      return items.map((it) => (
                        <button
                          key={it.key}
                          type="button"
                          role="menuitem"
                          data-testid={`cms-tab-menu-${tab.key}-${it.key}`}
                          onClick={() => goToSection(tab.key, it.key)}
                          className={itemCls(mainTab === "homepage" && homepageTab === it.key)}
                        >
                          <span>{it.label}</span>
                        </button>
                      ));
                    }
                    // Halaman dalam: submenu header website dulu (urutan & nama sama dengan header),
                    // lalu section yang tidak punya submenu agar tetap bisa diedit.
                    const navItems = headerMenuItems(tab.key);
                    const covered = new Set(navItems.filter((n) => n.sectionKey && !n.itemId).map((n) => n.sectionKey));
                    const others = items.filter((it) => !covered.has(it.key));
                    const focusId = innerFocus[tab.key]?.itemId ?? null;
                    return (
                      <>
                        {navItems.map((n, i) => {
                          const current = mainTab === tab.key && n.sectionKey === currentSectionOf(tab.key) && n.itemId === focusId;
                          return (
                            <button
                              key={n.id}
                              type="button"
                              role="menuitem"
                              disabled={!n.sectionKey}
                              title={n.sectionKey ? undefined : t("URL submenu ini tidak menunjuk ke section halaman ini.", "This submenu URL does not point to a section on this page.")}
                              data-testid={`cms-tab-menu-${tab.key}-nav-${i}`}
                              onClick={() => n.sectionKey && goToSection(tab.key, n.sectionKey, n.itemId)}
                              className={`${itemCls(current)} disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-slate-600`}
                            >
                              <span>{n.label}</span>
                              {n.sharedWithHomepage && sharedTag}
                            </button>
                          );
                        })}
                        {others.length > 0 && (
                          <>
                            {navItems.length > 0 && (
                              <p className="mx-4 mt-2 border-t border-slate-100 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {t("Section lain di halaman ini", "Other sections on this page")}
                              </p>
                            )}
                            {others.map((it) => (
                              <button
                                key={it.key}
                                type="button"
                                role="menuitem"
                                data-testid={`cms-tab-menu-${tab.key}-${it.key}`}
                                onClick={() => goToSection(tab.key, it.key)}
                                className={itemCls(mainTab === tab.key && currentSectionOf(tab.key) === it.key && !focusId)}
                              >
                                <span>{it.label}</span>
                                {it.sharedWithHomepage && sharedTag}
                              </button>
                            ))}
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p data-testid="cms-hub-scope-note" className="text-[11px] text-slate-500">
        {t(
          "Pusat Konten mengelola isi Navigasi, Homepage, dan setiap section halaman Platform, Solusi, Modul, Nova AI, dan Integrasi (klik panah pada tab untuk memilih section). Urutan dan tampil/sembunyi section diatur di",
          "The Content Hub manages Navigation, the Homepage, and every section of the Platform, Solutions, Modules, Nova AI, and Integrations pages (click the arrow on a tab to choose a section). Section order and visibility are set in"
        )}{" "}
        <a href="/admin/page-sections" className="font-semibold text-[#087BEE] hover:underline">
          {t("Halaman & Section", "Pages & Sections")}
        </a>
        {t("; footer, FAQ, dan announcement di", "; footer, FAQ, and announcements in")}{" "}
        <a href="/admin/site-content" className="font-semibold text-[#087BEE] hover:underline">
          {t("Konten Global", "Global Content")}
        </a>
        .
      </p>
      {sharedNotice && mainTab === "homepage" && (
        <p data-testid="cms-shared-notice" className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 text-[11px] text-blue-900">
          {sharedNotice}
        </p>
      )}

      {/* HALAMAN DALAM: pilihan section + editor isi section */}
      {INNER_PAGE_TABS.includes(mainTab) && (
        <div className="space-y-5">
          <div className="flex overflow-x-auto gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-semibold scrollbar-none">
            {pageSectionItems(mainTab)
              .filter((it) => !it.sharedWithHomepage)
              .map((it) => {
                const isSubActive = currentSectionOf(mainTab) === it.key;
                return (
                  <button
                    key={it.key}
                    type="button"
                    data-testid={`cms-section-pill-${mainTab}-${it.key}`}
                    onClick={() => goToSection(mainTab, it.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                      isSubActive ? "bg-white text-slate-900 shadow-xs font-bold" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <span>{it.label}</span>
                  </button>
                );
              })}
          </div>
          <InnerPageContentManager
            key={`${mainTab}:${currentSectionOf(mainTab)}`}
            pageKey={mainTab}
            sectionKey={currentSectionOf(mainTab)}
            focusItem={innerFocus[mainTab] ?? null}
          />
        </div>
      )}

      {/* ==================================================================== */}
      {/* 1. TAB: NAVIGASI WEBSITE */}
      {/* ==================================================================== */}
      {mainTab === "navigation" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{t("Struktur Menu Navigasi Website", "Website Navigation Menu Structure")}</h3>
                <p className="text-xs text-slate-500">
                  {t("Kelola menu bar navbar publik, submenu dropdown, dan link target ke halaman atau section beranda.", "Manage the public navbar, dropdown submenus, and target links to pages or homepage sections.")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleOpenNewNavMenu(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("Tambah Menu Utama", "Add Main Menu")}</span>
              </button>
            </div>

            {/* INLINE FORM: TAMBAH / EDIT MENU */}
            {isNavFormOpen && editingNavMenu && (
              <div className="mb-6 rounded-2xl border-2 border-blue-200 bg-blue-50/20 p-5 shadow-sm space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                  <h4 className="text-xs font-bold text-slate-900">
                    {editingNavMenu.id
                      ? t("Edit Menu Navigasi", "Edit Navigation Menu")
                      : editingNavMenu.parentId
                      ? t("Tambah Submenu Baru", "Add New Submenu")
                      : t("Tambah Menu Utama Baru", "Add New Main Menu")}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNavFormOpen(false);
                      setEditingNavMenu(null);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveNavMenu} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("Pilihan Induk Menu", "Parent Menu")}
                      </label>
                      <select
                        value={editingNavMenu.parentId || ""}
                        onChange={(e) =>
                          setEditingNavMenu({
                            ...editingNavMenu,
                            parentId: e.target.value || null,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
                      >
                        <option value="">{t("(Menu Utama / Root Navigasi)", "(Main Menu / Navigation Root)")}</option>
                        {navMenus.map((root) => (
                          <option key={root.id} value={root.id}>
                            {`${t("Submenu dari:", "Submenu of:")} ${root.labelId}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("Icon Nama (Lucide)", "Icon Name (Lucide)")}
                      </label>
                      <input
                        type="text"
                        value={editingNavMenu.iconName || "Layers"}
                        onChange={(e) => setEditingNavMenu({ ...editingNavMenu, iconName: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
                        placeholder={t("Contoh: Layers, Activity, Cpu, Sparkles, Compass", "Example: Layers, Activity, Cpu, Sparkles, Compass")}
                      />
                      <p className="mt-1 text-[10px] text-slate-500">
                        {t("Ikon & deskripsi disimpan, tetapi desain dropdown navigasi saat ini hanya menampilkan label.", "Icon & description are saved, but the current navigation dropdown design only shows the label.")}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("Label Menu (Bahasa Indonesia) *", "Menu Label (Indonesian) *")}
                      </label>
                      <input
                        type="text"
                        required
                        data-testid="nav-form-labelId"
                        value={editingNavMenu.labelId || ""}
                        onChange={(e) => setEditingNavMenu({ ...editingNavMenu, labelId: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("Label Menu (English) *", "Menu Label (English) *")}
                      </label>
                      <input
                        type="text"
                        required
                        data-testid="nav-form-labelEn"
                        value={editingNavMenu.labelEn || ""}
                        onChange={(e) => setEditingNavMenu({ ...editingNavMenu, labelEn: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("URL Tujuan Halaman (Path)", "Target Page URL (Path)")}
                      </label>
                      <input
                        type="text"
                        data-testid="nav-form-url"
                        list="nav-url-targets"
                        value={editingNavMenu.url || ""}
                        onChange={(e) => setEditingNavMenu({ ...editingNavMenu, url: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white font-mono"
                        placeholder={t("Contoh: /platform#automation atau /solutions", "Example: /platform#automation or /solutions")}
                      />
                      <datalist id="nav-url-targets">
                        {navUrlSuggestions.map((u) => (
                          <option key={u} value={u} />
                        ))}
                      </datalist>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {t(
                          "Pilih dari saran (halaman & section yang tersedia) atau ketik path sendiri. Format: /halaman, /halaman#section, atau https://…",
                          "Choose from the suggestions (available pages & sections) or type your own path. Format: /page, /page#section, or https://…"
                        )}
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("Atau Target Anchor Section Beranda", "Or Homepage Section Anchor Target")}
                      </label>
                      <select
                        value={editingNavMenu.sectionKey || ""}
                        onChange={(e) =>
                          setEditingNavMenu({
                            ...editingNavMenu,
                            sectionKey: e.target.value || null,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
                      >
                        <option value="">{t("(Tidak ditautkan ke section)", "(Not linked to a section)")}</option>
                        <option value="hero">Hero Carousel (#hero)</option>
                        <option value="workflow">{t("Alur Kerja (#workflow)", "Workflow (#workflow)")}</option>
                        <option value="infrastructure">{t("Infrastruktur (#infrastructure)", "Infrastructure (#infrastructure)")}</option>
                        <option value="about">{t("Tentang Diagnova (#about)", "About Diagnova (#about)")}</option>
                        <option value="comparison">{t("Komparasi (#comparison)", "Comparison (#comparison)")}</option>
                        <option value="testimonials">{t("Testimonial (#testimonials)", "Testimonials (#testimonials)")}</option>
                        <option value="cta">{t("Banner CTA (#cta)", "CTA Banner (#cta)")}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("Deskripsi Singkat Submenu (ID)", "Short Submenu Description (ID)")}
                      </label>
                      <input
                        type="text"
                        value={editingNavMenu.descriptionId || ""}
                        onChange={(e) =>
                          setEditingNavMenu({ ...editingNavMenu, descriptionId: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t("Deskripsi Singkat Submenu (EN)", "Short Submenu Description (EN)")}
                      </label>
                      <input
                        type="text"
                        value={editingNavMenu.descriptionEn || ""}
                        onChange={(e) =>
                          setEditingNavMenu({ ...editingNavMenu, descriptionEn: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200/80 pt-3">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-semibold text-slate-700">{t("Urutan:", "Order:")}</label>
                        <input
                          type="number"
                          data-testid="nav-form-order"
                          value={editingNavMenu.sortOrder || 1}
                          onChange={(e) =>
                            setEditingNavMenu({
                              ...editingNavMenu,
                              sortOrder: parseInt(e.target.value, 10) || 1,
                            })
                          }
                          className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          data-testid="nav-form-active"
                          checked={editingNavMenu.isActive ?? true}
                          onChange={(e) =>
                            setEditingNavMenu({ ...editingNavMenu, isActive: e.target.checked })
                          }
                          className="rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span>{t("Aktif di Navbar", "Active in Navbar")}</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNavFormOpen(false);
                          setEditingNavMenu(null);
                        }}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        {t("Batal", "Cancel")}
                      </button>
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 shadow-xs"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span data-testid="nav-form-save">{t("Simpan Menu", "Save Menu")}</span>
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* HIERARCHICAL MENUS LIST */}
            <div className="space-y-3">
              {navMenus.map((rootMenu) => {
                const isExpanded = expandedNavId === rootMenu.id;
                const hasSubs = rootMenu.submenus && rootMenu.submenus.length > 0;
                return (
                  <div
                    key={rootMenu.id}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-blue-300 transition-all shadow-xs"
                  >
                    <div className="p-4 flex items-center justify-between gap-3 bg-slate-50/40">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          data-testid={`nav-expand-${rootMenu.id}`}
                          onClick={() => setExpandedNavId(isExpanded ? null : rootMenu.id)}
                          className="p-1 rounded text-slate-400 hover:text-slate-600"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </button>
                        <div className="h-8 w-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-[#087BEE] font-bold text-xs">
                          {rootMenu.sortOrder}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-slate-900">{rootMenu.labelId}</h4>
                            <span className="text-[11px] text-slate-400 font-normal">({rootMenu.labelEn})</span>
                            <span className={rootMenu.isActive ? "text-[10px] text-emerald-600 font-bold" : "text-[10px] text-slate-400"}>
                              {rootMenu.isActive ? t("● Aktif", "● Active") : t("○ Non-aktif", "○ Inactive")}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {rootMenu.sectionKey ? `#${rootMenu.sectionKey}` : rootMenu.url || t("(Menu Grup)", "(Menu Group)")} •{" "}
                            {rootMenu.submenus?.length || 0} Submenu
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid={`nav-add-sub-${rootMenu.id}`}
                          onClick={() => handleOpenNewNavMenu(rootMenu.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Plus className="h-3 w-3 text-emerald-600" />
                          <span>Submenu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNavMenu({ ...rootMenu, parentId: null });
                            setIsNavFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-blue-600 hover:bg-slate-50"
                          title="Edit Menu"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNavMenu(rootMenu.id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title={t("Hapus Menu", "Delete Menu")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Submenus Drawer */}
                    {isExpanded && !hasSubs && (
                      <div className="border-t border-slate-100 bg-slate-50/20 p-3 text-[11px] text-slate-500">
                        {t("Belum ada submenu. Gunakan tombol \"+ Submenu\" untuk menambah.", "No submenus yet. Use the \"+ Submenu\" button to add one.")}
                      </div>
                    )}
                    {isExpanded && hasSubs && (
                      <div className="border-t border-slate-100 bg-slate-50/20 p-3 space-y-2">
                        {rootMenu.submenus.map((sub: any, subIndex: number) => (
                          <div
                            key={sub.id}
                            data-testid={`nav-sub-${rootMenu.id}-${subIndex}`}
                            className={
                              "flex items-center justify-between rounded-lg border p-2.5 hover:border-blue-200 " +
                              (sub.isActive ? "border-slate-200/80 bg-white" : "border-dashed border-slate-300 bg-slate-50")
                            }
                          >
                            <div className="flex items-center gap-2.5 pl-6">
                              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-slate-900">{sub.labelId}</span>
                                  <span className="text-[10px] text-slate-400">({sub.labelEn})</span>
                                  <span className={sub.isActive ? "text-[10px] text-emerald-600" : "text-[10px] text-slate-400"}>
                                    {sub.isActive ? "●" : "○"}
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                                  {sub.descriptionId || sub.url || (sub.sectionKey ? `#${sub.sectionKey}` : "-")}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`nav-sub-up-${rootMenu.id}-${subIndex}`}
                                disabled={isSaving || subIndex === 0}
                                onClick={() => handleMoveSubmenu(rootMenu, subIndex, -1)}
                                className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-30"
                                title={t("Naikkan", "Move up")}
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                data-testid={`nav-sub-down-${rootMenu.id}-${subIndex}`}
                                disabled={isSaving || subIndex === rootMenu.submenus.length - 1}
                                onClick={() => handleMoveSubmenu(rootMenu, subIndex, 1)}
                                className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-30"
                                title={t("Turunkan", "Move down")}
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                data-testid={`nav-sub-toggle-${rootMenu.id}-${subIndex}`}
                                disabled={isSaving}
                                onClick={() => handleToggleSubmenu(rootMenu, sub)}
                                className={
                                  "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border " +
                                  (sub.isActive ? "border-emerald-200 text-emerald-700 bg-emerald-50" : "border-slate-300 text-slate-600 bg-white")
                                }
                                title={sub.isActive ? t("Sembunyikan dari navigasi", "Hide from navigation") : t("Tampilkan di navigasi", "Show in navigation")}
                              >
                                {sub.isActive ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                                {sub.isActive ? t("Tampil", "Visible") : t("Disembunyikan", "Hidden")}
                              </button>
                              <button
                                type="button"
                                data-testid={`nav-sub-edit-${rootMenu.id}-${subIndex}`}
                                onClick={() => {
                                  setEditingNavMenu({ ...sub, parentId: rootMenu.id });
                                  setIsNavFormOpen(true);
                                }}
                                className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                                title="Edit Submenu"
                              >
                                <Edit className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                data-testid={`nav-sub-delete-${rootMenu.id}-${subIndex}`}
                                onClick={() => handleDeleteNavMenu(sub.id, true)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title={t("Hapus Submenu", "Delete Submenu")}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. TAB: HOMEPAGE */}
      {/* ==================================================================== */}
      {mainTab === "homepage" && (
        <div className="space-y-6">
          {/* Sub-tabs for 8 homepage sections */}
          <div className="flex overflow-x-auto gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-semibold scrollbar-none">
            {homepageSubTabsList.map((st) => {
              const Icon = st.icon;
              const isSubActive = homepageTab === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  data-testid={`cms-section-pill-homepage-${st.key}`}
                  onClick={() => goToSection("homepage", st.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                    isSubActive
                      ? "bg-white text-slate-900 shadow-xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isSubActive ? "text-[#087BEE]" : "text-slate-400"}`} />
                  <span>{t(st.label, st.labelEn)}</span>
                </button>
              );
            })}
          </div>

          {/* HOMEPAGE SECTION CONTENT: HERO CAROUSEL */}
          {homepageTab === "hero" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Daftar Slide Carousel Hero", "Hero Carousel Slides")}</h3>
                  <p className="text-xs text-slate-500">
                    {t("Kelola gambar banner 16:9, teks judul, tombol aksi (CTA), dan urutan slide utama beranda.", "Manage 16:9 banner images, headline text, call-to-action (CTA) buttons, and the order of the main homepage slides.")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenNewSlide}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-xs shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("Tambah Slide Baru", "Add New Slide")}</span>
                </button>
              </div>

              {/* INLINE FORM: HERO SLIDE */}
              {isSlideFormOpen && editingSlide && (
                <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/20 p-5 space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                    <h4 className="text-xs font-bold text-slate-900">
                      {editingSlide.id ? t("Edit Slide Carousel", "Edit Carousel Slide") : t("Tambah Slide Baru", "Add New Slide")}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSlideFormOpen(false);
                        setEditingSlide(null);
                        setSlideDraftQueue([]);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {slideDraftQueue.length > 1 && (
                    <div className="rounded-xl bg-blue-100/60 p-3 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-blue-900">
                        {slideDraftQueue.length} {t("Draf Slide Dibuat:", "Slide Drafts Created:")}
                        <div className="flex gap-1.5 mt-1.5">
                          {slideDraftQueue.map((draft, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setActiveSlideDraftIndex(idx);
                                setEditingSlide(draft);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                activeSlideDraftIndex === idx
                                  ? "bg-[#087BEE] text-white"
                                  : "bg-white text-slate-700 border border-slate-200"
                              }`}
                            >
                              Slide #{idx + 1}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveAllSlideDrafts}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{t("Simpan Semua", "Save All")} ({slideDraftQueue.length})</span>
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSaveSlide} className="space-y-4">
                    <ImageUploader
                      value={editingSlide.imageUrl || ""}
                      onChange={(url: string) => setEditingSlide({ ...editingSlide, imageUrl: url })}
                      label={t("Gambar Background Slide Banner *", "Slide Banner Background Image *")}
                      hint={t("Seret 1 banner atau pilih banyak file untuk membuat draf slide otomatis", "Drag 1 banner or select multiple files to create slide drafts automatically")}
                      aspectRatio="video"
                      allowMultiple={true}
                      onMultiUpload={handleSlideMultiUpload}
                      required={true}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Judul (ID) *", "Title (ID) *")}</label>
                        <input
                          type="text"
                          required
                          value={editingSlide.titleId || ""}
                          onChange={(e) => setEditingSlide({ ...editingSlide, titleId: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Judul (EN) *", "Title (EN) *")}</label>
                        <input
                          type="text"
                          required
                          value={editingSlide.titleEn || ""}
                          onChange={(e) => setEditingSlide({ ...editingSlide, titleEn: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Deskripsi (ID)", "Description (ID)")}</label>
                        <textarea
                          rows={2}
                          value={editingSlide.subtitleId || ""}
                          onChange={(e) => setEditingSlide({ ...editingSlide, subtitleId: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Deskripsi (EN)", "Description (EN)")}</label>
                        <textarea
                          rows={2}
                          value={editingSlide.subtitleEn || ""}
                          onChange={(e) => setEditingSlide({ ...editingSlide, subtitleEn: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Teks CTA (ID)", "CTA Text (ID)")}</label>
                        <input
                          type="text"
                          value={editingSlide.ctaPrimaryTextId || ""}
                          onChange={(e) => setEditingSlide({ ...editingSlide, ctaPrimaryTextId: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Teks CTA (EN)", "CTA Text (EN)")}</label>
                        <input
                          type="text"
                          value={editingSlide.ctaPrimaryTextEn || ""}
                          onChange={(e) => setEditingSlide({ ...editingSlide, ctaPrimaryTextEn: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("URL CTA", "CTA URL")}</label>
                        <input
                          type="text"
                          value={editingSlide.ctaPrimaryUrl || "/request-demo"}
                          onChange={(e) => setEditingSlide({ ...editingSlide, ctaPrimaryUrl: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-200/80 pt-3">
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold text-slate-700">{t("Urutan:", "Order:")}</label>
                          <input
                            type="number"
                            value={editingSlide.sortOrder || 1}
                            onChange={(e) =>
                              setEditingSlide({ ...editingSlide, sortOrder: parseInt(e.target.value, 10) || 1 })
                            }
                            className="w-16 rounded-lg border border-slate-200 px-2.5 py-1 text-xs bg-white text-slate-800"
                          />
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={editingSlide.isActive ?? true}
                            onChange={(e) => setEditingSlide({ ...editingSlide, isActive: e.target.checked })}
                            className="rounded text-blue-600 focus:ring-blue-500"
                          />
                          <span>{t("Aktif", "Active")}</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsSlideFormOpen(false);
                            setEditingSlide(null);
                            setSlideDraftQueue([]);
                          }}
                          className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          {t("Batal", "Cancel")}
                        </button>
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 shadow-xs"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>{t("Simpan Slide", "Save Slide")}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}

              {/* SLIDES GRID */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {cmsData?.homepage?.hero?.slides?.map((slide: any, index: number) => (
                  <div
                    key={slide.id}
                    className="group relative rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-300 hover:shadow-xs transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 mb-2">
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 border border-blue-200 text-[#087BEE] font-bold">
                          Slide #{slide.sortOrder || index + 1}
                        </span>
                        <span className={slide.isActive ? "text-emerald-600 font-bold" : "text-slate-400"}>
                          {slide.isActive ? t("● Aktif", "● Active") : t("○ Non-aktif", "○ Inactive")}
                        </span>
                      </div>

                      <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-100 mb-3 border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={slide.imageUrl}
                          alt="Hero banner"
                          className="h-full w-full object-cover transition-transform group-hover:scale-105 duration-300"
                        />
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2 mb-1">
                        {editorLang === "ID" ? slide.titleId : slide.titleEn}
                      </h4>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {editorLang === "ID" ? slide.subtitleId : slide.subtitleEn}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSlide(slide);
                          setIsSlideFormOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Edit className="h-3 w-3 text-blue-600" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlide(slide.id)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title={t("Hapus", "Delete")}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HOMEPAGE SECTION CONTENT: TRUSTED BY */}
          {homepageTab === "trusted_by" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Daftar Mitra & Institusi Laboratorium", "Partners & Laboratory Institutions")}</h3>
                  <p className="text-xs text-slate-500">{t("Logo rumah sakit dan laboratorium yang berputar pada running ticker.", "Hospital and laboratory logos shown in the scrolling ticker.")}</p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenNewPartner}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-xs shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("Tambah Mitra Baru", "Add New Partner")}</span>
                </button>
              </div>

              {isPartnerFormOpen && editingPartner && (
                <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/20 p-5 space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                    <h4 className="text-xs font-bold text-slate-900">
                      {editingPartner.id ? t("Edit Mitra", "Edit Partner") : t("Tambah Mitra Baru", "Add New Partner")}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPartnerFormOpen(false);
                        setEditingPartner(null);
                        setPartnerDraftQueue([]);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {partnerDraftQueue.length > 1 && (
                    <div className="rounded-xl bg-blue-100/60 p-3 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-900">
                        {t(
                          `Terpilih ${partnerDraftQueue.length} logo mitra sekaligus. Simpan otomatis atau sesuaikan nama di bawah.`,
                          `${partnerDraftQueue.length} partner logos selected. Save them all at once or adjust the names below.`
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveAllPartnerDrafts}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{t("Simpan Semua", "Save All")} ({partnerDraftQueue.length})</span>
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSavePartner} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                      <ImageUploader
                        value={editingPartner.logoUrl || ""}
                        onChange={(url: string) => setEditingPartner({ ...editingPartner, logoUrl: url })}
                        label={t("Upload Logo Mitra (SVG / PNG Transparan) *", "Upload Partner Logo (SVG / Transparent PNG) *")}
                        hint={t("Seret berkas logo atau pilih folder untuk impor massal", "Drag logo files or choose a folder for bulk import")}
                        aspectRatio="square"
                        allowMultiple={true}
                        allowFolder={true}
                        onMultiUpload={handlePartnerMultiUpload}
                        required={true}
                      />

                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Nama Mitra / RS *", "Partner / Hospital Name *")}</label>
                          <input
                            type="text"
                            required
                            value={editingPartner.name || ""}
                            onChange={(e) => setEditingPartner({ ...editingPartner, name: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                          />
                        </div>

                        <div className="flex items-center gap-4 pt-1">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Urutan", "Order")}</label>
                            <input
                              type="number"
                              value={editingPartner.sortOrder || 1}
                              onChange={(e) =>
                                setEditingPartner({
                                  ...editingPartner,
                                  sortOrder: parseInt(e.target.value, 10) || 1,
                                })
                              }
                              className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white text-slate-800"
                            />
                          </div>

                          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 mt-5">
                            <input
                              type="checkbox"
                              checked={editingPartner.isActive ?? true}
                              onChange={(e) => setEditingPartner({ ...editingPartner, isActive: e.target.checked })}
                              className="rounded text-blue-600"
                            />
                            <span>{t("Aktif", "Active")}</span>
                          </label>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setIsPartnerFormOpen(false);
                              setEditingPartner(null);
                            }}
                            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
                          >
                            {t("Batal", "Cancel")}
                          </button>
                          <button
                            type="submit"
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                          >
                            <Save className="h-3.5 w-3.5" />
                            <span>{t("Simpan Mitra", "Save Partner")}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {cmsData?.homepage?.trustedBy?.partners?.map((p: any) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col items-center justify-between text-center hover:border-blue-300 hover:shadow-xs transition-all"
                  >
                    <div className="h-12 w-full flex items-center justify-center p-1 bg-slate-50 rounded-lg mb-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.logoUrl} alt={p.name} className="h-8 max-w-full object-contain" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-800 truncate w-full mb-2" title={p.name}>
                      {p.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPartner(p);
                          setIsPartnerFormOpen(true);
                        }}
                        className="p-1 rounded text-slate-500 hover:text-blue-600"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePartner(p.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HOMEPAGE SECTION CONTENT: ABOUT */}
          {homepageTab === "about" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Konten Narasi Tentang Diagnova", "About Diagnova Narrative")}</h3>
                  <p className="text-xs text-slate-500">{t("Badge pill, statement scroll-reveal, narasi, dan visual gambar DNA/Lab.", "Badge pill, scroll-reveal statement, narrative, and DNA/Lab visual.")}</p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => saveCurrentSection("about")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 shadow-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{t("Simpan Konten About", "Save About Content")}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5">
                  <ImageUploader
                    value={sectionForms["about"]?.extraContent?.imageUrl || ""}
                    onChange={(url: string) => handleExtraContentChange("about", "imageUrl", url)}
                    label={t("Gambar Ilustrasi Struktur Lab / DNA", "Lab / DNA Structure Illustration")}
                    hint={t("Format Webp atau PNG transparan untuk visual samping narasi", "WebP or transparent PNG for the visual beside the narrative")}
                    aspectRatio="square"
                  />
                </div>
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Pill ({editorLang})</label>
                    <input
                      type="text"
                      value={
                        editorLang === "ID"
                          ? sectionForms["about"]?.badgeId || ""
                          : sectionForms["about"]?.badgeEn || ""
                      }
                      onChange={(e) =>
                        handleSectionFieldChange("about", editorLang === "ID" ? "badgeId" : "badgeEn", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t("Statement Utama (Scroll-Reveal)", "Main Statement (Scroll-Reveal)")} ({editorLang})
                    </label>
                    <textarea
                      rows={3}
                      value={
                        editorLang === "ID"
                          ? sectionForms["about"]?.titleId || ""
                          : sectionForms["about"]?.titleEn || ""
                      }
                      onChange={(e) =>
                        handleSectionFieldChange("about", editorLang === "ID" ? "titleId" : "titleEn", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-white text-slate-800 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Paragraf Penjelas", "Supporting Paragraph")} ({editorLang})</label>
                    <textarea
                      rows={4}
                      value={
                        editorLang === "ID"
                          ? sectionForms["about"]?.subtitleId || ""
                          : sectionForms["about"]?.subtitleEn || ""
                      }
                      onChange={(e) =>
                        handleSectionFieldChange("about", editorLang === "ID" ? "subtitleId" : "subtitleEn", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-white text-slate-800"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* HOMEPAGE SECTION CONTENT: COMPARISON */}
          {homepageTab === "comparison" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Daftar Poin Komparasi", "Comparison Points")}</h3>
                  <p className="text-xs text-slate-500">{t("Perbandingan sistem konvensional vs keunggulan Diagnova AI.", "Conventional systems vs. the advantages of Diagnova AI.")}</p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenNewComparison}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-xs shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("Tambah Poin Komparasi", "Add Comparison Point")}</span>
                </button>
              </div>

              {isComparisonFormOpen && editingComparison && (
                <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/20 p-5 space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                    <h4 className="text-xs font-bold text-slate-900">
                      {editingComparison.id ? t("Edit Poin Komparasi", "Edit Comparison Point") : t("Tambah Poin Baru", "Add New Point")}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setIsComparisonFormOpen(false);
                        setEditingComparison(null);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveComparison} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Nomor / Poin *", "Number / Point *")}</label>
                        <input
                          type="text"
                          required
                          value={editingComparison.number || "01"}
                          onChange={(e) => setEditingComparison({ ...editingComparison, number: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Metrik Dampak / Tag", "Impact Metric / Tag")}</label>
                        <input
                          type="text"
                          value={editingComparison.impactMetric || "70% Lebih Efisien"}
                          onChange={(e) =>
                            setEditingComparison({ ...editingComparison, impactMetric: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Urutan", "Order")}</label>
                        <input
                          type="number"
                          value={editingComparison.sortOrder || 1}
                          onChange={(e) =>
                            setEditingComparison({
                              ...editingComparison,
                              sortOrder: parseInt(e.target.value, 10) || 1,
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-rose-200 bg-rose-50/30 p-3.5 space-y-3">
                        <span className="text-[11px] font-bold text-rose-700 uppercase">{t("Sistem Konvensional", "Conventional System")}</span>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Judul", "Title")} ({editorLang})</label>
                          <input
                            type="text"
                            required
                            value={
                              editorLang === "ID"
                                ? editingComparison.conventionalTitleId || ""
                                : editingComparison.conventionalTitleEn || ""
                            }
                            onChange={(e) =>
                              setEditingComparison({
                                ...editingComparison,
                                [editorLang === "ID" ? "conventionalTitleId" : "conventionalTitleEn"]: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Deskripsi", "Description")} ({editorLang})</label>
                          <textarea
                            rows={2}
                            value={
                              editorLang === "ID"
                                ? editingComparison.conventionalDescId || ""
                                : editingComparison.conventionalDescEn || ""
                            }
                            onChange={(e) =>
                              setEditingComparison({
                                ...editingComparison,
                                [editorLang === "ID" ? "conventionalDescId" : "conventionalDescEn"]: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                          />
                        </div>
                      </div>

                      <div className="rounded-xl border border-blue-200 bg-blue-50/30 p-3.5 space-y-3">
                        <span className="text-[11px] font-bold text-[#087BEE] uppercase">{t("Keunggulan Diagnova", "Diagnova Advantage")}</span>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Judul", "Title")} ({editorLang})</label>
                          <input
                            type="text"
                            required
                            value={
                              editorLang === "ID"
                                ? editingComparison.diagnovaTitleId || ""
                                : editingComparison.diagnovaTitleEn || ""
                            }
                            onChange={(e) =>
                              setEditingComparison({
                                ...editingComparison,
                                [editorLang === "ID" ? "diagnovaTitleId" : "diagnovaTitleEn"]: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Deskripsi", "Description")} ({editorLang})</label>
                          <textarea
                            rows={2}
                            value={
                              editorLang === "ID"
                                ? editingComparison.diagnovaDescId || ""
                                : editingComparison.diagnovaDescEn || ""
                            }
                            onChange={(e) =>
                              setEditingComparison({
                                ...editingComparison,
                                [editorLang === "ID" ? "diagnovaDescId" : "diagnovaDescEn"]: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => {
                          setIsComparisonFormOpen(false);
                          setEditingComparison(null);
                        }}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
                      >
                        {t("Batal", "Cancel")}
                      </button>
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{t("Simpan Komparasi", "Save Comparison")}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {cmsData?.homepage?.comparison?.items?.map((item: any) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between hover:border-blue-300 hover:shadow-xs transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
                        <span className="text-[#087BEE] font-mono">{t("Poin", "Point")} #{item.number}</span>
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] text-blue-700 border border-blue-200/60 font-semibold">
                          {item.impactMetric}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-1">
                        {editorLang === "ID" ? item.diagnovaTitleId : item.diagnovaTitleEn}
                      </h4>
                      <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                        {editorLang === "ID" ? item.diagnovaDescId : item.diagnovaDescEn}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3 mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingComparison(item);
                          setIsComparisonFormOpen(true);
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-blue-600"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteComparison(item.id)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HOMEPAGE SECTION CONTENT: WORKFLOW */}
          {homepageTab === "workflow" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Alur Kerja Laboratorium (4 Tahapan)", "Laboratory Workflow (4 Stages)")}</h3>
                  <p className="text-xs text-slate-500">{t("Penerimaan sampel, verifikasi otomatis, delta check, hingga rilis hasil.", "Sample intake, automatic verification, delta check, through to result release.")}</p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => saveCurrentSection("workflow")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{t("Simpan Alur Kerja", "Save Workflow")}</span>
                </button>
              </div>

              {/* Tampilkan / sembunyikan seluruh section Alur Kerja di homepage */}
              {(() => {
                const sectionOn = sectionForms["workflow"]?.isPublished !== false;
                return (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                      sectionOn ? "border-emerald-200 bg-emerald-50/60" : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {t("Section Alur Kerja di homepage", "Workflow section on homepage")}:{" "}
                        <span className={sectionOn ? "text-emerald-700" : "text-slate-500"}>
                          {sectionOn ? t("Aktif (tampil)", "Active (shown)") : t("Nonaktif (disembunyikan)", "Inactive (hidden)")}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {t("Perubahan berlaku setelah klik Simpan Alur Kerja.", "Changes apply after clicking Save Workflow.")}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sectionOn}
                      onClick={() => handleSectionFieldChange("workflow", "isPublished", !sectionOn)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold border transition-colors ${
                        sectionOn
                          ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                          : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                      }`}
                    >
                      {sectionOn ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {sectionOn ? t("Nonaktifkan Section", "Deactivate Section") : t("Aktifkan Section", "Activate Section")}
                    </button>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Section ({editorLang})</label>
                  <input
                    type="text"
                    value={
                      editorLang === "ID"
                        ? sectionForms["workflow"]?.badgeId || ""
                        : sectionForms["workflow"]?.badgeEn || ""
                    }
                    onChange={(e) =>
                      handleSectionFieldChange("workflow", editorLang === "ID" ? "badgeId" : "badgeEn", e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Judul Utama", "Main Title")} ({editorLang})</label>
                  <input
                    type="text"
                    value={
                      editorLang === "ID"
                        ? sectionForms["workflow"]?.titleId || ""
                        : sectionForms["workflow"]?.titleEn || ""
                    }
                    onChange={(e) =>
                      handleSectionFieldChange("workflow", editorLang === "ID" ? "titleId" : "titleEn", e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 mb-3">{t("Detail 4 Langkah Alur Kerja", "4 Workflow Step Details")}</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sectionForms["workflow"]?.extraContent?.steps?.map((step: any, idx: number) => {
                    const allSteps: any[] = sectionForms["workflow"].extraContent.steps;
                    const stepOn = step.isActive !== false;
                    const activeCount = allSteps.filter((s) => s.isActive !== false).length;
                    const isLastActive = stepOn && activeCount <= 1;
                    return (
                    <div
                      key={step.id || idx}
                      className={`rounded-xl border p-4 space-y-3 transition-opacity ${
                        stepOn ? "border-slate-200 bg-slate-50/50" : "border-dashed border-slate-300 bg-white opacity-70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#087BEE]">
                        <span className="flex items-center gap-2">
                          {t("Langkah", "Step")} {step.number || idx + 1}
                          <span
                            className={`px-1.5 py-px rounded text-[10px] font-semibold border ${
                              stepOn ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-300"
                            }`}
                          >
                            {stepOn ? t("Aktif", "Active") : t("Nonaktif", "Inactive")}
                          </span>
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={stepOn}
                          disabled={isLastActive}
                          title={
                            isLastActive
                              ? t("Minimal satu langkah harus aktif. Untuk menyembunyikan semuanya, nonaktifkan section.", "At least one step must stay active. To hide all, deactivate the section.")
                              : undefined
                          }
                          onClick={() => {
                            const newSteps = [...allSteps];
                            newSteps[idx] = { ...newSteps[idx], isActive: !stepOn };
                            handleExtraContentChange("workflow", "steps", newSteps);
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                            stepOn
                              ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                              : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {stepOn ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                          {stepOn ? t("Nonaktifkan", "Deactivate") : t("Aktifkan", "Activate")}
                        </button>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("Judul", "Title")} ({editorLang})</label>
                        <input
                          type="text"
                          value={editorLang === "ID" ? step.titleId : step.titleEn}
                          onChange={(e) => {
                            const newSteps = [...sectionForms["workflow"].extraContent.steps];
                            newSteps[idx] = {
                              ...newSteps[idx],
                              [editorLang === "ID" ? "titleId" : "titleEn"]: e.target.value,
                            };
                            handleExtraContentChange("workflow", "steps", newSteps);
                          }}
                          className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("Deskripsi", "Description")} ({editorLang})</label>
                        <textarea
                          rows={2}
                          value={editorLang === "ID" ? step.descriptionId : step.descriptionEn}
                          onChange={(e) => {
                            const newSteps = [...sectionForms["workflow"].extraContent.steps];
                            newSteps[idx] = {
                              ...newSteps[idx],
                              [editorLang === "ID" ? "descriptionId" : "descriptionEn"]: e.target.value,
                            };
                            handleExtraContentChange("workflow", "steps", newSteps);
                          }}
                          className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-[11px] text-slate-500">
                  {t(
                    "Langkah yang dinonaktifkan tidak tampil di homepage; nomor langkah lainnya otomatis diurutkan ulang. Klik Simpan Alur Kerja untuk menerapkan.",
                    "Inactive steps are hidden on the homepage; remaining step numbers are renumbered automatically. Click Save Workflow to apply."
                  )}
                </p>
              </div>
            </div>
          )}

          {/* HOMEPAGE SECTION CONTENT: INFRASTRUCTURE */}
          {homepageTab === "infrastructure" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Infrastruktur & Fitur Utama", "Infrastructure & Key Features")}</h3>
                  <p className="text-xs text-slate-500">{t("Pilar otomatisasi 100%, integrasi tanpa sekat, dan Nova AI Copilot.", "Pillars: 100% automation, seamless integration, and Nova AI Copilot.")}</p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => saveCurrentSection("infrastructure")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{t("Simpan Infrastruktur", "Save Infrastructure")}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Section ({editorLang})</label>
                  <input
                    type="text"
                    value={
                      editorLang === "ID"
                        ? sectionForms["infrastructure"]?.badgeId || ""
                        : sectionForms["infrastructure"]?.badgeEn || ""
                    }
                    onChange={(e) =>
                      handleSectionFieldChange("infrastructure", editorLang === "ID" ? "badgeId" : "badgeEn", e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Judul Utama", "Main Title")} ({editorLang})</label>
                  <input
                    type="text"
                    value={
                      editorLang === "ID"
                        ? sectionForms["infrastructure"]?.titleId || ""
                        : sectionForms["infrastructure"]?.titleEn || ""
                    }
                    onChange={(e) =>
                      handleSectionFieldChange("infrastructure", editorLang === "ID" ? "titleId" : "titleEn", e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 mb-3">{t("3 Kartu Fitur", "3 Feature Cards")}</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {sectionForms["infrastructure"]?.extraContent?.cards?.map((card: any, idx: number) => (
                    <div key={card.id || idx} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#087BEE]">
                        {t("Kartu", "Card")} #{idx + 1}: {card.id}
                      </span>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("Judul", "Title")} ({editorLang})</label>
                        <input
                          type="text"
                          value={editorLang === "ID" ? card.titleId : card.titleEn}
                          onChange={(e) => {
                            const newCards = [...sectionForms["infrastructure"].extraContent.cards];
                            newCards[idx] = {
                              ...newCards[idx],
                              [editorLang === "ID" ? "titleId" : "titleEn"]: e.target.value,
                            };
                            handleExtraContentChange("infrastructure", "cards", newCards);
                          }}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("Deskripsi", "Description")} ({editorLang})</label>
                        <textarea
                          rows={3}
                          value={editorLang === "ID" ? card.descriptionId : card.descriptionEn}
                          onChange={(e) => {
                            const newCards = [...sectionForms["infrastructure"].extraContent.cards];
                            newCards[idx] = {
                              ...newCards[idx],
                              [editorLang === "ID" ? "descriptionId" : "descriptionEn"]: e.target.value,
                            };
                            handleExtraContentChange("infrastructure", "cards", newCards);
                          }}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* HOMEPAGE SECTION CONTENT: TESTIMONIALS */}
          {homepageTab === "testimonials" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Daftar Testimonial Pengguna & Dokter", "User & Doctor Testimonials")}</h3>
                  <p className="text-xs text-slate-500">{t("Ulasan dokter spesialis patologi klinik, kepala lab, dan direktur RS.", "Reviews from clinical pathologists, lab heads, and hospital directors.")}</p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenNewTestimonial}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-xs shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("Tambah Testimonial Baru", "Add New Testimonial")}</span>
                </button>
              </div>

              {isTestimonialFormOpen && editingTestimonial && (
                <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/20 p-5 space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                    <h4 className="text-xs font-bold text-slate-900">
                      {editingTestimonial.id ? "Edit Testimonial" : t("Tambah Testimonial Baru", "Add New Testimonial")}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setIsTestimonialFormOpen(false);
                        setEditingTestimonial(null);
                        setTestimonialDraftQueue([]);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveTestimonial} className="space-y-4">
                    <ImageUploader
                      value={editingTestimonial.avatarUrl || ""}
                      onChange={(url: string) => setEditingTestimonial({ ...editingTestimonial, avatarUrl: url })}
                      label={t("Unggah Foto Profil Dokter / Avatar Mitra", "Upload Doctor Profile Photo / Partner Avatar")}
                      hint={t("Seret foto dokter (rasio 1:1) atau pilih beberapa foto sekaligus", "Drag a doctor photo (1:1 ratio) or select several photos at once")}
                      aspectRatio="square"
                      allowMultiple={true}
                      allowFolder={true}
                      onMultiUpload={handleTestimonialMultiUpload}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Nama Lengkap Dokter *", "Doctor's Full Name *")}</label>
                        <input
                          type="text"
                          required
                          value={editingTestimonial.name || ""}
                          onChange={(e) => setEditingTestimonial({ ...editingTestimonial, name: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Instansi / Rumah Sakit *", "Institution / Hospital *")}</label>
                        <input
                          type="text"
                          required
                          value={editingTestimonial.institution || ""}
                          onChange={(e) =>
                            setEditingTestimonial({ ...editingTestimonial, institution: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Jabatan (ID)", "Position (ID)")}</label>
                        <input
                          type="text"
                          value={editingTestimonial.roleId || ""}
                          onChange={(e) => setEditingTestimonial({ ...editingTestimonial, roleId: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Jabatan (EN)", "Position (EN)")}</label>
                        <input
                          type="text"
                          value={editingTestimonial.roleEn || ""}
                          onChange={(e) => setEditingTestimonial({ ...editingTestimonial, roleEn: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Kutipan Testimoni (ID) *", "Testimonial Quote (ID) *")}</label>
                      <textarea
                        rows={2}
                        required
                        value={editingTestimonial.quoteId || ""}
                        onChange={(e) => setEditingTestimonial({ ...editingTestimonial, quoteId: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Kutipan Testimoni (EN)", "Testimonial Quote (EN)")}</label>
                      <textarea
                        rows={2}
                        value={editingTestimonial.quoteEn || ""}
                        onChange={(e) => setEditingTestimonial({ ...editingTestimonial, quoteEn: e.target.value })}
                        placeholder={t("Kosong = tampilan bahasa Inggris memakai kutipan ID", "Empty = the English view uses the ID quote")}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-800"
                      />
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-200/80 pt-3">
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={editingTestimonial.isActive ?? true}
                            onChange={(e) =>
                              setEditingTestimonial({ ...editingTestimonial, isActive: e.target.checked })
                            }
                            className="rounded text-blue-600"
                          />
                          <span>{t("Aktif", "Active")}</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsTestimonialFormOpen(false);
                            setEditingTestimonial(null);
                          }}
                          className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
                        >
                          {t("Batal", "Cancel")}
                        </button>
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>{t("Simpan Testimonial", "Save Testimonial")}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cmsData?.homepage?.testimonials?.items?.map((item: any) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between hover:border-blue-300 hover:shadow-xs transition-all"
                  >
                    <div>
                      <div className="flex items-center gap-3 mb-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.avatarUrl || "/images/testimonial-silhouette-female.jpg"}
                          alt={item.name}
                          className="h-11 w-11 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">{item.name}</h4>
                          <p className="text-[11px] text-slate-500">
                            {editorLang === "ID" ? item.roleId : item.roleEn} • {item.institution}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 italic line-clamp-3 mb-3 bg-slate-50/60 p-2.5 rounded-xl border border-slate-100">
                        &ldquo;{editorLang === "ID" ? item.quoteId : item.quoteEn}&rdquo;
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-[11px] font-semibold text-amber-500">
                        {"★".repeat(item.rating || 5)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTestimonial(item);
                            setIsTestimonialFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-blue-600"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTestimonial(item.id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HOMEPAGE SECTION CONTENT: CTA */}
          {homepageTab === "cta" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t("Banner Pendaftaran Demo (CTA)", "Demo Sign-up Banner (CTA)")}</h3>
                  <p className="text-xs text-slate-500">{t("Headline ajakan, subjudul, teks tombol, dan gambar mockup platform.", "Call-to-action headline, subtitle, button text, and platform mockup image.")}</p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => saveCurrentSection("cta")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#087BEE] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{t("Simpan Banner CTA", "Save CTA Banner")}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5">
                  <ImageUploader
                    value={sectionForms["cta"]?.extraContent?.imageUrl || ""}
                    onChange={(url: string) => handleExtraContentChange("cta", "imageUrl", url)}
                    label={t("Unggah Mockup Gambar Banner CTA", "Upload CTA Banner Mockup Image")}
                    hint="Default: /images/CTA-image.webp"
                    aspectRatio="video"
                  />
                </div>
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Headline ({editorLang})</label>
                    <input
                      type="text"
                      value={
                        editorLang === "ID"
                          ? sectionForms["cta"]?.titleId || ""
                          : sectionForms["cta"]?.titleEn || ""
                      }
                      onChange={(e) =>
                        handleSectionFieldChange("cta", editorLang === "ID" ? "titleId" : "titleEn", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Sub-Headline ({editorLang})</label>
                    <textarea
                      rows={3}
                      value={
                        editorLang === "ID"
                          ? sectionForms["cta"]?.subtitleId || ""
                          : sectionForms["cta"]?.subtitleEn || ""
                      }
                      onChange={(e) =>
                        handleSectionFieldChange("cta", editorLang === "ID" ? "subtitleId" : "subtitleEn", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-white text-slate-800"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{t("Teks Tombol", "Button Text")} ({editorLang})</label>
                      <input
                        type="text"
                        value={
                          editorLang === "ID"
                            ? sectionForms["cta"]?.extraContent?.buttonTextId || "Minta Demo"
                            : sectionForms["cta"]?.extraContent?.buttonTextEn || "Request Demo"
                        }
                        onChange={(e) =>
                          handleExtraContentChange("cta", editorLang === "ID" ? "buttonTextId" : "buttonTextEn", e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-white text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{t("URL Tombol", "Button URL")}</label>
                      <input
                        type="text"
                        value={sectionForms["cta"]?.extraContent?.buttonUrl || "/request-demo"}
                        onChange={(e) => handleExtraContentChange("cta", "buttonUrl", e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-white text-slate-800"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}

