// Artikel: admin CRUD + halaman publik /artikel.
//
// Requirements: dev server running (`npm run dev`) and a LOCAL development database.
// Creates and deletes temporary QA articles (slug qa-artikel-*).
//   node --env-file=.env scripts/qa/articles.test.mjs
import { PrismaClient } from "@prisma/client";

if (process.env.NODE_ENV === "production" || !/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || "")) {
  console.error("Refusing to run: QA tests may only run against a local development database.");
  process.exit(2);
}

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";
const prisma = new PrismaClient();
const RUN = Date.now().toString(36);

let pass = 0;
let fail = 0;
function check(name, cond, extra = "") {
  if (cond) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name} ${extra}`);
  }
}

async function adminLogin() {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "10.88.0.1" },
    body: JSON.stringify({ email: "admin@diagnova.id", password: process.env.SEED_ADMIN_PASSWORD || "Diagnova2026!" }),
  });
  return (res.headers.get("set-cookie") || "").split(";")[0];
}

async function call(cookie, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function page(path) {
  const res = await fetch(`${BASE}${path}`, { cache: "no-store" });
  return { status: res.status, html: await res.text() };
}

const createdIds = [];

async function main() {
  const title = `QA Artikel ${RUN} Laboratorium`;
  const slugBase = `qa-artikel-${RUN}-laboratorium`;
  const content = [
    "Paragraf pembuka artikel QA.",
    "",
    "## Subjudul QA",
    "",
    "- butir satu",
    "- butir **dua**",
    "",
    "<script>alert('xss')</script> dan [tautan jahat](javascript:alert(1)) serta [tautan aman](https://diagnova.id).",
  ].join("\n");

  console.log("== Akses");
  check("anon GET /api/admin/articles -> 401", (await call(null, "GET", "/api/admin/articles")).status === 401);
  const admin = await adminLogin();
  check("admin login", admin.startsWith("diagnova_session="));

  console.log("== Validasi");
  const bad = await call(admin, "POST", "/api/admin/articles", { title: "abc", content: "pendek" });
  check("judul/isi terlalu pendek -> 400", bad.status === 400, `got ${bad.status}`);
  const badImg = await call(admin, "POST", "/api/admin/articles", { title, content, coverImage: "javascript:alert(1)" });
  check("cover javascript: URL -> 400", badImg.status === 400, `got ${badImg.status}`);

  console.log("== Draft tidak tampil di website");
  const draft = await call(admin, "POST", "/api/admin/articles", { title, content, excerpt: "Ringkasan QA", isPublished: false });
  check("buat draft -> 201", draft.status === 201, JSON.stringify(draft.json));
  const a = draft.json?.data;
  createdIds.push(a?.id);
  check("slug otomatis dari judul", a?.slug === slugBase, a?.slug);
  check("draft belum punya tanggal terbit", a?.publishedAt === null);
  check("draft /artikel/[slug] -> 404", (await page(`/artikel/${a.slug}`)).status === 404);
  check("draft tidak ada di daftar /artikel", !(await page("/artikel")).html.includes(title));

  console.log("== Terbit");
  const pub = await call(admin, "PUT", `/api/admin/articles/${a.id}`, { title, content, excerpt: "Ringkasan QA", isPublished: true });
  check("terbitkan -> 200", pub.status === 200, JSON.stringify(pub.json));
  const publishedAt = pub.json?.data?.publishedAt;
  check("tanggal terbit terisi", !!publishedAt);
  const detail = await page(`/artikel/${a.slug}`);
  check("/artikel/[slug] -> 200", detail.status === 200, `got ${detail.status}`);
  check("judul & subjudul tampil", detail.html.includes(title) && detail.html.includes("Subjudul QA"));
  check("<script> dari isi di-escape (tidak dieksekusi)", !detail.html.includes("<script>alert('xss')</script>") && detail.html.includes("&lt;script&gt;"));
  check("tautan javascript: tidak dijadikan link", !/href="javascript:/i.test(detail.html));
  check("tautan https tetap jadi link", detail.html.includes('href="https://diagnova.id"'));
  check("daftar /artikel memuat artikel", (await page("/artikel")).html.includes(title));
  check("sitemap memuat artikel", (await page("/sitemap.xml")).html.includes(`/artikel/${a.slug}`));
  check("artikel tidak muncul di beranda", !(await page("/")).html.includes(title));

  const again = await call(admin, "PUT", `/api/admin/articles/${a.id}`, { title, content: content + "\n\nTambahan.", isPublished: true });
  check("sunting artikel terbit tidak mengubah tanggal terbit", again.json?.data?.publishedAt === publishedAt);

  console.log("== Slug unik & ganti slug");
  const dup = await call(admin, "POST", "/api/admin/articles", { title, content, isPublished: true });
  createdIds.push(dup.json?.data?.id);
  check("judul sama -> slug diberi akhiran -2", dup.json?.data?.slug === `${slugBase}-2`, dup.json?.data?.slug);
  const newSlug = `qa-artikel-${RUN}-baru`;
  const ren = await call(admin, "PUT", `/api/admin/articles/${a.id}`, { title, slug: newSlug, content, isPublished: true });
  check("ganti slug -> 200", ren.status === 200 && ren.json?.data?.slug === newSlug, JSON.stringify(ren.json));
  check("slug lama -> 404", (await page(`/artikel/${slugBase}`)).status === 404);
  check("slug baru -> 200", (await page(`/artikel/${newSlug}`)).status === 200);

  console.log("== Jadikan draft & hapus");
  await call(admin, "PUT", `/api/admin/articles/${a.id}`, { title, slug: newSlug, content, isPublished: false });
  check("dijadikan draft -> halaman 404", (await page(`/artikel/${newSlug}`)).status === 404);
  const del = await call(admin, "DELETE", `/api/admin/articles/${a.id}`);
  check("hapus -> 200", del.status === 200);
  check("artikel terhapus dari database", (await prisma.article.count({ where: { id: a.id } })) === 0);
  check("hapus lagi -> 404", (await call(admin, "DELETE", `/api/admin/articles/${a.id}`)).status === 404);

  const audits = await prisma.auditLog.findMany({ where: { recordId: a.id, entity: "Article" }, select: { action: true } });
  const actions = new Set(audits.map((x) => x.action));
  check("audit log: dibuat, diperbarui, dihapus", actions.has("ARTICLE_CREATED") && actions.has("ARTICLE_UPDATED") && actions.has("ARTICLE_DELETED"));
}

async function cleanup() {
  const ids = createdIds.filter(Boolean);
  await prisma.article.deleteMany({ where: { OR: [{ id: { in: ids } }, { slug: { startsWith: `qa-artikel-${RUN}` } }] } });
  await prisma.auditLog.deleteMany({ where: { entity: "Article", recordId: { in: ids } } });
}

main()
  .catch((e) => {
    fail++;
    console.error(e);
  })
  .finally(async () => {
    await cleanup().catch((e) => console.error("cleanup failed:", e));
    await prisma.$disconnect();
    console.log(`\nResult: ${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  });
