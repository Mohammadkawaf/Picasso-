-- =====================================================================
-- PICASSO – بيكاسو | Complete Supabase PostgreSQL Schema, RPCs & RLS
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- 1. ENUM TYPES
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'admin_role_enum') THEN
    CREATE TYPE public.admin_role_enum AS ENUM ('manager', 'supervisor');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'category_group_enum') THEN
    CREATE TYPE public.category_group_enum AS ENUM ('shoes', 'bags');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status_enum') THEN
    CREATE TYPE public.order_status_enum AS ENUM (
      'awaiting_transfer_proof', -- انتظار إثبات التحويل
      'transfer_under_review',   -- إثبات التحويل قيد المراجعة
      'payment_confirmed',       -- تم تأكيد الدفع
      'preparing',               -- تم تجهيز الطلب
      'ready_for_pickup',        -- جاهز للاستلام
      'completed',               -- مكتمل
      'payment_rejected',        -- مرفوض إثبات التحويل
      'cancelled'                -- ملغي
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'reservation_status_enum') THEN
    CREATE TYPE public.reservation_status_enum AS ENUM (
      'active',           -- محجوز مجاناً لمدة 24 ساعة
      'ready_for_pickup', -- جاهز للاستلام
      'completed',        -- مكتمل
      'expired',          -- منتهي المهلة (24 ساعة)
      'cancelled'         -- ملغي
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'transfer_proof_status_enum') THEN
    CREATE TYPE public.transfer_proof_status_enum AS ENUM (
      'pending_review',
      'approved',
      'rejected'
    );
  END IF;
END
$$;

-- ---------------------------------------------------------------------
-- 2. TRIGGER HELPERS
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------
-- 3. CORE TABLES
-- ---------------------------------------------------------------------

-- (1) المستخدمون والملفات الشخصية
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT 'حلب',
  address text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- (2) المديرون والمشرفون والصلاحيات
CREATE TABLE IF NOT EXISTS public.staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  role public.admin_role_enum NOT NULL DEFAULT 'supervisor',
  is_active boolean NOT NULL DEFAULT true,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_active_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_staff_updated_at ON public.staff_members;
CREATE TRIGGER trg_staff_updated_at
  BEFORE UPDATE ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- (3) تصنيفات المنتجات
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  group_type public.category_group_enum NOT NULL,
  group_label text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- (4) المنتجات
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL UNIQUE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price bigint NOT NULL CHECK (price > 0),
  old_price bigint CHECK (old_price IS NULL OR old_price >= price),
  material text NOT NULL DEFAULT '',
  is_new boolean NOT NULL DEFAULT false,
  is_best_seller boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- (5) صور المنتجات
CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path text NOT NULL DEFAULT '',
  public_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- (6أ) ألوان المنتج
CREATE TABLE IF NOT EXISTS public.product_colors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name text NOT NULL,
  hex text NOT NULL CHECK (hex ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (product_id, name)
);

-- (6ب) مقاسات المنتج
CREATE TABLE IF NOT EXISTS public.product_sizes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  size_label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (product_id, size_label)
);

