-- =====================================================================
-- PICASSO: Defer stock deduction until payment is confirmed
-- Safe, idempotent migration for existing live Supabase databases.
-- Run this once in Supabase Dashboard -> SQL Editor.
-- =====================================================================

-- 1) Track whether an order actually holds a reserved_quantity lock
--    Existing unpaid orders created before this migration are marked true
--    so approving/cancelling/deleting them releases their old reservation cleanly.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name = 'stock_reserved'
  ) THEN
    ALTER TABLE public.orders ADD COLUMN stock_reserved boolean NOT NULL DEFAULT false;

    UPDATE public.orders
    SET stock_reserved = true
    WHERE status IN ('awaiting_transfer_proof', 'transfer_under_review', 'payment_rejected');
  END IF;
END $$;

-- 2) Order creation: validate availability, do NOT deduct or reserve stock
--    for regular online orders until payment is confirmed by staff.
--    (Orders converted from an active 24h reservation keep stock_reserved = true.)
CREATE OR REPLACE FUNCTION public.create_order_with_snapshot(
  p_customer_name text,
  p_customer_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_items jsonb,
  p_reservation_id uuid DEFAULT NULL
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
  v_total bigint := 0;
  v_img text;
  v_order public.orders;
  v_res public.reservations;
  v_should_reserve boolean := (p_reservation_id IS NOT NULL);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.profiles (id, full_name, email, phone, city, address)
  VALUES (v_uid, COALESCE(NULLIF(trim(p_customer_name), ''), 'عميلة بيكاسو'), '', COALESCE(trim(p_customer_phone), ''), COALESCE(trim(p_city), 'حلب'), COALESCE(trim(p_address), ''))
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
    user_id, reservation_id, customer_name, customer_phone, city, address, notes, total_amount, status, stock_reserved
  )
  VALUES (
    v_uid, p_reservation_id, trim(p_customer_name), trim(p_customer_phone),
    trim(p_city), trim(p_address), COALESCE(trim(p_notes), ''), 1, 'awaiting_transfer_proof', v_should_reserve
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

    v_total := v_total + (v_variant.unit_price * v_qty);
  END LOOP;

  UPDATE public.orders SET total_amount = v_total WHERE id = v_order.id RETURNING * INTO v_order;

  IF p_reservation_id IS NOT NULL THEN
    UPDATE public.reservations SET status = 'completed', released_at = now() WHERE id = p_reservation_id;
  END IF;

  INSERT INTO public.notifications (target_staff_role, type, title, body, reference_type, reference_id)
  VALUES (
    'supervisor',
    'new_order',
    'طلب جديد مسجل في المتجر',
    'تم إنشاء طلب جديد برقم ' || v_order.order_number || ' بقيمة ' || v_total::text || ' ل.س (بانتظار تأكيد الدفع قبل خصم المخزون).',
    'order',
    v_order.id
  );

  RETURN v_order;
END;
$$;

-- 3) Transfer review approval: validate and deduct stock_quantity NOW.
--    Release reserved_quantity ONLY if the order actually held a reservation.
CREATE OR REPLACE FUNCTION public.review_transfer_proof(
  p_proof_id uuid,
  p_decision text,
  p_rejection_reason text DEFAULT NULL
)
RETURNS public.transfer_proofs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_proof public.transfer_proofs;
  v_order public.orders;
  v_item record;
  v_variant record;
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_proof FROM public.transfer_proofs WHERE id = p_proof_id FOR UPDATE;
  IF NOT FOUND OR v_proof.status <> 'pending_review' THEN
    RAISE EXCEPTION 'Transfer proof not found or already reviewed';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_proof.order_id FOR UPDATE;

  IF p_decision = 'approve' THEN
    UPDATE public.transfer_proofs
    SET status = 'approved', reviewed_by = v_uid, reviewed_at = now(), rejection_reason = NULL
    WHERE id = p_proof_id
    RETURNING * INTO v_proof;

    FOR v_item IN SELECT variant_id, quantity, product_id, product_name_snapshot, color_name_snapshot, size_snapshot, unit_price_snapshot FROM public.order_items WHERE order_id = v_order.id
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
            RAISE EXCEPTION 'المخزون المتاح غير كافٍ لتأكيد الدفع للمنتج % (ربما تم بيعه أو حجزه)', COALESCE(v_item.product_name_snapshot, '');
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

    UPDATE public.orders
    SET status = 'payment_confirmed', stock_reserved = false
    WHERE id = v_order.id;

    INSERT INTO public.notifications (recipient_user_id, type, title, body, reference_type, reference_id)
    VALUES (
      v_order.user_id,
      'payment_confirmed',
      'تم تأكيد الدفع بنجاح',
      'تم تأكيد استلام التحويل لطلبكِ رقم ' || v_order.order_number || '.',
      'order',
      v_order.id
    );

  ELSIF p_decision = 'reject' THEN
    IF p_rejection_reason IS NULL OR char_length(trim(p_rejection_reason)) = 0 THEN
      RAISE EXCEPTION 'Rejection reason is required';
    END IF;

    UPDATE public.transfer_proofs
    SET status = 'rejected', reviewed_by = v_uid, reviewed_at = now(), rejection_reason = trim(p_rejection_reason)
    WHERE id = p_proof_id
    RETURNING * INTO v_proof;

    UPDATE public.orders SET status = 'payment_rejected' WHERE id = v_order.id;

    INSERT INTO public.notifications (recipient_user_id, type, title, body, reference_type, reference_id)
    VALUES (
      v_order.user_id,
      'payment_rejected',
      'تم رفض إثبات التحويل',
      'يرجى مراجعة سبب الرفض للطلب رقم ' || v_order.order_number || ' وإعادة إرسال الإثبات.',
      'order',
      v_order.id
    );
  ELSE
    RAISE EXCEPTION 'Invalid decision';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (
    v_uid,
    v_role,
    'review_transfer_' || p_decision,
    'transfer_proof',
    v_proof.id::text,
    jsonb_build_object('order_id', v_order.id, 'reason', p_rejection_reason)
  );

  RETURN v_proof;
