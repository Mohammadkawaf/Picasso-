-- =====================================================================
-- PICASSO: Home Delivery vs. Store Pickup + Manager Delivery Settings
-- Safe, idempotent migration for existing live Supabase databases.
-- Run this once in Supabase Dashboard -> SQL Editor.
-- =====================================================================

-- 1) Add delivery_config JSONB column to store_settings (singleton id = 1)
--    Default: Delivery enabled, Aleppo enabled (free = 0 SYP),
--    all other Syrian governorates disabled until enabled by the manager.
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS delivery_config jsonb NOT NULL DEFAULT $json${
    "enabled": true,
    "generalNote": "لا يتم تجهيز طلب الشراء أو التوصيل إلا بعد تأكيد عملية الدفع عبر شام كاش.",
    "governorates": [
      { "name": "حلب", "enabled": true, "feeSyp": 0, "note": "توصيل مجاني داخل حلب" },
      { "name": "دمشق", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "ريف دمشق", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "حمص", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "حماة", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "اللاذقية", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "طرطوس", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "إدلب", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "درعا", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "السويداء", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "دير الزور", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "الحسكة", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "الرقة", "enabled": false, "feeSyp": 0, "note": "" },
      { "name": "القنيطرة", "enabled": false, "feeSyp": 0, "note": "" }
    ]
  }$json$::jsonb;