-- (7) المخزون لكل لون ومقاس
CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color_id uuid NOT NULL REFERENCES public.product_colors(id) ON DELETE CASCADE,
  size_id uuid REFERENCES public.product_sizes(id) ON DELETE CASCADE,
  sku_variant text UNIQUE,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reserved_quantity integer NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_reserved_le_stock CHECK (reserved_quantity <= stock_quantity)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_product_variant_combo
  ON public.product_variants (
    product_id,
    color_id,
    COALESCE(size_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

DROP TRIGGER IF EXISTS trg_variants_updated_at ON public.product_variants;
CREATE TRIGGER trg_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- (8) المفضلة
CREATE TABLE IF NOT EXISTS public.favorites (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

-- (9) الحجوزات المجانية لمدة 24 ساعة
CREATE SEQUENCE IF NOT EXISTS public.reservation_number_seq START 1000;

CREATE TABLE IF NOT EXISTS public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_number text NOT NULL UNIQUE DEFAULT ('RES-' || nextval('public.reservation_number_seq')::text),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL,
  product_image_snapshot text NOT NULL DEFAULT '',
  unit_price_snapshot bigint NOT NULL CHECK (unit_price_snapshot > 0),
  color_name_snapshot text NOT NULL,
  size_snapshot text,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity = 1),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  pickup_address text NOT NULL DEFAULT 'حلب – سيف الدولة – جانب ملبوسات النملات',
  duration_hours integer NOT NULL DEFAULT 24 CHECK (duration_hours = 24),
  status public.reservation_status_enum NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  released_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_reservations_updated_at ON public.reservations;
CREATE TRIGGER trg_reservations_updated_at
  BEFORE UPDATE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- (10) الطلبات
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1050;

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE DEFAULT (
    'PIC-' || EXTRACT(YEAR FROM now())::int::text || '-' || nextval('public.order_number_seq')::text
  ),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reservation_id uuid UNIQUE REFERENCES public.reservations(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  city text NOT NULL,
  address text NOT NULL,
  notes text NOT NULL DEFAULT '',
  total_amount bigint NOT NULL CHECK (total_amount > 0),
  status public.order_status_enum NOT NULL DEFAULT 'awaiting_transfer_proof',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- (11) تفاصيل الطلبات (نسخة ثابتة)
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL,
  sku_snapshot text NOT NULL DEFAULT '',
  color_name_snapshot text NOT NULL,
  color_hex_snapshot text NOT NULL DEFAULT '',
  size_snapshot text,
  image_url_snapshot text NOT NULL DEFAULT '',
  unit_price_snapshot bigint NOT NULL CHECK (unit_price_snapshot > 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_total bigint GENERATED ALWAYS AS (unit_price_snapshot * quantity) STORED
);

-- (12) إثباتات تحويل شام كاش
CREATE TABLE IF NOT EXISTS public.transfer_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_syp bigint NOT NULL CHECK (amount_syp > 0),
  receipt_storage_path text,
  sender_name text,
  sender_phone text,
  transaction_ref text,
  status public.transfer_proof_status_enum NOT NULL DEFAULT 'pending_review',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  CONSTRAINT chk_transfer_proof_requirements CHECK (
    (receipt_storage_path IS NOT NULL AND char_length(trim(receipt_storage_path)) > 0)
    OR (
      sender_name IS NOT NULL AND char_length(trim(sender_name)) > 0
      AND sender_phone IS NOT NULL AND char_length(trim(sender_phone)) > 0
    )
  )
);

-- (13) إعدادات المتجر وحساب شام كاش (فارغ افتراضياً بدون بيانات وهمية)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name text NOT NULL DEFAULT 'PICASSO – بيكاسو',
  official_pickup_address text NOT NULL DEFAULT 'حلب – سيف الدولة – جانب ملبوسات النملات',
  reservation_duration_hours integer NOT NULL DEFAULT 24 CHECK (reservation_duration_hours = 24),
  shamcash_account_holder text NOT NULL DEFAULT '',
  shamcash_account_number text NOT NULL DEFAULT '',
  shamcash_qr_storage_path text,
  shamcash_qr_public_url text,
  shamcash_welcome_message text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- (14) الإشعارات
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  target_staff_role public.admin_role_enum,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  reference_type text,
  reference_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- (15) سجل العمليات الإدارية
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role public.admin_role_enum,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 4. INDEXES
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_variants_product ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_reservations_active_exp ON public.reservations(expires_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_reservations_user ON public.reservations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfer_proofs_order ON public.transfer_proofs(order_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(recipient_user_id, is_read, created_at DESC);

-- ---------------------------------------------------------------------
-- 5. SECURITY HELPERS & USER PROFILE SYNC
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS public.admin_role_enum
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.staff_members
  WHERE user_id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members
    WHERE user_id = auth.uid() AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members
    WHERE user_id = auth.uid() AND is_active = true AND role = 'manager'
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
      'عميلة بيكاسو'
    ),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;

  -- Link pre-registered staff invite by email if present
  IF NEW.email IS NOT NULL AND char_length(trim(NEW.email)) > 0 THEN
    UPDATE public.staff_members
    SET user_id = NEW.id
    WHERE lower(email) = lower(NEW.email) AND user_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.protect_last_manager()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  remaining_managers integer;
BEGIN
  IF (OLD.role = 'manager' AND OLD.is_active = true) AND
     (TG_OP = 'DELETE' OR NEW.role <> 'manager' OR NEW.is_active = false) THEN
    SELECT count(*) INTO remaining_managers
    FROM public.staff_members
    WHERE role = 'manager' AND is_active = true AND id <> OLD.id;

    IF remaining_managers = 0 THEN
      RAISE EXCEPTION 'Cannot remove or deactivate the last active manager';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_last_manager ON public.staff_members;
CREATE TRIGGER trg_protect_last_manager
  BEFORE UPDATE OR DELETE ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_manager();

-- ---------------------------------------------------------------------
-- 6. ATOMIC RPC FUNCTIONS
-- ---------------------------------------------------------------------

-- إنشاء حجز مجاني لمدة 24 ساعة بتوقيت قاعدة البيانات
CREATE OR REPLACE FUNCTION public.create_free_reservation(
  p_variant_id uuid,
  p_customer_name text,
  p_customer_phone text
)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_variant record;
  v_pickup text;
  v_img text;
  v_res public.reservations;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (v_uid, COALESCE(NULLIF(trim(p_customer_name), ''), 'عميلة بيكاسو'), '', COALESCE(trim(p_customer_phone), ''))
  ON CONFLICT (id) DO NOTHING;

  IF char_length(trim(p_customer_name)) < 2 OR char_length(trim(p_customer_phone)) < 6 THEN
    RAISE EXCEPTION 'Customer name and phone are required';
  END IF;

  SELECT
    pv.id AS variant_id,
    pv.stock_quantity,
    pv.reserved_quantity,
    pv.is_active AS variant_active,
    p.id AS product_id,
    p.name AS product_name,
    p.price AS product_price,
    p.is_active AS product_active,
    pc.name AS color_name,
    ps.size_label
  INTO v_variant
  FROM public.product_variants pv
  JOIN public.products p ON p.id = pv.product_id
  JOIN public.product_colors pc ON pc.id = pv.color_id
  LEFT JOIN public.product_sizes ps ON ps.id = pv.size_id
  WHERE pv.id = p_variant_id
  FOR UPDATE OF pv;

  IF NOT FOUND OR NOT v_variant.variant_active OR NOT v_variant.product_active THEN
    RAISE EXCEPTION 'Product variant is not available';
  END IF;

  IF (v_variant.stock_quantity - v_variant.reserved_quantity) < 1 THEN
    RAISE EXCEPTION 'Selected variant is out of stock';
  END IF;

  UPDATE public.product_variants
  SET reserved_quantity = reserved_quantity + 1
  WHERE id = p_variant_id;

  SELECT COALESCE(
    (SELECT public_url FROM public.product_images WHERE product_id = v_variant.product_id ORDER BY is_primary DESC, sort_order ASC LIMIT 1),
    ''
  ) INTO v_img;

  SELECT official_pickup_address INTO v_pickup FROM public.store_settings WHERE id = 1;

  INSERT INTO public.reservations (
    user_id, product_id, variant_id,
    product_name_snapshot, product_image_snapshot, unit_price_snapshot,
    color_name_snapshot, size_snapshot, quantity,
    customer_name, customer_phone, pickup_address,
    duration_hours, status, created_at, expires_at
  )
  VALUES (
    v_uid, v_variant.product_id, v_variant.variant_id,
    v_variant.product_name, v_img, v_variant.product_price,
    v_variant.color_name, v_variant.size_label, 1,
    trim(p_customer_name), trim(p_customer_phone),
    COALESCE(v_pickup, 'حلب – سيف الدولة – جانب ملبوسات النملات'),
    24, 'active', now(), now() + interval '24 hours'
  )
  RETURNING * INTO v_res;

  RETURN v_res;
END;
$$;

-- إلغاء حجز وتحرير الكمية
CREATE OR REPLACE FUNCTION public.cancel_reservation(p_reservation_id uuid)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_res public.reservations;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reservation not found';
  END IF;

  IF v_res.user_id <> v_uid AND NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF v_res.status NOT IN ('active', 'ready_for_pickup') THEN
    RAISE EXCEPTION 'Reservation cannot be cancelled in current status';
  END IF;

  IF v_res.variant_id IS NOT NULL THEN
    UPDATE public.product_variants
    SET reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity)
    WHERE id = v_res.variant_id;
  END IF;

  UPDATE public.reservations
  SET status = 'cancelled', released_at = now()
  WHERE id = p_reservation_id
  RETURNING * INTO v_res;

  RETURN v_res;
END;
$$;

-- تحرير الحجوزات المنتهية بعد 24 ساعة بتوقيت الخادم
CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_count integer := 0;
BEGIN
  FOR v_row IN
    SELECT id, variant_id, quantity, user_id, reservation_number
    FROM public.reservations
    WHERE status = 'active' AND expires_at <= now()
    FOR UPDATE SKIP LOCKED
  LOOP
    IF v_row.variant_id IS NOT NULL THEN
      UPDATE public.product_variants
      SET reserved_quantity = GREATEST(0, reserved_quantity - v_row.quantity)
      WHERE id = v_row.variant_id;
    END IF;

    UPDATE public.reservations
    SET status = 'expired', released_at = now()
    WHERE id = v_row.id;

    INSERT INTO public.notifications (recipient_user_id, type, title, body, reference_type, reference_id)
    VALUES (
      v_row.user_id,
      'reservation_expired',
      'انتهت مهلة الحجز المجاني',
      'انتهت مهلة الـ 24 ساعة للحجز رقم ' || v_row.reservation_number || ' وتم تحرير القطعة.',
      'reservation',
      v_row.id
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- إنشاء طلب مع Snapshot ثابت وحجز الكمية من المخزون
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
    user_id, reservation_id, customer_name, customer_phone, city, address, notes, total_amount, status
  )
  VALUES (
    v_uid, p_reservation_id, trim(p_customer_name), trim(p_customer_phone),
    trim(p_city), trim(p_address), COALESCE(trim(p_notes), ''), 1, 'awaiting_transfer_proof'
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

    IF p_reservation_id IS NOT NULL AND v_res.variant_id = v_variant.variant_id THEN
      UPDATE public.product_variants
      SET reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity)
      WHERE id = v_variant.variant_id;
      v_variant.reserved_quantity := GREATEST(0, v_variant.reserved_quantity - v_res.quantity);
    END IF;

    IF (v_variant.stock_quantity - v_variant.reserved_quantity) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_variant.product_name;
    END IF;

    UPDATE public.product_variants
    SET reserved_quantity = reserved_quantity + v_qty
    WHERE id = v_variant.variant_id;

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
    'تم إنشاء طلب جديد برقم ' || v_order.order_number || ' بقيمة ' || v_total::text || ' ل.س.',
    'order',
    v_order.id
  );

  RETURN v_order;
END;
$$;

-- إرسال إثبات التحويل عبر شام كاش
CREATE OR REPLACE FUNCTION public.submit_transfer_proof(
  p_order_id uuid,
  p_receipt_storage_path text DEFAULT NULL,
  p_sender_name text DEFAULT NULL,
  p_sender_phone text DEFAULT NULL,
  p_transaction_ref text DEFAULT NULL
)
RETURNS public.transfer_proofs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders;
  v_settings public.store_settings;
  v_proof public.transfer_proofs;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_settings FROM public.store_settings WHERE id = 1;
  IF char_length(trim(v_settings.shamcash_account_holder)) = 0
     OR char_length(trim(v_settings.shamcash_account_number)) = 0 THEN
    RAISE EXCEPTION 'ShamCash account is not configured';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.user_id <> v_uid THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_order.status NOT IN ('awaiting_transfer_proof', 'payment_rejected') THEN
    RAISE EXCEPTION 'Order is not accepting transfer proof';
  END IF;

  INSERT INTO public.transfer_proofs (
    order_id, user_id, amount_syp,
    receipt_storage_path, sender_name, sender_phone, transaction_ref, status
  )
  VALUES (
    v_order.id, v_uid, v_order.total_amount,
    NULLIF(trim(COALESCE(p_receipt_storage_path, '')), ''),
    NULLIF(trim(COALESCE(p_sender_name, '')), ''),
    NULLIF(trim(COALESCE(p_sender_phone, '')), ''),
    NULLIF(trim(COALESCE(p_transaction_ref, '')), ''),
    'pending_review'
  )
  RETURNING * INTO v_proof;

  UPDATE public.orders SET status = 'transfer_under_review' WHERE id = v_order.id;

  INSERT INTO public.notifications (target_staff_role, type, title, body, reference_type, reference_id)
  VALUES (
    'supervisor',
    'transfer_submitted',
    'إثبات تحويل جديد بانتظار المراجعة',
    'أُرسل إثبات تحويل للطلب رقم ' || v_order.order_number,
    'order',
    v_order.id
  );

  RETURN v_proof;
END;
$$;

-- مراجعة إثبات التحويل يدوياً (مدير أو مشرف)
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

    FOR v_item IN SELECT variant_id, quantity FROM public.order_items WHERE order_id = v_order.id
    LOOP
      IF v_item.variant_id IS NOT NULL THEN
        UPDATE public.product_variants
        SET
          stock_quantity = GREATEST(0, stock_quantity - v_item.quantity),
          reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
        WHERE id = v_item.variant_id;
      END IF;
    END LOOP;

    UPDATE public.orders SET status = 'payment_confirmed' WHERE id = v_order.id;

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

-- تحديث حالة الطلب من الإدارة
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
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  v_old_status := v_order.status;

  IF p_new_status = 'cancelled' AND v_old_status IN ('awaiting_transfer_proof', 'transfer_under_review', 'payment_rejected') THEN
    FOR v_item IN SELECT variant_id, quantity FROM public.order_items WHERE order_id = v_order.id
    LOOP
      IF v_item.variant_id IS NOT NULL THEN
        UPDATE public.product_variants
        SET reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
        WHERE id = v_item.variant_id;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET status = p_new_status
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data, new_data)
  VALUES (
    v_uid, v_role, 'update_order_status', 'order', v_order.id::text,
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', p_new_status)
  );

  RETURN v_order;
