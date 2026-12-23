-- Urutan tampil manual untuk artikel. Nullable: artikel lama tetap diurutkan terbaru dulu.
ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "sort_order" INTEGER;

CREATE INDEX IF NOT EXISTS "articles_is_published_sort_order_idx" ON "articles"("is_published", "sort_order");
