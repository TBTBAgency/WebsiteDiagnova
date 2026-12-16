-- Memindahkan "Artikel" (/artikel) dari submenu Platform menjadi menu utama tersendiri,
-- paling kanan (setelah Integrasi), pada navigasi CMS yang sudah ada.
-- 1. Menghapus submenu ber-URL /artikel dari semua menu (dipasang oleh 20261215020000_nav_platform_artikel).
-- 2. Menambahkan menu utama "Artikel" di urutan terakhir bila belum ada menu utama ber-URL /artikel.
-- Aman diulang; tidak berbuat apa-apa bila navigasi belum ada (seed-cms akan membuatnya dari
-- prisma/seed-data/navigation.json). Menu, submenu dan urutan lain yang diatur admin dipertahankan.

-- 1. Hapus submenu /artikel.
UPDATE "cms_sections" AS s
SET "extra_content" = jsonb_set(
      s."extra_content"::jsonb,
      '{menus}',
      (
        SELECT jsonb_agg(
                 CASE
                   WHEN jsonb_typeof(m.menu->'submenus') = 'array' THEN jsonb_set(
                     m.menu,
                     '{submenus}',
                     COALESCE((
                       SELECT jsonb_agg(sm.sub ORDER BY sm.ord)
                       FROM jsonb_array_elements(m.menu->'submenus') WITH ORDINALITY AS sm(sub, ord)
                       WHERE sm.sub->>'url' IS DISTINCT FROM '/artikel'
                     ), '[]'::jsonb)
                   )
                   ELSE m.menu
                 END
                 ORDER BY m.ord
               )
        FROM jsonb_array_elements(s."extra_content"::jsonb->'menus') WITH ORDINALITY AS m(menu, ord)
      )
    ),
    "updated_at" = CURRENT_TIMESTAMP
WHERE s."section_key" = 'navigation'
  AND jsonb_typeof(s."extra_content"::jsonb->'menus') = 'array'
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements(s."extra_content"::jsonb->'menus') mm,
         jsonb_array_elements(
           CASE WHEN jsonb_typeof(mm->'submenus') = 'array' THEN mm->'submenus' ELSE '[]'::jsonb END
         ) ss
    WHERE ss->>'url' = '/artikel'
  );

-- 2. Tambahkan menu utama Artikel di urutan terakhir.
UPDATE "cms_sections" AS s
SET "extra_content" = jsonb_set(
      s."extra_content"::jsonb,
      '{menus}',
      (s."extra_content"::jsonb->'menus') || jsonb_build_array(jsonb_build_object(
        'id', 'nav-artikel',
        'labelId', 'Artikel',
        'labelEn', 'Articles',
        'url', '/artikel',
        'sectionKey', NULL,
        'sortOrder', COALESCE((
          SELECT MAX((x->>'sortOrder')::int)
          FROM jsonb_array_elements(s."extra_content"::jsonb->'menus') x
          WHERE (x->>'sortOrder') ~ '^[0-9]+$'
        ), 0) + 1,
        'isActive', true,
        'submenus', '[]'::jsonb
      ))
    ),
    "updated_at" = CURRENT_TIMESTAMP
WHERE s."section_key" = 'navigation'
  AND jsonb_typeof(s."extra_content"::jsonb->'menus') = 'array'
  AND jsonb_array_length(s."extra_content"::jsonb->'menus') > 0
  AND NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(s."extra_content"::jsonb->'menus') mm
    WHERE mm->>'url' = '/artikel'
  );