END;
$$;

-- تحديث حالة الحجز من الإدارة
CREATE OR REPLACE FUNCTION public.update_reservation_workflow_status(
  p_reservation_id uuid,
  p_new_status public.reservation_status_enum
)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_res public.reservations;
  v_old_status public.reservation_status_enum;
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reservation not found';
  END IF;

  v_old_status := v_res.status;

  IF p_new_status IN ('cancelled', 'expired') AND v_old_status IN ('active', 'ready_for_pickup') AND v_res.variant_id IS NOT NULL THEN
    UPDATE public.product_variants
    SET reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity)
    WHERE id = v_res.variant_id;
  ELSIF p_new_status = 'completed' AND v_old_status IN ('active', 'ready_for_pickup') AND v_res.variant_id IS NOT NULL THEN
    UPDATE public.product_variants
    SET
      stock_quantity = GREATEST(0, stock_quantity - v_res.quantity),
      reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity)
    WHERE id = v_res.variant_id;
  END IF;

  UPDATE public.reservations
  SET
    status = p_new_status,
    released_at = CASE WHEN p_new_status IN ('cancelled', 'expired', 'completed') THEN now() ELSE released_at END
  WHERE id = p_reservation_id
  RETURNING * INTO v_res;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data, new_data)
  VALUES (
    v_uid, v_role, 'update_reservation_status', 'reservation', v_res.id::text,
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', p_new_status)
  );

  RETURN v_res;
