"use client";

import React, { useState, useRef, useEffect, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Mail,
  Phone,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Check,
  Activity,
  Layers,
  Sparkles,
  Lock,
  Building2,
  Users,
  User,
  Briefcase,
  PencilLine,
} from "lucide-react";
import { demoRequestSchema, DemoRequestSchemaType } from "@/lib/validations";
import { checkPhone, PHONE_DUPLICATE_EN, PHONE_DUPLICATE_ID, PHONE_ERROR_EN } from "@/lib/phone";
import { InstitutionType } from "@/types";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";
import { useLinkVisible } from "@/components/providers/HiddenPathsProvider";

/** Waktu lokal sekarang dalam format input datetime-local ("YYYY-MM-DDTHH:mm"). */
function nowForDateTimeInput(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

// ─── Trust Marquee using Exact Home Page Logos & Slow-Down Hover Animation ───
function TrustMarquee({ language }: { language: "ID" | "EN" }) {
  const marqueeRef = useRef<HTMLDivElement>(null);
  const logos = Array.from({ length: 8 });

  const handleMouseEnter = () => {
    if (marqueeRef.current && typeof marqueeRef.current.getAnimations === "function") {
      const anims = marqueeRef.current.getAnimations();
      anims.forEach((anim) => {
        anim.playbackRate = 0.25; // Bergerak pelan (25% kecepatan) saat kena kursor persis seperti di home
      });
    }
  };

  const handleMouseLeave = () => {
    if (marqueeRef.current && typeof marqueeRef.current.getAnimations === "function") {
      const anims = marqueeRef.current.getAnimations();
      anims.forEach((anim) => {
        anim.playbackRate = 1; // Kembali ke kecepatan normal saat kursor keluar
      });
    }
  };

  return (
    <div className="relative z-10 pt-4 mt-auto border-t border-blue-200/70 overflow-hidden">
      <style>{`
        @keyframes marqueeTrustPanel {
          0% {
            transform: translate3d(0%, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
        .animate-marquee-trust-panel {
          display: flex;
          width: max-content;
          animation: marqueeTrustPanel 28s linear infinite;
          will-change: transform;
        }
      `}</style>

      <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold mb-2.5">
        {language === "ID" ? "Dipercaya oleh Mitra & Jaringan Faskes" : "Trusted by Healthcare Partners"}
      </p>

      {/* Marquee Track with Left & Right Soft Fade Masks and Hover Slow-Down */}
      <div
        className="relative w-full overflow-hidden"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          maskImage: "linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)",
        }}
      >
        <div
          ref={marqueeRef}
          className="animate-marquee-trust-panel flex items-center gap-10 sm:gap-12 py-1"
        >
          {[...logos, ...logos].map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-center shrink-0 opacity-60 hover:opacity-100 transition-all duration-300 select-none cursor-default"
            >
              <Image
                src="/images/trust-logo.svg"
                alt="Partner Trust Logo"
                width={140}
                height={40}
                loading="eager"
                className="h-6 sm:h-7 md:h-8 w-auto object-contain brightness-0"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RequestDemoForm() {
  const linkVisible = useLinkVisible();
  const { language } = useLanguage();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";

  const [formData, setFormData] = useState({
    name: "",
    institution: "",
    jobTitle: "",
    email: initialEmail,
    phone: "",
    institutionType: "hospital" as InstitutionType,
    demoDate: "",
    notes: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  // Batas bawah kalender = waktu sekarang di perangkat pemohon. Diisi setelah mount
  // (bukan saat render server) agar tidak terjadi hydration mismatch.
  const [minDemoDate, setMinDemoDate] = useState("");
  useEffect(() => setMinDemoDate(nowForDateTimeInput()), []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  // Revisi klien: sebelum dikirim, pemohon diminta mengecek ulang nomor HP (dan email).
  const [pendingData, setPendingData] = useState<DemoRequestSchemaType | null>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pendingData) return;
    confirmButtonRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) setPendingData(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingData, isSubmitting]);

  const editPhone = () => {
    setPendingData(null);
    setTimeout(() => {
      phoneInputRef.current?.focus();
      phoneInputRef.current?.select();
    }, 0);
  };

  const phoneError = (() => {
    if (!errors.phone) return "";
    if (language === "ID") return errors.phone;
    if (errors.phone === PHONE_DUPLICATE_ID) return PHONE_DUPLICATE_EN;
    const res = checkPhone(formData.phone);
    return res.ok ? errors.phone : PHONE_ERROR_EN[res.reason];
  })();

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSubmitMessage("");

    const result = demoRequestSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        if (issue.path[0]) {
          fieldErrors[issue.path[0].toString()] = issue.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    // Tampilkan popup konfirmasi nomor; pengiriman terjadi setelah pemohon menekan "Ya, kirim".
    setPendingData(result.data);
  };

  const sendRequest = async () => {
    if (!pendingData) return;
    const data0 = pendingData;
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/request-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Input datetime-local tidak membawa zona waktu ("2026-12-17T08:43"). Server Vercel
        // berjalan di UTC sehingga akan membacanya 7 jam lebih lambat dari WIB. Kirim sebagai
        // ISO lengkap berdasarkan zona waktu perangkat pemohon.
        body: JSON.stringify({
          ...data0,
          demoDate: data0.demoDate ? new Date(data0.demoDate).toISOString() : "",
        }),
      });

      const data = await response.json();

      setPendingData(null);
      if (response.ok && data.success) {
        setSubmitSuccess(true);
        setSubmitMessage(data.message);
      } else {
        setSubmitMessage(
          data.message ||
            (language === "ID"
              ? "Gagal mengirim formulir. Silakan coba kembali."
              : "Failed to submit form. Please try again.")
        );
        if (data.errors) {
          const apiErrors: Record<string, string> = {};
          Object.keys(data.errors).forEach((key) => {
            apiErrors[key] = data.errors[key][0];
          });
          setErrors(apiErrors);
        }
      }
    } catch {
      setPendingData(null);
      setSubmitMessage(
        language === "ID"
          ? "Terjadi kendala jaringan. Mohon periksa koneksi internet Anda."
          : "Network error occurred. Please check your internet connection."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitSuccess) {
    return (
      <div className="py-6 sm:py-10 max-w-lg mx-auto text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {language === "ID" ? "Permohonan Demo Terkirim!" : "Demo Request Submitted!"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
            {submitMessage}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-left space-y-2">
          <p className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            {language === "ID" ? "Tahap Berikutnya" : "Next Steps"}
          </p>
          <ul className="text-xs text-slate-600 space-y-1.5 font-normal">
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#2568BA] shrink-0 mt-0.5" />
              <span>
                {language === "ID"
                  ? "Spesialis aplikasi klinis kami akan menghubungi via WhatsApp/Email dalam 1 hari kerja."
                  : "Our clinical specialist will reach out via WhatsApp/Email within 1 business day."}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#2568BA] shrink-0 mt-0.5" />
              <span>
                {language === "ID"
                  ? "Sesi demo privat disesuaikan dengan analyzer dan alur SIMRS laboratorium Anda."
                  : "Private demo walkthrough tailored to your analyzers and HIS workflow."}
              </span>
            </li>
          </ul>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => {
              setSubmitSuccess(false);
              setFormData({
                name: "",
                institution: "",
                jobTitle: "",
                email: "",
                phone: "",
                institutionType: "hospital",
                demoDate: "",
                notes: "",
              });
            }}
            className="rounded-full bg-white border border-slate-300 px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {language === "ID" ? "Kirim Formulir Lain" : "Submit Another Request"}
          </button>
          {linkVisible("/platform") && (
          <Link
            href="/platform"
            className="rounded-full bg-[#2568BA] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D5496] transition-colors"
          >
            {language === "ID" ? "Jelajahi Platform" : "Explore Platform"}
          </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-3.5">
      {/* Header Form */}
      <div>
        <h1 className="font-display text-2xl lg:text-[28px] xl:text-3xl font-bold text-slate-900 tracking-tight">
          {language === "ID" ? "Jadwalkan Demo Langsung" : "Get Started Now"}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 font-normal mt-0.5">
          {language === "ID"
            ? "Lengkapi formulir di bawah untuk memulai sesi demonstrasi privat & konsultasi alur lab Anda."
            : "Please fill in your details to schedule a tailored walkthrough for your facility."}
        </p>
      </div>

      {submitMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{submitMessage}</span>
        </div>
      )}

      {/* Inputs Grid: 2 Columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 xl:gap-4 pt-0.5">
        {/* Name */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "Nama Lengkap *" : "Full Name *"}</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <User className="h-4 w-4" />
            </div>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder={language === "ID" ? "dr. Ahmad Fauzi, Sp.PK" : "Dr. John Doe, Pathologist"}
              className={cn(
                "w-full h-10 rounded-xl border bg-white pl-9 pr-8 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 transition-all duration-150",
                errors.name
                  ? "border-rose-300 ring-4 ring-rose-100/60 bg-rose-50/20"
                  : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              )}
            />
            {formData.name.trim().length >= 3 && !errors.name && (
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-emerald-500 transition-opacity">
                <Check className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
          {errors.name && <p className="text-[11px] text-rose-600">{errors.name}</p>}
        </div>

        {/* Job Title */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "Jabatan / Peran *" : "Role / Title *"}</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <Briefcase className="h-4 w-4" />
            </div>
            <input
              type="text"
              name="jobTitle"
              value={formData.jobTitle}
              onChange={handleChange}
              placeholder={language === "ID" ? "Kepala Lab / Ka. IT / Direktur" : "Lab Director / CIO / Chief Doctor"}
              className={cn(
                "w-full h-10 rounded-xl border bg-white pl-9 pr-8 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 transition-all duration-150",
                errors.jobTitle
                  ? "border-rose-300 ring-rose-100 bg-rose-50/20"
                  : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              )}
            />
            {formData.jobTitle.trim().length >= 2 && !errors.jobTitle && (
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-emerald-500 transition-opacity">
                <Check className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
          {errors.jobTitle && <p className="text-[11px] text-rose-600">{errors.jobTitle}</p>}
        </div>

        {/* Email */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "Email Resmi Instansi *" : "Official Work Email *"}</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <Mail className="h-4 w-4" />
            </div>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="nama@rumahsakit.id"
              className={cn(
                "w-full h-10 rounded-xl border bg-white pl-9 pr-8 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 transition-all duration-150",
                errors.email
                  ? "border-rose-300 ring-4 ring-rose-100/60 bg-rose-50/20"
                  : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              )}
            />
            {formData.email.includes("@") && formData.email.includes(".") && !errors.email && (
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-emerald-500 transition-opacity">
                <Check className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
          {errors.email && <p className="text-[11px] text-rose-600">{errors.email}</p>}
        </div>

        {/* Phone */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "No. WhatsApp / Telepon *" : "WhatsApp / Phone *"}</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <Phone className="h-4 w-4" />
            </div>
            <input
              ref={phoneInputRef}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="0812 3456 7890"
              className={cn(
                "w-full h-10 rounded-xl border bg-white pl-9 pr-8 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 transition-all duration-150",
                errors.phone
                  ? "border-rose-300 ring-4 ring-rose-100/60 bg-rose-50/20"
                  : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              )}
            />
            {formData.phone.trim().length >= 9 && !errors.phone && (
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-emerald-500 transition-opacity">
                <Check className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
          {phoneError && <p className="text-[11px] text-rose-600">{phoneError}</p>}
        </div>

        {/* Institution Name */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "Nama Rumah Sakit / Faskes *" : "Facility / Hospital Name *"}</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <Building2 className="h-4 w-4" />
            </div>
            <input
              type="text"
              name="institution"
              value={formData.institution}
              onChange={handleChange}
              placeholder={language === "ID" ? "RSUP / RSUD / Lab Utama" : "Memorial Hospital / City Lab"}
              className={cn(
                "w-full h-10 rounded-xl border bg-white pl-9 pr-8 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 transition-all duration-150",
                errors.institution
                  ? "border-rose-300 ring-4 ring-rose-100/60 bg-rose-50/20"
                  : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              )}
            />
            {formData.institution.trim().length >= 3 && !errors.institution && (
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-emerald-500 transition-opacity">
                <Check className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
          {errors.institution && <p className="text-[11px] text-rose-600">{errors.institution}</p>}
        </div>

        {/* Facility Type */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "Jenis Fasilitas *" : "Facility Type *"}</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <Layers className="h-4 w-4" />
            </div>
            <select
              name="institutionType"
              value={formData.institutionType}
              onChange={handleChange}
              className="w-full h-10 rounded-xl border border-slate-200/90 bg-white pl-9 pr-8 text-xs sm:text-sm text-slate-800 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 cursor-pointer"
            >
              <option value="hospital">{language === "ID" ? "Rumah Sakit (Tipe A / B / C / D)" : "Hospital (General / Specialized)"}</option>
              <option value="clinical-lab">{language === "ID" ? "Laboratorium Klinik Mandiri" : "Independent Clinical Laboratory"}</option>
              <option value="pathology-center">{language === "ID" ? "Pusat Patologi Anatomi" : "Anatomical Pathology Center"}</option>
              <option value="microbiology-center">{language === "ID" ? "Laboratorium Mikrobiologi" : "Microbiology Center"}</option>
              <option value="blood-bank">{language === "ID" ? "Bank Darah / UTD PMI" : "Blood Bank / Transfusion Center"}</option>
              <option value="other">{language === "ID" ? "Fasilitas Lainnya" : "Other Healthcare Facility"}</option>
            </select>
          </div>
        </div>

        {/* Preferred Date */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "Pilihan Tanggal Demo" : "Preferred Demo Date"}</span>
            <span className="text-[10px] text-slate-400 font-normal">({language === "ID" ? "Opsional" : "Optional"})</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <Calendar className="h-4 w-4" />
            </div>
            <input
              type="datetime-local"
              name="demoDate"
              value={formData.demoDate}
              onChange={handleChange}
              min={minDemoDate || undefined}
              onFocus={() => setMinDemoDate(nowForDateTimeInput())}
              className={cn(
                "w-full h-10 rounded-xl border bg-white pl-9 pr-3 text-xs sm:text-sm text-slate-800 transition-all duration-150",
                errors.demoDate
                  ? "border-rose-300 ring-4 ring-rose-100/60 bg-rose-50/20"
                  : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              )}
            />
          </div>
          {errors.demoDate && (
            <p className="text-[11px] text-rose-600">
              {language === "ID"
                ? errors.demoDate
                : "The demo date cannot be in the past. Choose today or a later date."}
            </p>
          )}
        </div>

        {/* Analyzer / Notes */}
        <div className="space-y-1 group/field">
          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors duration-150 group-focus-within/field:text-[#2568BA]">
            <span>{language === "ID" ? "Model Mesin / Kebutuhan" : "Active Analyzers / Notes"}</span>
            <span className="text-[10px] text-slate-400 font-normal">({language === "ID" ? "Opsional" : "Optional"})</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within/field:text-[#2568BA] transition-colors duration-150">
              <Activity className="h-4 w-4" />
            </div>
            <input
              type="text"
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder={
                language === "ID"
                  ? "Sysmex XN-1000, Cobas c501..."
                  : "Sysmex XN-1000, Cobas c501..."
              }
              className="w-full h-10 rounded-xl border border-slate-200/90 bg-white pl-9 pr-3 text-xs sm:text-sm text-slate-800 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50/30 focus:border-[#2568BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
            />
          </div>
          {errors.notes && <p className="text-[11px] text-rose-600">{errors.notes}</p>}
        </div>
      </div>

      {/* Submit Button & Security Note */}
      <div className="pt-1.5 space-y-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="group/btn relative w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2568BA] hover:bg-[#1D5496] px-6 text-sm font-semibold text-white shadow-sm hover:shadow-md hover:shadow-blue-500/20 transition-all duration-200 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>{language === "ID" ? "Memproses Permohonan..." : "Processing Request..."}</span>
            </>
          ) : (
            <>
              <span>{language === "ID" ? "Kirim Permohonan Live Demo" : "Request Live Demo"}</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-1" />
            </>
          )}
        </button>

        <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5 text-center font-normal">
          <Lock className="h-3 w-3 text-slate-400 shrink-0" />
          <span>
            {language === "ID"
              ? "Kerahasiaan data instrumen dan faskes Anda dijamin sesuai standar privasi medis."
              : "Your facility and analyzer information is strictly protected under healthcare privacy standards."}
          </span>
        </p>
      </div>

      {/* Direct Contact Links */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-normal text-[11px]">
          {language === "ID" ? "Pertanyaan langsung? Hubungi kami:" : "Questions? Contact us directly:"}
        </span>
        <div className="flex items-center gap-4 font-medium text-[#2568BA] text-xs">
          <a href="mailto:hello@diagnova.id" className="flex items-center gap-1 hover:underline">
            <Mail className="h-3 w-3" />
            <span>hello@diagnova.id</span>
          </a>
          <a
            href="https://wa.me/6281991070928"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:underline"
          >
            <Phone className="h-3 w-3" />
            <span>+62 812-3456-7890</span>
          </a>
        </div>
      </div>

      {pendingData && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) setPendingData(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-phone-title"
            className="w-full max-w-sm max-h-[90vh] overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2568BA] border border-blue-100">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <h2 id="confirm-phone-title" className="font-display text-base font-bold text-slate-900">
                  {language === "ID" ? "Nomor WhatsApp sudah benar?" : "Is your WhatsApp number correct?"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {language === "ID"
                    ? "Tim kami akan menghubungi Anda melalui nomor dan email ini untuk menjadwalkan demo."
                    : "Our team will use this number and email to schedule your demo."}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {language === "ID" ? "No. WhatsApp / Telepon" : "WhatsApp / Phone"}
                </p>
                <p className="text-lg font-bold tracking-wide text-slate-900 font-mono">{pendingData.phone}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Email</p>
                <p className="text-sm font-semibold text-slate-800 break-all">{pendingData.email}</p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                onClick={editPhone}
                disabled={isSubmitting}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <PencilLine className="h-3.5 w-3.5" />
                {language === "ID" ? "Ubah Nomor" : "Edit Number"}
              </button>
              <button
                ref={confirmButtonRef}
                type="button"
                onClick={sendRequest}
                disabled={isSubmitting}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2568BA] hover:bg-[#1D5496] text-xs font-semibold text-white disabled:opacity-60"
              >
                {isSubmitting ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                {isSubmitting
                  ? language === "ID" ? "Mengirim..." : "Sending..."
                  : language === "ID" ? "Benar, Kirim" : "Correct, Send"}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

export default function RequestDemoPage() {
  const { language } = useLanguage();

  return (
    <main
      className="relative w-full lg:min-h-[100dvh] min-h-[660px] bg-[#F4F6F9] flex flex-col justify-center pt-[calc(76px+var(--announcement-bar-height,0px))] lg:pt-[calc(96px+var(--announcement-bar-height,0px))] pb-4 lg:pb-5 transition-[padding-top] duration-300 ease-in-out"
    >
      {/* Outer Card with Exact Standard Width max-w-[1560px] px-5 sm:px-6 lg:px-10 Matching Navbar & Site Content */}
      <div className="mx-auto w-full max-w-[1560px] px-5 sm:px-6 lg:px-10 h-full flex flex-col justify-center">
        <div className="w-full h-full bg-white rounded-[24px] sm:rounded-[32px] p-3 sm:p-4 lg:p-5 xl:p-6 shadow-[0_12px_40px_-15px_rgba(15,23,42,0.07)] border border-slate-200/80 flex flex-col justify-center overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 xl:gap-8 h-full items-stretch">

            {/* LEFT: Luminous Diagnova Blue Gradient Feature Banner (Matching PageHero) */}
            <div className="lg:col-span-5 relative rounded-[20px] sm:rounded-[24px] overflow-hidden bg-gradient-to-br from-[#DCEBFA] via-[#ECF4FD] to-[#F8FBFF] border border-blue-200/70 shadow-[0_14px_40px_-14px_rgba(37,104,186,0.10)] text-slate-900 p-6 sm:p-8 lg:p-9 xl:p-10 flex flex-col justify-between h-full">
              {/* Multi-layer Ambient Blue Gradient Glows */}
              <div className="absolute -top-24 -right-16 w-80 h-80 rounded-full bg-[#56ADE2]/25 blur-[95px] pointer-events-none z-0" />
              <div className="absolute -top-16 -left-16 w-72 h-72 rounded-full bg-[#2764B8]/12 blur-[95px] pointer-events-none z-0" />
              <div className="absolute -bottom-24 left-1/4 w-72 h-72 rounded-full bg-[#93C5FD]/25 blur-[90px] pointer-events-none z-0" />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white/70 via-white/20 to-transparent pointer-events-none z-0" />

              {/* Top Content */}
              <div className="relative z-10 space-y-3.5">
                <div>
                  <span className="inline-flex items-center rounded-full bg-white/80 border border-blue-200/80 backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-[#1E5299] shadow-xs">
                    {language === "ID" ? "Platform Diagnostik Modern" : "Modern Diagnostic Platform"}
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-[32px] xl:text-[36px] font-bold leading-tight text-slate-900 tracking-tight">
                  {language === "ID"
                    ? "Percepat & Otomasi Alur Kerja Laboratorium Anda"
                    : "Speed up your lab workflow with Diagnova LIS"}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 font-normal leading-relaxed pt-0.5">
                  {language === "ID"
                    ? "Satu platform terintegrasi untuk interfacing analyzer instan, verifikasi hasil berbasis AI, dan pelaporan nasional."
                    : "An all-in-one platform for analyzer interfacing, AI auto-verification, and seamless healthcare integration."}
                </p>
              </div>

              {/* Bottom Content: Infinite Trust Marquee with Logoipsum Logos */}
              <TrustMarquee language={language} />
            </div>

            {/* RIGHT: Clean Form Area (Matching Screenshot) */}
            <div className="lg:col-span-7 flex flex-col justify-center p-2 sm:p-4 lg:p-6 xl:p-8 h-full">
              <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
                <RequestDemoForm />
              </Suspense>
            </div>

          </div>
        </div>
      </div>
    </main>
  );
}