-- 2) Add delivery_method and delivery_fee_syp columns to orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_method text NOT NULL DEFAULT 'pickup';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_fee_syp bigint NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_orders_delivery_method'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT chk_orders_delivery_method
      CHECK (delivery_method IN ('pickup', 'home_delivery'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_orders_delivery_fee_non_negative'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT chk_orders_delivery_fee_non_negative
      CHECK (delivery_fee_syp >= 0);
  END IF;
END $$;

-- 3) Drop old 7-parameter overload so PostgREST RPC resolution is unambiguous
DROP FUNCTION IF EXISTS public.create_order_with_snapshot(text, text, text, text, text, jsonb, uuid);

-- 4) Recreate create_order_with_snapshot with server-side delivery validation & fee calculation
--    Preserves 100% of deferred stock deduction until payment confirmation.
CREATE OR REPLACE FUNCTION public.create_order_with_snapshot(
  p_customer_name text,
  p_customer_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_items jsonb,
  p_reservation_id uuid DEFAULT NULL,
  p_delivery_method text DEFAULT 'pickup'
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_variant record;
  v_qty integer;
  v_items_total bigint := 0;
  v_delivery_fee bigint := 0;
  v_total bigint := 0;
  v_img text;
  v_order public.orders;
  v_res public.reservations;
  v_should_reserve boolean := (p_reservation_id IS NOT NULL);
  v_delivery_method text := CASE
    WHEN p_reservation_id IS NOT NULL THEN 'pickup'
    WHEN trim(COALESCE(p_delivery_method, 'pickup')) = 'home_delivery' THEN 'home_delivery'
    ELSE 'pickup'
  END;
  v_delivery_config jsonb;
  v_gov_entry jsonb;
  v_delivery_label text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_delivery_method IS NOT NULL AND trim(p_delivery_method) NOT IN ('pickup', 'home_delivery') THEN
    RAISE EXCEPTION 'طريقة الاستلام غير صالحة';
  END IF;

  IF v_delivery_method = 'home_delivery' THEN
    SELECT delivery_config INTO v_delivery_config FROM public.store_settings WHERE id = 1;

    IF v_delivery_config IS NULL OR COALESCE((v_delivery_config->>'enabled')::boolean, false) = false THEN
      RAISE EXCEPTION 'خدمة التوصيل للمنزل غير متاحة حالياً';
    END IF;

    IF char_length(trim(COALESCE(p_address, ''))) < 5 THEN
      RAISE EXCEPTION 'يرجى إدخال عنوان التوصيل التفصيلي (الحي والشارع ورقم البناء)';
    END IF;

    SELECT elem INTO v_gov_entry
    FROM jsonb_array_elements(COALESCE(v_delivery_config->'governorates', '[]'::jsonb)) AS elem
    WHERE trim(COALESCE(elem->>'name', '')) = trim(COALESCE(p_city, ''))
    LIMIT 1;

    IF v_gov_entry IS NULL OR COALESCE((v_gov_entry->>'enabled')::boolean, false) = false THEN
      RAISE EXCEPTION 'التوصيل إلى محافظة % غير متاح حالياً', COALESCE(NULLIF(trim(p_city), ''), 'المختارة');
    END IF;

    v_delivery_fee := GREATEST(0, COALESCE(round((v_gov_entry->>'feeSyp')::numeric)::bigint, 0));
  END IF;

  INSERT INTO public.profiles (id, full_name, email, phone, city, address)
  VALUES (
    v_uid,
    COALESCE(NULLIF(trim(p_customer_name), ''), 'عميلة بيكاسو'),
    '',
    COALESCE(trim(p_customer_phone), ''),
    COALESCE(NULLIF(trim(p_city), ''), 'حلب'),
    COALESCE(trim(p_address), '')
  )
  ON CONFLICT (id) DO NOTHING;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order items cannot be empty';
  END IF;

  IF p_reservation_id IS NOT NULL THEN
    SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id AND user_id = v_uid FOR UPDATE;
    IF NOT FOUND OR v_res.status <> 'active' OR v_res.expires_at <= now() THEN
      RAISE EXCEPTION 'Reservation is invalid or expired';
    END IF;
  END IF;

  INSERT INTO public.orders (
    user_id, reservation_id, customer_name, customer_phone, city, address, notes,
    total_amount, status, stock_reserved, delivery_method, delivery_fee_syp
  )
  VALUES (
    v_uid, p_reservation_id, trim(p_customer_name), trim(p_customer_phone),
    COALESCE(NULLIF(trim(p_city), ''), 'حلب'), trim(COALESCE(p_address, '')),
    COALESCE(trim(p_notes), ''), 1, 'awaiting_transfer_proof', v_should_reserve,
    v_delivery_method, v_delivery_fee
  )
  RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := GREATEST(1, (v_item->>'quantity')::integer);

    SELECT
      pv.id AS variant_id,
      pv.stock_quantity,
      pv.reserved_quantity,
      pv.is_active AS variant_active,
      p.id AS product_id,
      p.sku,
      p.name AS product_name,
      p.price AS unit_price,
      p.is_active AS product_active,
      pc.name AS color_name,
      pc.hex AS color_hex,
      ps.size_label
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    JOIN public.product_colors pc ON pc.id = pv.color_id
    LEFT JOIN public.product_sizes ps ON ps.id = pv.size_id
    WHERE pv.id = (v_item->>'variant_id')::uuid
    FOR UPDATE OF pv;

    IF NOT FOUND OR NOT v_variant.variant_active OR NOT v_variant.product_active THEN
      RAISE EXCEPTION 'Product variant unavailable';
    END IF;

    -- If converting an existing 24h free reservation, transfer its hold to the order
    IF p_reservation_id IS NOT NULL AND v_res.variant_id = v_variant.variant_id THEN
      UPDATE public.product_variants
      SET reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity)
      WHERE id = v_variant.variant_id;
      v_variant.reserved_quantity := GREATEST(0, v_variant.reserved_quantity - v_res.quantity);
    END IF;

    IF (v_variant.stock_quantity - v_variant.reserved_quantity) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_variant.product_name;
    END IF;

    -- Only reserve stock when converting an active free reservation.
    -- Regular online orders deduct stock strictly upon payment confirmation.
    IF v_should_reserve THEN
      UPDATE public.product_variants
      SET reserved_quantity = reserved_quantity + v_qty
      WHERE id = v_variant.variant_id;
    END IF;

    SELECT COALESCE(
      (SELECT public_url FROM public.product_images WHERE product_id = v_variant.product_id ORDER BY is_primary DESC, sort_order ASC LIMIT 1),
      ''
    ) INTO v_img;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id,
      product_name_snapshot, sku_snapshot,
      color_name_snapshot, color_hex_snapshot, size_snapshot,
      image_url_snapshot, unit_price_snapshot, quantity
    )
    VALUES (
      v_order.id, v_variant.product_id, v_variant.variant_id,
      v_variant.product_name, v_variant.sku,
      v_variant.color_name, v_variant.color_hex, v_variant.size_label,
      v_img, v_variant.unit_price, v_qty
    );

    v_items_total := v_items_total + (v_variant.unit_price * v_qty);
  END LOOP;

  v_total := v_items_total + v_delivery_fee;

  UPDATE public.orders
  SET total_amount = v_total, delivery_fee_syp = v_delivery_fee
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  IF p_reservation_id IS NOT NULL THEN
    UPDATE public.reservations SET status = 'completed', released_at = now() WHERE id = p_reservation_id;
  END IF;

  v_delivery_label := CASE
    WHEN v_delivery_method = 'home_delivery' AND v_delivery_fee > 0
      THEN 'توصيل للمنزل (' || trim(p_city) || ' — أجرة التوصيل: ' || v_delivery_fee::text || ' ل.س)'
    WHEN v_delivery_method = 'home_delivery'
      THEN 'توصيل للمنزل (' || trim(p_city) || ' — مجاني)'
    ELSE 'استلام من المتجر'
  END;

  INSERT INTO public.notifications (target_staff_role, type, title, body, reference_type, reference_id)
  VALUES (
    'supervisor',
    'new_order',
    'طلب جديد مسجل في المتجر',
    'تم إنشاء طلب جديد برقم ' || v_order.order_number || ' بقيمة ' || v_total::text || ' ل.س — ' || v_delivery_label || ' (بانتظار تأكيد الدفع قبل خصم المخزون).',
    'order',
    v_order.id
  );

  RETURN v_order;
