-- =====================================================================
-- PICASSO – بيكاسو | Initial Catalog Seed (Categories, Products & Variants)
-- Run AFTER supabase/schema.sql in Supabase SQL Editor.
-- Contains NO fake orders, users, or ShamCash account numbers.
-- =====================================================================

-- 1. Categories (10)
INSERT INTO public.categories (slug, name, group_type, group_label, description, sort_order)
VALUES
  ('high-heels', 'أحذية كعب عالي', 'shoes', 'الأحذية', 'تصاميم مسائية وكلاسيكية بكعب رفيع أو هندسي تضفي حضوراً أنيقاً في كل مناسبة.', 1),
  ('flats', 'أحذية مسطحة', 'shoes', 'الأحذية', 'أحذية باليرينا ولوفر من الجلد الطبيعي بتفاصيل ذهبية ناعمة لراحة تدوم طوال اليوم.', 2),
  ('sneakers', 'أحذية رياضية', 'shoes', 'الأحذية', 'سنيكرز جلدية عصرية تجمع بين الخفة والأناقة الراقية للإطلالات النهارية.', 3),
  ('daily-shoes', 'أحذية يومية', 'shoes', 'الأحذية', 'خيارات عملية متقنة الصنع تلائم العمل والمشاوير اليومية بأعلى درجات الراحة.', 4),
  ('sandals', 'صنادل وشباشب', 'shoes', 'الأحذية', 'صنادل وميولز بتفاصيل معدنية فاخرة مناسبة للأجواء الدافئة والسهرات الصيفية.', 5),
  ('handbags', 'حقائب يد', 'bags', 'الحقائب', 'حقائب يد هيكلية من الجلد المحبب بأقفال معدنية مطلية بالذهب لإطلالة متكاملة.', 6),
  ('shoulder-bags', 'حقائب كتف', 'bags', 'الحقائب', 'حقائب كتف انسيابية بسلاسل وأحزمة جلدية قابلة للتعديل تجمع بين العملية والفخامة.', 7),
  ('evening-bags', 'حقائب سهرة', 'bags', 'الحقائب', 'كلاتش وحقائب سهرة مطرزة ومزدانة بإكسسوارات ذهبية للمناسبات الخاصة.', 8),
  ('daily-bags', 'حقائب يومية', 'bags', 'الحقائب', 'حقائب توت رحبة وعملية بتنظيم داخلي مدروس تناسب يومك الكامل.', 9),
  ('wallets', 'محافظ نسائية', 'bags', 'الحقائب', 'محافظ جلدية أنيقة بجيوب متعددة للبطاقات والنقود وإغلاق محكم.', 10)
ON CONFLICT (slug) DO NOTHING;

-- 2. Products, Images, Colors, Sizes & Variants (12 products)
DO $$
DECLARE
  v_shoe_sizes jsonb := '["36","37","38","39","40","41"]'::jsonb;
  v_items jsonb;
  v_item jsonb;
  v_prod_id uuid;
  v_cat_id uuid;
  v_color_id uuid;
  v_size_id uuid;
  v_color jsonb;
  v_size text;
  v_c_idx integer;
  v_s_idx integer;
  v_qty integer;
  v_sku text;
  v_size_stock jsonb;