END;
$$;

-- إضافة منتج كامل من لوحة المدير العام (منتج + صور + ألوان + مقاسات + مخزون)
CREATE OR REPLACE FUNCTION public.admin_create_product_with_variants(
  p_sku text,
  p_category_id uuid,
  p_name text,
  p_description text,
  p_price bigint,
  p_image_url text,
  p_image_storage_path text,
  p_color_name text,
  p_color_hex text,
  p_sizes text[],
  p_total_stock integer
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_product public.products;
  v_color_id uuid;
  v_size_id uuid;
  v_size text;
  v_idx integer := 0;
  v_per_size_stock integer;
  v_remainder integer;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  INSERT INTO public.products (sku, category_id, name, description, price, is_new, is_active)
  VALUES (trim(p_sku), p_category_id, trim(p_name), COALESCE(trim(p_description), ''), p_price, true, true)
  RETURNING * INTO v_product;

  INSERT INTO public.product_images (product_id, storage_path, public_url, sort_order, is_primary)
  VALUES (v_product.id, COALESCE(p_image_storage_path, ''), p_image_url, 0, true);

  INSERT INTO public.product_colors (product_id, name, hex, sort_order)
  VALUES (v_product.id, COALESCE(NULLIF(trim(p_color_name), ''), 'أسود ملكي'), COALESCE(NULLIF(trim(p_color_hex), ''), '#141416'), 0)
  RETURNING id INTO v_color_id;

  IF p_sizes IS NOT NULL AND array_length(p_sizes, 1) > 0 THEN
    v_per_size_stock := GREATEST(0, p_total_stock) / array_length(p_sizes, 1);
    v_remainder := GREATEST(0, p_total_stock) % array_length(p_sizes, 1);

    FOREACH v_size IN ARRAY p_sizes
    LOOP
      INSERT INTO public.product_sizes (product_id, size_label, sort_order)
      VALUES (v_product.id, v_size, v_idx)
      RETURNING id INTO v_size_id;

      INSERT INTO public.product_variants (product_id, color_id, size_id, sku_variant, stock_quantity)
      VALUES (
        v_product.id,
        v_color_id,
        v_size_id,
        v_product.sku || '-' || v_size,
        v_per_size_stock + CASE WHEN v_idx < v_remainder THEN 1 ELSE 0 END
      );
      v_idx := v_idx + 1;
    END LOOP;
  ELSE
    INSERT INTO public.product_variants (product_id, color_id, size_id, sku_variant, stock_quantity)
    VALUES (v_product.id, v_color_id, NULL, v_product.sku || '-STD', GREATEST(0, p_total_stock));
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'create_product', 'product', v_product.id::text, jsonb_build_object('sku', v_product.sku, 'name', v_product.name));

  RETURN v_product;