END;
$$;

-- 4) Manual order status changes from AdminOrdersPage:
--    - Cancelling unpaid order releases reserved_quantity ONLY if stock_reserved = true.
--    - Confirming/paying an unpaid order directly deducts stock_quantity atomically.
--    - Cancelling a paid/confirmed order restores stock_quantity.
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
        WHEN 'ready_for_pickup' THEN 'طلبكِ جاهز للاستلام الآن'
        WHEN 'completed' THEN 'تم تسليم طلبكِ بنجاح'
        WHEN 'cancelled' THEN 'تم إلغاء الطلب'
        ELSE 'تحديث حالة الطلب'
      END,
      CASE p_new_status
        WHEN 'preparing' THEN 'الطلب رقم ' || v_order.order_number || ' مؤكد وجاري تجهيزه لكِ في PICASSO.'
        WHEN 'ready_for_pickup' THEN 'الطلب رقم ' || v_order.order_number || ' جاهز للاستلام الآن من متجر PICASSO.'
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

-- 5) Delete order: release reserved_quantity ONLY if stock_reserved = true.
CREATE OR REPLACE FUNCTION public.admin_delete_order(
  p_order_id uuid,
  p_restore_stock boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders;
  v_item record;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_order.status IN ('awaiting_transfer_proof', 'transfer_under_review', 'payment_rejected') THEN
    IF v_order.stock_reserved THEN
      FOR v_item IN SELECT variant_id, quantity FROM public.order_items WHERE order_id = v_order.id
      LOOP
        IF v_item.variant_id IS NOT NULL THEN
          UPDATE public.product_variants
          SET reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
          WHERE id = v_item.variant_id;
        END IF;
      END LOOP;
    END IF;
  ELSIF p_restore_stock AND v_order.status IN ('payment_confirmed', 'preparing', 'ready_for_pickup', 'completed') THEN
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
          'إرجاع للمخزون بعد حذف الفاتورة/الطلب ' || v_order.order_number
        );
      END IF;
    END LOOP;
  END IF;

  DELETE FROM public.orders WHERE id = p_order_id;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (
    v_uid, 'manager', 'delete_order', 'order', p_order_id::text,
    jsonb_build_object('order_number', v_order.order_number, 'total_amount', v_order.total_amount, 'restore_stock', p_restore_stock)
  );
END;
$$;