BEGIN
  v_items := jsonb_build_array(
    jsonb_build_object(
      'sku', 'PIC-HL-101', 'cat', 'high-heels',
      'name', 'حذاء ستيليتو نوار بسوار ذهبي',
      'desc', 'حذاء كعب عالي مصمم من جلد الشامواه الأسود الفاخر بمقدمة مدببة وسوار كاحل جلدي مزود بمشبك ذهبي مصقول، يمنحك ثباتاً وأناقة استثنائية في السهرات.',
      'price', 1650000, 'old_price', 1950000,
      'material', 'جلد شامواه طبيعي مع بطانة جلدية ناعمة',
      'is_new', true, 'is_best', true,
      'img1', '/src/assets/images/shoes_heels_gold_1795970662737.jpg',
      'img2', '/src/assets/images/hero_picasso_luxury_1795970663251.jpg',
      'colors', '[{"name":"أسود ملكي","hex":"#141416"},{"name":"عنابي داكن","hex":"#5A1E28"},{"name":"شامبين ذهبي","hex":"#C8A96A"}]'::jsonb,
      'sizes', v_shoe_sizes, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-HB-201', 'cat', 'handbags',
      'name', 'حقيبة يد بيكاسو الكلاسيكية بقفل هندسي',
      'desc', 'حقيبة يد هيكلية مصنوعة من جلد العجل المحبب الفاخر، تتميز بقفل معدني هندسي مطلي بالذهب الخالص مع حزام كتف إضافي قابل للفصل.',
      'price', 2450000, 'old_price', 2850000,
      'material', 'جلد عجل طبيعي محبب وإكسسوارات نحاسية مطلية بالذهب',
      'is_new', true, 'is_best', true,
      'img1', '/src/assets/images/bags_handbag_noir_1795970665752.jpg',
      'img2', '/src/assets/images/hero_picasso_luxury_1795970663251.jpg',
      'colors', '[{"name":"أسود أوبسيديان","hex":"#111114"},{"name":"بني إسبريسو","hex":"#3E2723"},{"name":"عاجي دافئ","hex":"#EAE3D5"}]'::jsonb,
      'sizes', NULL, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-SN-102', 'cat', 'sneakers',
      'name', 'سنيكرز أوريليا جلدي بلمسة شامبين',
      'desc', 'حذاء رياضي نسائي فاخر من الجلد الإيطالي الناعم بلون عاجي متناغم مع تفصيل خلفي باللون الذهبي المطفي ونعل مريح مبطن.',
      'price', 1380000, 'old_price', NULL,
      'material', 'جلد طبيعي أملس ونعل مطاطي خفيف الوزن',
      'is_new', true, 'is_best', false,
      'img1', '/src/assets/images/shoes_sneakers_luxury_1795970664405.jpg',
      'img2', '/src/assets/images/shoes_flats_loafers_1795970665273.jpg',
      'colors', '[{"name":"عاجي وذهبي","hex":"#EDE8DC"},{"name":"أسود وذهبي","hex":"#1B1B1F"}]'::jsonb,
      'sizes', v_shoe_sizes, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-EV-202', 'cat', 'evening-bags',
      'name', 'كلاتش سهرة فيلفيت مطرز بالخيوط الذهبية',
      'desc', 'حقيبة سهرة فاخرة من الساتان والمخمل الأسود بتطريز يدوي ذهبي متقن وسلسلة كتف معدنية رفيعة وإغلاق علوي مرصع.',
      'price', 1890000, 'old_price', 2200000,
      'material', 'ساتان حريري وتطريز معدني فاخر',
      'is_new', true, 'is_best', true,
      'img1', '/src/assets/images/bags_evening_clutch_1795970664818.jpg',
      'img2', '/src/assets/images/bags_handbag_noir_1795970665752.jpg',
      'colors', '[{"name":"أسود مطرز بالذهب","hex":"#1A1714"},{"name":"ذهبي فاتح","hex":"#D4AF37"}]'::jsonb,
      'sizes', NULL, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-FL-103', 'cat', 'flats',
      'name', 'حذاء باليرينا ولوفر ميلانو بإبزيم ذهبي',
      'desc', 'تصميم مسطح يجمع بين الكلاسيكية والعصرية من الجلد الأسود الطري مع إبزيم ذهبي منحوت، مثالي لساعات العمل الطويلة والمشاوير اليومية.',
      'price', 1180000, 'old_price', 1350000,
      'material', 'جلد نابا طبيعي مع نعل داخلي مبطن',
      'is_new', false, 'is_best', true,
      'img1', '/src/assets/images/shoes_flats_loafers_1795970665273.jpg',
      'img2', '/src/assets/images/shoes_heels_gold_1795970662737.jpg',
      'colors', '[{"name":"أسود كلاسيكي","hex":"#141416"},{"name":"جملي دافئ","hex":"#A67B5B"}]'::jsonb,
      'sizes', v_shoe_sizes, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-SHB-203', 'cat', 'shoulder-bags',
      'name', 'حقيبة كتف أرمانيلا مزدوجة الحزام',
      'desc', 'حقيبة كتف أنيقة متوسطة الحجم بتفاصيل معدنية ذهبية ناعمة وجيبين داخليين منظّمين لحفظ المستلزمات الأساسية بأناقة.',
      'price', 2100000, 'old_price', NULL,
      'material', 'جلد طبيعي مصقول وبطانة مخملية',
      'is_new', true, 'is_best', false,
      'img1', '/src/assets/images/hero_picasso_luxury_1795970663251.jpg',
      'img2', '/src/assets/images/bags_handbag_noir_1795970665752.jpg',
      'colors', '[{"name":"أسود فاحم","hex":"#101012"},{"name":"رمادي رملي","hex":"#8A8178"}]'::jsonb,
      'sizes', NULL, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-DY-104', 'cat', 'daily-shoes',
      'name', 'حذاء لوفر يومي مريح بنعل خشبي خفيف',
      'desc', 'حذاء يومي عملي بمقدمة دائرية مريحة وقصّة متقنة تناسب الإطلالات الرسمية والكاجوال الأنيقة.',
      'price', 1090000, 'old_price', NULL,
      'material', 'جلد طبيعي مع كعب منخفض 2 سم',
      'is_new', false, 'is_best', false,
      'img1', '/src/assets/images/shoes_flats_loafers_1795970665273.jpg',
      'img2', '/src/assets/images/shoes_sneakers_luxury_1795970664405.jpg',
      'colors', '[{"name":"أسود مطفي","hex":"#1A1A1D"},{"name":"بني داكن","hex":"#4A3228"}]'::jsonb,
      'sizes', v_shoe_sizes, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-SD-105', 'cat', 'sandals',
      'name', 'صندل سهرة بكعب متوسط وإبزيم معدني',
      'desc', 'صندل نسائي أنيق بأشرطة جلدية رفيعة تثبت القدم برقة، مثالي لأمسيات الصيف والمناسبات الراقية.',
      'price', 1290000, 'old_price', 1520000,
      'material', 'جلد ماعز ناعم مع نعل مقاوم للانزلاق',
      'is_new', false, 'is_best', true,
      'img1', '/src/assets/images/shoes_heels_gold_1795970662737.jpg',
      'img2', '/src/assets/images/shoes_flats_loafers_1795970665273.jpg',
      'colors', '[{"name":"أسود","hex":"#121215"},{"name":"ذهبي برونزي","hex":"#C5A049"}]'::jsonb,
      'sizes', v_shoe_sizes,
      'size_stock', '{"36":1,"37":1,"38":1,"39":1,"40":1,"41":0}'::jsonb
    ),
    jsonb_build_object(
      'sku', 'PIC-DB-204', 'cat', 'daily-bags',
      'name', 'حقيبة يومية رحبة بتصميم معماري',
      'desc', 'حقيبة توت يومية فسيحة تتسع للأجهزة اللوحية والمستلزمات اليومية دون أن تفقد شكلها الهندسي الأنيق.',
      'price', 2280000, 'old_price', NULL,
      'material', 'جلد عجل متين مقاوم للخدش',
      'is_new', false, 'is_best', false,
      'img1', '/src/assets/images/bags_handbag_noir_1795970665752.jpg',
      'img2', '/src/assets/images/hero_picasso_luxury_1795970663251.jpg',
      'colors', '[{"name":"أسود كلاسيكي","hex":"#121214"},{"name":"زيتوني داكن","hex":"#3B4232"}]'::jsonb,
      'sizes', '["وسط","كبير"]'::jsonb, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-WL-205', 'cat', 'wallets',
      'name', 'محفظة نسائية فاخرة بسحاب ذهبي',
      'desc', 'محفظة جلدية أنيقة بـ 12 فتحة للبطاقات وقسم مخصص للعملات الورقية والمعدنية مع شعار بيكاسو المحفور.',
      'price', 680000, 'old_price', 820000,
      'material', 'جلد طبيعي ناعم وسحاب معدني متين',
      'is_new', true, 'is_best', true,
      'img1', '/src/assets/images/bags_evening_clutch_1795970664818.jpg',
      'img2', '/src/assets/images/bags_handbag_noir_1795970665752.jpg',
      'colors', '[{"name":"أسود","hex":"#141416"},{"name":"ذهبي شامبين","hex":"#D4AF37"},{"name":"خمري","hex":"#5D1E28"}]'::jsonb,
      'sizes', NULL, 'size_stock', NULL
    ),
    jsonb_build_object(
      'sku', 'PIC-HL-106', 'cat', 'high-heels',
      'name', 'كعب بيكاسو السوار الذهبي — إصدار خاص',
      'desc', 'إصدار محدود بكعب رفيع بارتفاع 9 سم وتفاصيل جلدية مخملية تبرز جمال القدم.',
      'price', 1790000, 'old_price', NULL,
      'material', 'شامواه إيطالي ونعل جلدي طبيعي',
      'is_new', true, 'is_best', false,
      'img1', '/src/assets/images/shoes_heels_gold_1795970662737.jpg',
      'img2', '/src/assets/images/hero_picasso_luxury_1795970663251.jpg',
      'colors', '[{"name":"أسود مخملي","hex":"#0F0F12"}]'::jsonb,
      'sizes', v_shoe_sizes,
      'size_stock', '{"36":0,"37":1,"38":1,"39":1,"40":0,"41":0}'::jsonb
    ),
    jsonb_build_object(
      'sku', 'PIC-SN-107', 'cat', 'sneakers',
      'name', 'سنيكرز نوار الرياضي المريح',
      'desc', 'سنيكرز نهاري خفيف بتصميم متوازن يمنح دعماً ممتازاً للقدم مع لمسة أنثوية راقية.',
      'price', 1240000, 'old_price', 1450000,
      'material', 'جلد طبيعي مسامي ونعل مرن',
      'is_new', false, 'is_best', true,
      'img1', '/src/assets/images/shoes_sneakers_luxury_1795970664405.jpg',
      'img2', '/src/assets/images/shoes_flats_loafers_1795970665273.jpg',
      'colors', '[{"name":"أوف وايت","hex":"#F3EFE6"},{"name":"بيج رملي","hex":"#D6C7B2"}]'::jsonb,
      'sizes', v_shoe_sizes, 'size_stock', NULL
    )
  );

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    v_sku := v_item->>'sku';
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.products WHERE sku = v_sku);

    SELECT id INTO v_cat_id FROM public.categories WHERE slug = v_item->>'cat';
    CONTINUE WHEN v_cat_id IS NULL;

    INSERT INTO public.products (sku, category_id, name, description, price, old_price, material, is_new, is_best_seller, is_active)
    VALUES (
      v_sku,
      v_cat_id,
      v_item->>'name',
      v_item->>'desc',
      (v_item->>'price')::bigint,
      NULLIF(v_item->>'old_price', '')::bigint,
      v_item->>'material',
      (v_item->>'is_new')::boolean,
      (v_item->>'is_best')::boolean,
      true
    )
    RETURNING id INTO v_prod_id;

    INSERT INTO public.product_images (product_id, storage_path, public_url, sort_order, is_primary)
    VALUES
      (v_prod_id, '', v_item->>'img1', 0, true),
      (v_prod_id, '', v_item->>'img2', 1, false);

    IF v_item->'sizes' IS NOT NULL AND jsonb_typeof(v_item->'sizes') = 'array' THEN
      v_s_idx := 0;
      FOR v_size IN SELECT jsonb_array_elements_text(v_item->'sizes')
      LOOP
        INSERT INTO public.product_sizes (product_id, size_label, sort_order)
        VALUES (v_prod_id, v_size, v_s_idx);
        v_s_idx := v_s_idx + 1;
      END LOOP;
    END IF;

    v_size_stock := v_item->'size_stock';
    v_c_idx := 0;
    FOR v_color IN SELECT * FROM jsonb_array_elements(v_item->'colors')
    LOOP
      INSERT INTO public.product_colors (product_id, name, hex, sort_order)
      VALUES (v_prod_id, v_color->>'name', v_color->>'hex', v_c_idx)
      RETURNING id INTO v_color_id;

      IF v_item->'sizes' IS NOT NULL AND jsonb_typeof(v_item->'sizes') = 'array' THEN
        FOR v_size IN SELECT jsonb_array_elements_text(v_item->'sizes')
        LOOP
          SELECT id INTO v_size_id FROM public.product_sizes WHERE product_id = v_prod_id AND size_label = v_size;
          IF v_size_stock IS NOT NULL AND jsonb_typeof(v_size_stock) = 'object' AND v_size_stock ? v_size THEN
            v_qty := CASE WHEN v_c_idx = 0 THEN (v_size_stock->>v_size)::integer ELSE 0 END;
          ELSE
            v_qty := 2;
          END IF;

          INSERT INTO public.product_variants (product_id, color_id, size_id, sku_variant, stock_quantity)
          VALUES (v_prod_id, v_color_id, v_size_id, v_sku || '-C' || v_c_idx || '-' || v_size, GREATEST(0, v_qty));
        END LOOP;
      ELSE
        INSERT INTO public.product_variants (product_id, color_id, size_id, sku_variant, stock_quantity)
        VALUES (v_prod_id, v_color_id, NULL, v_sku || '-C' || v_c_idx || '-STD', 4);
      END IF;

      v_c_idx := v_c_idx + 1;
    END LOOP;
  END LOOP;
END
$$;