END;
$$;

-- تعديل مخزون منتج سريعاً من جدول المخزون (للمدير العام)
CREATE OR REPLACE FUNCTION public.admin_adjust_product_stock(
  p_product_id uuid,
  p_delta integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_variant record;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  SELECT * INTO v_variant
  FROM public.product_variants
  WHERE product_id = p_product_id
  ORDER BY (stock_quantity - reserved_quantity) DESC, id ASC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No variant found for product';
  END IF;

  UPDATE public.product_variants
  SET stock_quantity = GREATEST(reserved_quantity, stock_quantity + p_delta)
  WHERE id = v_variant.id;
END;
$$;

-- توقيت الخادم الرسمي لحساب انتهاء الحجز (24 ساعة) ومنع التلاعب بساعة الجهاز
CREATE OR REPLACE FUNCTION public.get_server_now()
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT now();
$$;

GRANT EXECUTE ON FUNCTION public.get_server_now() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO anon, authenticated;

-- تعديل منتج من لوحة المدير العام
CREATE OR REPLACE FUNCTION public.admin_update_product(
  p_product_id uuid,
  p_category_id uuid,
  p_name text,
  p_description text,
  p_price bigint,
  p_old_price bigint DEFAULT NULL,
  p_material text DEFAULT NULL,
  p_image_url text DEFAULT NULL,
  p_image_storage_path text DEFAULT NULL
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_product public.products;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  UPDATE public.products
  SET
    category_id = COALESCE(p_category_id, category_id),
    name = COALESCE(NULLIF(trim(p_name), ''), name),
    description = COALESCE(trim(p_description), description),
    price = COALESCE(p_price, price),
    old_price = p_old_price,
    material = COALESCE(trim(p_material), material)
  WHERE id = p_product_id
  RETURNING * INTO v_product;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  IF p_image_url IS NOT NULL AND char_length(trim(p_image_url)) > 0 THEN
    UPDATE public.product_images
    SET
      public_url = trim(p_image_url),
      storage_path = COALESCE(p_image_storage_path, storage_path)
    WHERE product_id = p_product_id AND is_primary = true;
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'update_product', 'product', v_product.id::text, jsonb_build_object('name', v_product.name, 'price', v_product.price));

  RETURN v_product;
END;
$$;

-- ---------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ---------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_colors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_sizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "profiles_select_own_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_own_or_staff" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_active_staff());

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Staff (المدير فقط يدير الطاقم؛ المشرف يقرأ ملفه فقط ولا يرى حسابات المديرين)
DROP POLICY IF EXISTS "staff_select_self_or_manager" ON public.staff_members;
CREATE POLICY "staff_select_self_or_manager" ON public.staff_members
  FOR SELECT USING (auth.uid() = user_id OR public.is_manager());

