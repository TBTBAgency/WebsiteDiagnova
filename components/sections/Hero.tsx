"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { isHiddenHref } from "@/lib/cms-layout";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ArrowRight } from "lucide-react";

interface SlideData {
  id: number;
  image: string;
  alt: string;
  title: React.ReactNode;
  objectPosition?: string;
}

const slidesID: SlideData[] = [
  {
    id: 1,
    image: "/images/hero-bg-1.webp",
    alt: "Diagnova Laboratory Intelligence Specialist",
    title: (
      <>
        Dari Hasil Uji Mentah Menjadi <br className="hidden sm:inline" />
        Keputusan Klinis
      </>
    ),
    objectPosition: "object-bottom",
  },
  {
    id: 2,
    image: "/images/hero-bg-2.webp",
    alt: "Diagnova Seamless Interoperability & Automation",
    title: (
      <>
        Laboratorium Terkoneksi, <br className="hidden sm:inline" />
        Tanpa Hambatan Data
      </>
    ),
    objectPosition: "object-center",
  },
  {
    id: 3,
    image: "/images/hero-bg-3.webp",
    alt: "Nova AI Clinical Decision Support",
    title: (
      <>
        Diagnostik AI Presisi, <br className="hidden sm:inline" />
        Memperkuat Tenaga Medis
      </>
    ),
    objectPosition: "object-center",
  },
];

const slidesEN: SlideData[] = [
  {
    id: 1,
    image: "/images/hero-bg-1.webp",
    alt: "Diagnova Laboratory Intelligence Specialist",
    title: (
      <>
        From Raw Lab Results To <br className="hidden sm:inline" />
        Clinical Intelligence
      </>
    ),
    objectPosition: "object-bottom",
  },
  {
    id: 2,
    image: "/images/hero-bg-2.webp",
    alt: "Diagnova Seamless Interoperability & Automation",
    title: (
      <>
        Connected Laboratory, <br className="hidden sm:inline" />
        Zero Data Silos
      </>
    ),
    objectPosition: "object-center",
  },
  {
    id: 3,
    image: "/images/hero-bg-3.webp",
    alt: "Nova AI Clinical Decision Support",
    title: (
      <>
        Precision AI Diagnostics, <br className="hidden sm:inline" />
        Empowered Clinicians
      </>
    ),
    objectPosition: "object-center",
  },
];

const AUTOPLAY_INTERVAL = 5000; // 5 seconds per slide

export interface HeroProps {
  initialData?: {
    section?: any;
    slides?: any[];
  } | null;
  /** Path halaman yang dinonaktifkan admin: tombol slide yang menuju ke sana disembunyikan. */
  hiddenPaths?: string[];
}

