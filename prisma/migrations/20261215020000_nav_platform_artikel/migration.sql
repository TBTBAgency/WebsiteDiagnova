-- Menambahkan submenu "Artikel" (/artikel) ke menu Platform pada navigasi CMS yang sudah ada.
-- Aman diulang: tidak berbuat apa-apa bila navigasi belum ada (seed-cms akan membuatnya dari
-- prisma/seed-data/navigation.json yang sudah memuat submenu ini) atau bila /artikel sudah ada
-- di menu/submenu mana pun. Urutan menu dan isian admin lainnya dipertahankan.
UPDATE "cms_sections" AS s
SET "extra_content" = jsonb_set(
      s."extra_content"::jsonb,
      '{menus}',
      (
        SELECT jsonb_agg(
                 CASE
                   WHEN m.menu->>'id' = 'nav-platform'
                     OR (NOT EXISTS (
                           SELECT 1 FROM jsonb_array_elements(s."extra_content"::jsonb->'menus') x
                           WHERE x->>'id' = 'nav-platform')
                         AND m.menu->>'url' = '/platform')
                   THEN jsonb_set(
                          m.menu,
                          '{submenus}',
                          COALESCE(CASE WHEN jsonb_typeof(m.menu->'submenus') = 'array' THEN m.menu->'submenus' END, '[]'::jsonb)
                          || jsonb_build_array(jsonb_build_object(
                               'id', 'nav-platform-artikel',
                               'labelId', 'Artikel',
                               'labelEn', 'Articles',
                               'descriptionId', 'Wawasan & kabar terbaru seputar laboratorium dan layanan kesehatan digital',
                               'descriptionEn', 'Insights & latest news on laboratories and digital healthcare',
                               'url', '/artikel',
                               'sectionKey', NULL,
                               'iconName', 'newspaper',
                               'iconColor', 'text-diagnova-blue',
                               'sortOrder', COALESCE((
                                 SELECT MAX((sm->>'sortOrder')::int)
                                 FROM jsonb_array_elements(
                                   CASE WHEN jsonb_typeof(m.menu->'submenus') = 'array' THEN m.menu->'submenus' ELSE '[]'::jsonb END
                                 ) sm
                                 WHERE (sm->>'sortOrder') ~ '^[0-9]+$'
                               ), 0) + 1,
                               'isActive', true
                             ))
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
  AND jsonb_array_length(s."extra_content"::jsonb->'menus') > 0
  AND NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(s."extra_content"::jsonb->'menus') mm
    WHERE mm->>'url' = '/artikel'
       OR EXISTS (
         SELECT 1
         FROM jsonb_array_elements(
           CASE WHEN jsonb_typeof(mm->'submenus') = 'array' THEN mm->'submenus' ELSE '[]'::jsonb END
         ) ss
         WHERE ss->>'url' = '/artikel'
       )
  );