DROP POLICY IF EXISTS "staff_insert_manager_only" ON public.staff_members;
CREATE POLICY "staff_insert_manager_only" ON public.staff_members
  FOR INSERT WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "staff_update_manager_only" ON public.staff_members;
CREATE POLICY "staff_update_manager_only" ON public.staff_members
  FOR UPDATE USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "staff_delete_manager_only" ON public.staff_members;
CREATE POLICY "staff_delete_manager_only" ON public.staff_members
  FOR DELETE USING (public.is_manager());

-- الكتالوج (قراءة للجميع، تعديل للمدير العام فقط)
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (is_active = true OR public.is_active_staff());

DROP POLICY IF EXISTS "categories_manager_write" ON public.categories;
CREATE POLICY "categories_manager_write" ON public.categories
  FOR ALL USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT USING (is_active = true OR public.is_active_staff());

DROP POLICY IF EXISTS "products_manager_write" ON public.products;
CREATE POLICY "products_manager_write" ON public.products
  FOR ALL USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "product_images_public_read" ON public.product_images;
CREATE POLICY "product_images_public_read" ON public.product_images
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "product_images_manager_write" ON public.product_images;
CREATE POLICY "product_images_manager_write" ON public.product_images
  FOR ALL USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "product_colors_public_read" ON public.product_colors;