export function Hero({ initialData, hiddenPaths = [] }: HeroProps = {}) {
  const { language } = useLanguage();

  const dynamicSlides =
    initialData?.slides && initialData.slides.length > 0
      ? initialData.slides
          .filter((s: any) => s.isActive !== false)
          .map((s: any, idx: number) => ({
            id: s.id || idx + 1,
            image: s.imageUrl || "/images/hero-bg-1.webp",
            alt: s.imageAlt || "Diagnova Laboratory Intelligence Specialist",
            title: language === "ID" ? s.titleId : s.titleEn,
            objectPosition: idx === 0 ? "object-bottom" : "object-center",
            badge: language === "ID" ? s.badgeId : s.badgeEn,
            subtitle: language === "ID" ? s.subtitleId : s.subtitleEn,
            ctaPrimaryText: language === "ID" ? s.ctaPrimaryTextId : s.ctaPrimaryTextEn,
            ctaPrimaryUrl: s.ctaPrimaryUrl || "/request-demo",
            ctaSecondaryText: language === "ID" ? s.ctaSecondaryTextId : s.ctaSecondaryTextEn,
            ctaSecondaryUrl: s.ctaSecondaryUrl || "/modules",
          }))
      : null;

  const slides = dynamicSlides && dynamicSlides.length > 0 ? dynamicSlides : (language === "ID" ? slidesID : slidesEN);

  const sectionBadge =
    (language === "ID" ? initialData?.section?.badgeId : initialData?.section?.badgeEn) ||
    (language === "ID"
      ? "Platform Intelijen Laboratorium Berbasis AI"
      : "AI-Powered Laboratory Intelligence Platform");

  const sectionSubtitle =
    (language === "ID" ? initialData?.section?.subtitleId : initialData?.section?.subtitleEn) ||
    (language === "ID"
      ? "Sistem Informasi Laboratorium generasi baru yang menghubungkan instrumen medis secara otomatis dengan para klinisi. Mengubah data diagnostik kompleks menjadi keputusan medis yang cepat, akurat, dan transparan."
      : "A next-generation Laboratory Information System autonomously connecting medical instruments with clinicians. Transforming complex diagnostic data into fast, accurate, and actionable medical decisions.");
  const [currentSlide, setCurrentSlide] = useState(0);
  const [prevSlide, setPrevSlide] = useState<number | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const nextSlide = useCallback(() => {
    setPrevSlide(currentSlide);
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  }, [currentSlide, slides.length]);

  const goToSlide = (index: number) => {
    if (index === currentSlide) return;
    setPrevSlide(currentSlide);
    setCurrentSlide(index);
  };

  useEffect(() => {
    timerRef.current = setInterval(() => {
      nextSlide();
    }, AUTOPLAY_INTERVAL);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [nextSlide, currentSlide]);

  return (
    <section
      className="relative w-full min-h-[600px] sm:h-[100dvh] sm:min-h-[680px] lg:min-h-[740px] pt-[calc(76px+var(--announcement-bar-height,0px))] lg:pt-[calc(96px+var(--announcement-bar-height,0px))] pb-3 sm:pb-4 px-3 sm:px-5 lg:px-6 bg-white flex flex-col transition-[padding-top] duration-300 ease-in-out"
      aria-label="Diagnova Hero Highlights"
    >
      <style>{`
        @keyframes heroBarProgress {
          from {
            width: 0%;
          }
          to {
            width: 100%;
          }
        }
      `}</style>

      {/* Hero Card Container with Rounded Corners */}
      <div className="relative w-full flex-1 rounded-[24px] sm:rounded-[32px] lg:rounded-[36px] overflow-hidden flex items-center bg-[#1A4B8C] gpu-layer">
        {/* Background Images with Option 2: Horizontal Parallax Push & Soft Dissolve */}
        {slides.map((slide, index) => {
          const isActive = index === currentSlide;
          const isPrevious = index === prevSlide;

          return (
            <div
              key={slide.id}
              className={cn(
                "absolute inset-0 pointer-events-none transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                isActive
                  ? "opacity-100 translate-x-0 z-[2]"
                  : isPrevious
                  ? "opacity-0 -translate-x-8 z-[1]"
                  : "opacity-0 translate-x-8 z-0 duration-0"
              )}
            >
              <Image
                src={slide.image}
                alt={slide.alt}
                fill
                priority
                loading="eager"
                className={cn(
                  "object-cover",
                  slide.objectPosition || "object-center"
                )}
                sizes="100vw"
              />
            </div>
          );
        })}

        {/* Ambient Subtle Soft Glow (Statis, Tidak Berdenyut) */}
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-nova-blue/20 blur-[100px] pointer-events-none z-[3]" />

        {/* Static Full-Cover Thin White Fade Overlay */}
        <div className="absolute inset-0 bg-white/15 pointer-events-none z-[3]" />

        {/* Soft Contrast Gradient Overlay (Full coverage on mobile for readability, left-focused on sm+) */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#133A70]/85 via-[#1A4B8C]/78 to-[#133A70]/90 sm:bg-gradient-to-r sm:from-[#1A4B8C]/95 sm:via-[#225FA8]/75 sm:to-transparent sm:w-4/5 lg:w-3/4 pointer-events-none z-[4]" />

        {/* Left Hero Content: Centered 2XL Grid Wrapper aligned with Navbar & Sections */}
        <div className="relative z-10 w-full max-w-[1560px] mx-auto px-5 py-9 sm:py-0 sm:px-8 lg:px-10 my-auto flex items-center">
          <div className="w-full max-w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl text-white flex flex-col justify-center">
          {/* Static Badge */}
          <div>
            <div className="inline-flex items-center rounded-full bg-white/20 backdrop-blur-md px-3.5 py-1.5 text-[11.5px] sm:text-sm font-medium text-white border border-white/30 shadow-sm mb-4 sm:mb-6 hover:bg-white/25 transition-colors">
              {(slides[currentSlide] as any)?.badge || sectionBadge}
            </div>
          </div>

          {/* Option 2: Horizontal Carousel Push Slide for Headline */}
          <div className="grid grid-cols-1 grid-rows-1 mb-3.5 sm:mb-5 min-h-[84px] sm:min-h-[120px] lg:min-h-[145px] xl:min-h-[165px] items-center overflow-hidden py-1">
            {slides.map((slide, index) => {
              const isActive = index === currentSlide;
              const isPrevious = index === prevSlide;

              return (
                <div
                  key={slide.id}
                  className={cn(
                    "col-start-1 row-start-1 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                    isActive
                      ? "opacity-100 translate-x-0 pointer-events-auto"
                      : isPrevious
                      ? "opacity-0 -translate-x-12 pointer-events-none"
                      : "opacity-0 translate-x-12 pointer-events-none duration-0"
                  )}
                >
                  <h1 className="text-[28px] sm:text-5xl lg:text-[52px] xl:text-[62px] font-bold text-white tracking-tight leading-[1.15] sm:leading-[1.1] font-display">
                    {slide.title}
                  </h1>
                </div>
              );
            })}
          </div>

          {/* Subtitle */}
          <p className="text-[13.5px] sm:text-base lg:text-lg text-white/90 font-light leading-relaxed max-w-full sm:max-w-xl mb-6 sm:mb-8 text-left">
            {(slides[currentSlide] as any)?.subtitle || sectionSubtitle}
          </p>

          {/* CTA Buttons — Full-width stacked on mobile, inline on sm+ */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-5 w-full sm:w-auto">
            {!isHiddenHref((slides[currentSlide] as any)?.ctaPrimaryUrl || "/request-demo", hiddenPaths) && (
            <Link
              href={(slides[currentSlide] as any)?.ctaPrimaryUrl || "/request-demo"}
              prefetch={true}
              className="group relative inline-flex items-center justify-center gap-2 rounded-full bg-white text-slate-900 font-semibold px-7 py-3.5 text-sm sm:text-base hover:bg-slate-50 hover:shadow-2xl hover:shadow-white/20 hover:-translate-y-0.5 transition-all duration-200 shadow-xl active:scale-[0.98] overflow-hidden"
            >
              <span className="relative z-10">
                {(slides[currentSlide] as any)?.ctaPrimaryText || (language === "ID" ? "Jadwalkan Demo" : "Schedule Demo")}
              </span>
              <ArrowRight className="relative z-10 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              <span className="absolute inset-0 bg-gradient-to-r from-transparent via-blue-100/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out pointer-events-none" />
            </Link>
            )}

            {!isHiddenHref((slides[currentSlide] as any)?.ctaSecondaryUrl || "/modules", hiddenPaths) && (
            <Link
              href={(slides[currentSlide] as any)?.ctaSecondaryUrl || "/modules"}
              prefetch={true}
              className="inline-flex items-center justify-center rounded-full border border-white/70 bg-white/10 hover:bg-white/25 hover:border-white text-white font-semibold px-7 py-3.5 text-sm sm:text-base backdrop-blur-md hover:-translate-y-0.5 transition-all duration-200 active:scale-[0.98]"
            >
              {(slides[currentSlide] as any)?.ctaSecondaryText || (language === "ID" ? "Jelajahi Modul" : "Explore Modules")}
            </Link>
            )}
          </div>

          {/* Thin Sleek Progress Bars under Text */}
          <div className="flex items-center gap-2.5 pt-6 sm:pt-10 max-w-full sm:max-w-xs">
            {slides.map((_, index) => {
              const isActive = index === currentSlide;
              const isPassed = index < currentSlide;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => goToSlide(index)}
                  aria-label={`Pindah ke slide ${index + 1}`}
                  className="group relative flex-1 py-2 cursor-pointer focus:outline-none"
                >
                  <div className="h-[2px] w-full rounded-full bg-white/25 overflow-hidden transition-colors group-hover:bg-white/45">
                    <div
                      key={`progress-${currentSlide}-${index}`}
                      className="h-full bg-white rounded-full"
                      style={{
                        animation: isActive
                          ? `heroBarProgress ${AUTOPLAY_INTERVAL}ms linear forwards`
                          : "none",
                        width: isPassed ? "100%" : "0%",
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  </section>
);
}