END;
$$;

-- 5) Update customer status notification copy to distinguish home delivery from pickup
CREATE OR REPLACE FUNCTION public.update_order_workflow_status(
  p_order_id uuid,
  p_new_status public.order_status_enum
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_order public.orders;
  v_old_status public.order_status_enum;
  v_item record;
  v_variant record;
  v_next_stock_reserved boolean;
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  v_old_status := v_order.status;
  v_next_stock_reserved := v_order.stock_reserved;

  IF p_new_status = 'cancelled' AND v_old_status <> 'cancelled' THEN
    IF v_old_status IN ('awaiting_transfer_proof', 'transfer_under_review', 'payment_rejected') THEN
      IF v_order.stock_reserved THEN
        FOR v_item IN SELECT variant_id, quantity FROM public.order_items WHERE order_id = v_order.id
        LOOP
          IF v_item.variant_id IS NOT NULL THEN
            UPDATE public.product_variants
            SET reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
            WHERE id = v_item.variant_id;
          END IF;
        END LOOP;
        v_next_stock_reserved := false;
      END IF;
    ELSIF v_old_status IN ('payment_confirmed', 'preparing', 'ready_for_pickup', 'completed') THEN
      FOR v_item IN
        SELECT variant_id, quantity, product_id, product_name_snapshot, color_name_snapshot, size_snapshot, unit_price_snapshot
        FROM public.order_items
        WHERE order_id = v_order.id
      LOOP
        IF v_item.variant_id IS NOT NULL THEN
          UPDATE public.product_variants
          SET stock_quantity = stock_quantity + v_item.quantity
          WHERE id = v_item.variant_id;

          INSERT INTO public.inventory_movements (
            product_id, variant_id, actor_user_id, movement_type, quantity_delta,
            unit_price_syp, product_name_snapshot, variant_label_snapshot, note
          )
          VALUES (
            v_item.product_id, v_item.variant_id, v_uid, 'restock',
            v_item.quantity, COALESCE(v_item.unit_price_snapshot, 0),
            COALESCE(v_item.product_name_snapshot, ''),
            trim(COALESCE(v_item.color_name_snapshot, '') || COALESCE(' · ' || v_item.size_snapshot, '')),
            'إرجاع للمخزون بعد إلغاء الطلب رقم ' || v_order.order_number
          );
        END IF;
      END LOOP;
    END IF;
  ELSIF v_old_status IN ('awaiting_transfer_proof', 'transfer_under_review', 'payment_rejected', 'cancelled')
    AND p_new_status IN ('payment_confirmed', 'preparing', 'ready_for_pickup', 'completed') THEN
    FOR v_item IN
      SELECT variant_id, quantity, product_id, product_name_snapshot, color_name_snapshot, size_snapshot, unit_price_snapshot
      FROM public.order_items
      WHERE order_id = v_order.id
    LOOP
      IF v_item.variant_id IS NOT NULL THEN
        SELECT id, stock_quantity, reserved_quantity
        INTO v_variant
        FROM public.product_variants
        WHERE id = v_item.variant_id
        FOR UPDATE;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'تعذر العثور على نسخة المخزون للمنتج %', COALESCE(v_item.product_name_snapshot, '');
        END IF;

        IF v_order.stock_reserved THEN
          IF v_variant.stock_quantity < v_item.quantity THEN
            RAISE EXCEPTION 'المخزون غير كافٍ لتأكيد الطلب للمنتج %', COALESCE(v_item.product_name_snapshot, '');
          END IF;

          UPDATE public.product_variants
          SET
            stock_quantity = GREATEST(0, stock_quantity - v_item.quantity),
            reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
          WHERE id = v_item.variant_id;
        ELSE
          IF (v_variant.stock_quantity - v_variant.reserved_quantity) < v_item.quantity THEN
            RAISE EXCEPTION 'المخزون المتاح غير كافٍ لتأكيد الدفع للمنتج %', COALESCE(v_item.product_name_snapshot, '');
          END IF;

          UPDATE public.product_variants
          SET stock_quantity = stock_quantity - v_item.quantity
          WHERE id = v_item.variant_id;
        END IF;

        INSERT INTO public.inventory_movements (
          product_id, variant_id, actor_user_id, movement_type, quantity_delta,
          unit_price_syp, product_name_snapshot, variant_label_snapshot, note
        )
        VALUES (
          v_item.product_id, v_item.variant_id, v_uid, 'online_order_confirmed',
          -v_item.quantity, COALESCE(v_item.unit_price_snapshot, 0),
          COALESCE(v_item.product_name_snapshot, ''),
          trim(COALESCE(v_item.color_name_snapshot, '') || COALESCE(' · ' || v_item.size_snapshot, '')),
          'طلب إلكتروني مؤكد رقم ' || v_order.order_number
        );

        IF EXISTS (
          SELECT 1 FROM public.product_variants
          WHERE id = v_item.variant_id AND (stock_quantity - reserved_quantity) <= 2
        ) THEN
          INSERT INTO public.notifications (target_staff_role, type, title, body, reference_type, reference_id)
          VALUES (
            'supervisor',
            'low_stock',
            'تنبيه انخفاض المخزون',
            'انخفض المخزون المتاح للمنتج "' || COALESCE(v_item.product_name_snapshot, '') || '" (' || COALESCE(v_item.color_name_snapshot, '') || COALESCE(' · نمرة ' || v_item.size_snapshot, '') || ') إلى قطعتين أو أقل.',
            'product',
            v_item.product_id
          );
        END IF;
      END IF;
    END LOOP;
    v_next_stock_reserved := false;
  END IF;

  UPDATE public.orders
  SET status = p_new_status, stock_reserved = v_next_stock_reserved
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  IF p_new_status IS DISTINCT FROM v_old_status AND p_new_status IN ('preparing', 'ready_for_pickup', 'completed', 'cancelled') THEN
    INSERT INTO public.notifications (recipient_user_id, type, title, body, reference_type, reference_id)
    VALUES (
      v_order.user_id,
      'order_status_' || p_new_status::text,
      CASE p_new_status
        WHEN 'preparing' THEN 'تم تأكيد طلبكِ'
        WHEN 'ready_for_pickup' THEN
          CASE WHEN v_order.delivery_method = 'home_delivery' THEN 'طلبكِ قيد التوصيل الآن' ELSE 'طلبكِ جاهز للاستلام الآن' END
        WHEN 'completed' THEN 'تم تسليم طلبكِ بنجاح'
        WHEN 'cancelled' THEN 'تم إلغاء الطلب'
        ELSE 'تحديث حالة الطلب'
      END,
      CASE p_new_status
        WHEN 'preparing' THEN 'الطلب رقم ' || v_order.order_number || ' مؤكد وجاري تجهيزه لكِ في PICASSO.'
        WHEN 'ready_for_pickup' THEN
          CASE WHEN v_order.delivery_method = 'home_delivery'
            THEN 'الطلب رقم ' || v_order.order_number || ' جاهز وقيد التوصيل إلى عنوانكِ في ' || v_order.city || '.'
            ELSE 'الطلب رقم ' || v_order.order_number || ' جاهز للاستلام الآن من متجر PICASSO.'
          END
        WHEN 'completed' THEN 'شكراً لتسوقكِ من PICASSO! تم تسليم الطلب رقم ' || v_order.order_number || '.'
        WHEN 'cancelled' THEN 'تم إلغاء الطلب رقم ' || v_order.order_number || ' من قِبل الإدارة.'
        ELSE 'تم تحديث حالة الطلب رقم ' || v_order.order_number || '.'
      END,
      'order',
      v_order.id
    );
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data, new_data)
  VALUES (
    v_uid, v_role, 'update_order_status', 'order', v_order.id::text,
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', p_new_status)
  );

  RETURN v_order;
END;
$$;

-- 6) Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