CREATE POLICY "product_colors_public_read" ON public.product_colors
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "product_colors_manager_write" ON public.product_colors;
CREATE POLICY "product_colors_manager_write" ON public.product_colors
  FOR ALL USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "product_sizes_public_read" ON public.product_sizes;
CREATE POLICY "product_sizes_public_read" ON public.product_sizes
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "product_sizes_manager_write" ON public.product_sizes;
CREATE POLICY "product_sizes_manager_write" ON public.product_sizes
  FOR ALL USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "product_variants_public_read" ON public.product_variants;
CREATE POLICY "product_variants_public_read" ON public.product_variants
  FOR SELECT USING (is_active = true OR public.is_active_staff());

DROP POLICY IF EXISTS "product_variants_manager_write" ON public.product_variants;
CREATE POLICY "product_variants_manager_write" ON public.product_variants
  FOR ALL USING (public.is_manager()) WITH CHECK (public.is_manager());

-- Favorites
DROP POLICY IF EXISTS "favorites_own_all" ON public.favorites;
CREATE POLICY "favorites_own_all" ON public.favorites
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Orders & Items
DROP POLICY IF EXISTS "orders_select_own_or_staff" ON public.orders;
CREATE POLICY "orders_select_own_or_staff" ON public.orders
  FOR SELECT USING (auth.uid() = user_id OR public.is_active_staff());

