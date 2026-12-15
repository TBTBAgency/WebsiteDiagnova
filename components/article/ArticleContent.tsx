import React from "react";

/**
 * Merender isi artikel dari format teks sederhana (mirip Markdown) menjadi elemen React.
 * Tidak memakai HTML mentah / dangerouslySetInnerHTML: semua teks di-escape oleh React,
 * dan tautan / gambar hanya menerima URL http(s) atau path internal.
 *
 * Format yang didukung:
 *   ## Subjudul            ### Subjudul kecil
 *   - butir list           1. list bernomor
 *   > kutipan
 *   **tebal**  *miring*  [teks tautan](https://...)
 *   ![keterangan gambar](https://... atau /uploads/...)   (di baris sendiri)
 * Paragraf dipisahkan baris kosong; satu baris baru di dalam paragraf menjadi jeda baris.
 */

function safeUrl(url: string): string | null {
  const u = url.trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  return null;
}

/** Inline: **tebal**, *miring*, [teks](url). */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${i++}`;
    if (match[2] !== undefined) {
      nodes.push(<strong key={key} className="font-semibold text-slate-900">{match[2]}</strong>);
    } else if (match[3] !== undefined) {
      nodes.push(<em key={key}>{match[3]}</em>);
    } else {
      const href = safeUrl(match[5]);
      const external = href ? /^https?:\/\//i.test(href) : false;
      nodes.push(
        href ? (
          <a
            key={key}
            href={href}
            className="font-medium text-[#2568BA] underline underline-offset-2 hover:text-[#1D5496]"
            {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
          >
            {match[4]}
          </a>
        ) : (
          match[4]
        )
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** Teks multi-baris -> inline dengan <br/>. */
function renderLines(lines: string[], keyPrefix: string): React.ReactNode[] {
  return lines.flatMap((line, idx) => [
    ...(idx > 0 ? [<br key={`${keyPrefix}-br-${idx}`} />] : []),
    ...renderInline(line, `${keyPrefix}-${idx}`),
  ]);
}

export function ArticleContent({ content }: { content: string }) {
  const blocks = content.replace(/\r\n?/g, "\n").split(/\n\s*\n/);
  const out: React.ReactNode[] = [];

  blocks.forEach((rawBlock, b) => {
    const lines = rawBlock.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
    if (lines.length === 0) return;
    const key = `b${b}`;
    const first = lines[0].trim();

    // Gambar tunggal
    const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(first);
    if (lines.length === 1 && img) {
      const src = safeUrl(img[2]);
      if (src) {
        out.push(
          <figure key={key} className="my-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={img[1]} loading="lazy" className="w-full rounded-2xl border border-slate-200" />
            {img[1] && <figcaption className="mt-2 text-center text-xs text-slate-500">{img[1]}</figcaption>}
          </figure>
        );
      }
      return;
    }

    if (first.startsWith("### ")) {
      out.push(
        <h3 key={key} className="mt-7 mb-2 font-display text-lg font-bold text-slate-900">
          {renderInline(first.slice(4), key)}
        </h3>
      );
      if (lines.length > 1) out.push(<p key={`${key}-p`} className="my-4">{renderLines(lines.slice(1), `${key}-p`)}</p>);
      return;
    }
    if (first.startsWith("## ")) {
      out.push(
        <h2 key={key} className="mt-9 mb-3 font-display text-xl sm:text-2xl font-bold text-slate-900">
          {renderInline(first.slice(3), key)}
        </h2>
      );
      if (lines.length > 1) out.push(<p key={`${key}-p`} className="my-4">{renderLines(lines.slice(1), `${key}-p`)}</p>);
      return;
    }

    if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
      out.push(
        <ul key={key} className="my-4 list-disc space-y-1.5 pl-6 marker:text-[#2568BA]">
          {lines.map((l, i) => (
            <li key={i}>{renderInline(l.replace(/^\s*[-*]\s+/, ""), `${key}-${i}`)}</li>
          ))}
        </ul>
      );
      return;
    }
    if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      out.push(
        <ol key={key} className="my-4 list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-[#2568BA]">
          {lines.map((l, i) => (
            <li key={i}>{renderInline(l.replace(/^\s*\d+[.)]\s+/, ""), `${key}-${i}`)}</li>
          ))}
        </ol>
      );
      return;
    }
    if (lines.every((l) => l.trim().startsWith(">"))) {
      out.push(
        <blockquote key={key} className="my-5 border-l-4 border-[#2568BA] bg-blue-50/60 px-4 py-3 italic text-slate-700 rounded-r-xl">
          {renderLines(lines.map((l) => l.trim().replace(/^>\s?/, "")), key)}
        </blockquote>
      );
      return;
    }

    out.push(
      <p key={key} className="my-4">
        {renderLines(lines, key)}
      </p>
    );
  });

  return <div className="text-[15px] sm:text-base leading-relaxed text-slate-700">{out}</div>;
}