DROP POLICY IF EXISTS "order_items_select_own_or_staff" ON public.order_items;
CREATE POLICY "order_items_select_own_or_staff" ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_active_staff())
    )
  );

-- Reservations
DROP POLICY IF EXISTS "reservations_select_own_or_staff" ON public.reservations;
CREATE POLICY "reservations_select_own_or_staff" ON public.reservations
  FOR SELECT USING (auth.uid() = user_id OR public.is_active_staff());

-- Transfer Proofs
DROP POLICY IF EXISTS "transfer_proofs_select_own_or_staff" ON public.transfer_proofs;
CREATE POLICY "transfer_proofs_select_own_or_staff" ON public.transfer_proofs
  FOR SELECT USING (auth.uid() = user_id OR public.is_active_staff());

-- Store Settings
DROP POLICY IF EXISTS "store_settings_read_public" ON public.store_settings;
CREATE POLICY "store_settings_read_public" ON public.store_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "store_settings_update_manager_only" ON public.store_settings;
CREATE POLICY "store_settings_update_manager_only" ON public.store_settings
  FOR UPDATE USING (public.is_manager()) WITH CHECK (public.is_manager());

-- Notifications
DROP POLICY IF EXISTS "notifications_select_target" ON public.notifications;
CREATE POLICY "notifications_select_target" ON public.notifications
  FOR SELECT USING (
    recipient_user_id = auth.uid()
    OR (target_staff_role IS NOT NULL AND public.is_active_staff())
  );

DROP POLICY IF EXISTS "notifications_mark_read_own" ON public.notifications;
CREATE POLICY "notifications_mark_read_own" ON public.notifications
  FOR UPDATE USING (
    recipient_user_id = auth.uid()
    OR (target_staff_role IS NOT NULL AND public.is_active_staff())
  )
  WITH CHECK (
    recipient_user_id = auth.uid()
    OR (target_staff_role IS NOT NULL AND public.is_active_staff())
  );

-- Audit Logs (قراءة للمدير العام فقط)
DROP POLICY IF EXISTS "audit_logs_manager_read_only" ON public.admin_audit_logs;
CREATE POLICY "audit_logs_manager_read_only" ON public.admin_audit_logs
  FOR SELECT USING (public.is_manager());

-- ---------------------------------------------------------------------
-- 8. SUPABASE STORAGE BUCKETS & POLICIES
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('product-images', 'product-images', true),
  ('store-assets', 'store-assets', true),
  ('transfer-receipts', 'transfer-receipts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "product_images_public_view" ON storage.objects;
CREATE POLICY "product_images_public_view" ON storage.objects
  FOR SELECT USING (bucket_id IN ('product-images', 'store-assets'));

DROP POLICY IF EXISTS "product_images_manager_manage" ON storage.objects;
CREATE POLICY "product_images_manager_manage" ON storage.objects
  FOR ALL USING (bucket_id IN ('product-images', 'store-assets') AND public.is_manager())
  WITH CHECK (bucket_id IN ('product-images', 'store-assets') AND public.is_manager());

DROP POLICY IF EXISTS "transfer_receipts_owner_upload" ON storage.objects;
CREATE POLICY "transfer_receipts_owner_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'transfer-receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "transfer_receipts_private_read" ON storage.objects;
CREATE POLICY "transfer_receipts_private_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'transfer-receipts'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_active_staff()
    )
  );
