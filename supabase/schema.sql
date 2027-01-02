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
  preferred_size text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT 'حلب',
  address text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferred_size text NOT NULL DEFAULT '';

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

-- (5أ) ألوان المنتج
CREATE TABLE IF NOT EXISTS public.product_colors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name text NOT NULL,
  hex text NOT NULL CHECK (hex ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (product_id, name)
);

-- (5ب) صور المنتجات
CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color_id uuid REFERENCES public.product_colors(id) ON DELETE SET NULL,
  storage_path text NOT NULL DEFAULT '',
  public_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.product_images
  ADD COLUMN IF NOT EXISTS color_id uuid;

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
  channel text NOT NULL DEFAULT 'online' CHECK (channel IN ('online', 'in_store')),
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

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'online';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS stock_reserved boolean NOT NULL DEFAULT false;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_method text NOT NULL DEFAULT 'pickup';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_fee_syp bigint NOT NULL DEFAULT 0;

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
  contact_phone text NOT NULL DEFAULT '+963 11 334 8900',
  contact_email text NOT NULL DEFAULT 'concierge@picasso-sy.com',
  whatsapp_number text NOT NULL DEFAULT '',
  store_latitude double precision,
  store_longitude double precision,
  shamcash_account_holder text NOT NULL DEFAULT '',
  shamcash_account_number text NOT NULL DEFAULT '',
  shamcash_qr_storage_path text,
  shamcash_qr_public_url text,
  shamcash_welcome_message text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS contact_phone text NOT NULL DEFAULT '+963 11 334 8900';
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS contact_email text NOT NULL DEFAULT 'concierge@picasso-sy.com';
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS whatsapp_number text NOT NULL DEFAULT '';
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS store_latitude double precision;
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS store_longitude double precision;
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

-- (16) تنبيهات توفر المقاسات والمنتجات (نبهيني عند التوفر)
CREATE TABLE IF NOT EXISTS public.stock_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color_id uuid REFERENCES public.product_colors(id) ON DELETE SET NULL,
  size_label text NOT NULL DEFAULT '',
  contact_phone text NOT NULL,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- (17) دفتر حركات المخزون الفعلي (سجل أسباب تغيّر الكمية)
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  movement_type text NOT NULL CHECK (
    movement_type IN (
      'online_order_confirmed',
      'in_store_sale',
      'restock',
      'adjustment',
      'reservation_hold',
      'reservation_release',
      'initial_stock'
    )
  ),
  quantity_delta integer NOT NULL,
  unit_price_syp bigint NOT NULL DEFAULT 0,
  product_name_snapshot text NOT NULL DEFAULT '',
  variant_label_snapshot text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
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
CREATE INDEX IF NOT EXISTS idx_stock_alerts_product ON public.stock_alerts(product_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_created ON public.inventory_movements(created_at DESC);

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
  INSERT INTO public.profiles (id, full_name, email, phone, preferred_size)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
      'عميلة بيكاسو'
    ),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'preferred_size', '')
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

  INSERT INTO public.notifications (target_staff_role, type, title, body, reference_type, reference_id)
  VALUES (
    'supervisor',
    'new_reservation',
    'حجز مجاني جديد (24 ساعة)',
    'حجز رقم ' || v_res.reservation_number || ' للمنتج "' || v_variant.product_name || '" (' || v_variant.color_name || COALESCE(' · نمرة ' || v_variant.size_label, '') || ') باسم ' || trim(p_customer_name) || '.',
    'reservation',
    v_res.id
  );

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

-- إنشاء طلب مع Snapshot ثابت والتحقق من التوصيل/الأجرة من السيرفر دون خصم المخزون قبل تأكيد الدفع
DROP FUNCTION IF EXISTS public.create_order_with_snapshot(text, text, text, text, text, jsonb, uuid);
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
  VALUES (v_uid, COALESCE(NULLIF(trim(p_customer_name), ''), 'عميلة بيكاسو'), '', COALESCE(trim(p_customer_phone), ''), COALESCE(NULLIF(trim(p_city), ''), 'حلب'), COALESCE(trim(p_address), ''))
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

    IF p_reservation_id IS NOT NULL AND v_res.variant_id = v_variant.variant_id THEN
      UPDATE public.product_variants
      SET reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity)
      WHERE id = v_variant.variant_id;
      v_variant.reserved_quantity := GREATEST(0, v_variant.reserved_quantity - v_res.quantity);
    END IF;

    IF (v_variant.stock_quantity - v_variant.reserved_quantity) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_variant.product_name;
    END IF;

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

    UPDATE public.orders SET status = 'payment_confirmed', stock_reserved = false WHERE id = v_order.id;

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

  IF p_new_status IS DISTINCT FROM v_old_status AND p_new_status IN ('ready_for_pickup', 'completed', 'cancelled', 'expired') THEN
    INSERT INTO public.notifications (recipient_user_id, type, title, body, reference_type, reference_id)
    VALUES (
      v_res.user_id,
      'reservation_status_' || p_new_status::text,
      CASE p_new_status
        WHEN 'ready_for_pickup' THEN 'حجزكِ جاهز للاستلام في المتجر'
        WHEN 'completed' THEN 'تم إتمام استلام حجزكِ'
        WHEN 'cancelled' THEN 'تم إلغاء الحجز'
        WHEN 'expired' THEN 'انتهت مهلة الحجز المجاني'
        ELSE 'تحديث حالة الحجز'
      END,
      CASE p_new_status
        WHEN 'ready_for_pickup' THEN 'الحجز رقم ' || v_res.reservation_number || ' جاهز لكِ في متجر بيكاسو.'
        WHEN 'completed' THEN 'تم تسليم القطعة المحجوزة رقم ' || v_res.reservation_number || ' بنجاح.'
        WHEN 'cancelled' THEN 'تم إلغاء الحجز رقم ' || v_res.reservation_number || ' وإعادة القطعة للمخزون.'
        WHEN 'expired' THEN 'انتهت مهلة الـ 24 ساعة للحجز رقم ' || v_res.reservation_number || '.'
        ELSE 'تم تحديث حالة الحجز رقم ' || v_res.reservation_number || '.'
      END,
      'reservation',
      v_res.id
    );
  END IF;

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
  v_role public.admin_role_enum := public.current_staff_role();
  v_product public.products;
  v_color_id uuid;
  v_size_id uuid;
  v_size text;
  v_idx integer := 0;
  v_per_size_stock integer;
  v_remainder integer;
BEGIN
  IF v_role IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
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
  VALUES (v_uid, v_role, 'create_product', 'product', v_product.id::text, jsonb_build_object('sku', v_product.sku, 'name', v_product.name));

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
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Staff permission required';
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
  v_role public.admin_role_enum := public.current_staff_role();
  v_product public.products;
BEGIN
  IF v_role IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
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
  VALUES (v_uid, v_role, 'update_product', 'product', v_product.id::text, jsonb_build_object('name', v_product.name, 'price', v_product.price));

  RETURN v_product;
END;
$$;

-- ترقية مستخدم مسجل أو تعيين مشرف بالبريد الإلكتروني من لوحة المدير العام مباشرة
CREATE OR REPLACE FUNCTION public.admin_assign_staff_by_email(
  p_email text,
  p_role public.admin_role_enum DEFAULT 'supervisor',
  p_full_name text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS public.staff_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_email text := lower(trim(COALESCE(p_email, '')));
  v_target_user_id uuid;
  v_profile record;
  v_staff public.staff_members;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  IF char_length(v_clean_email) < 5 OR position('@' IN v_clean_email) = 0 THEN
    RAISE EXCEPTION 'Valid email is required';
  END IF;

  SELECT id, full_name, phone INTO v_profile
  FROM public.profiles
  WHERE lower(email) = v_clean_email
  LIMIT 1;

  v_target_user_id := v_profile.id;
  IF v_target_user_id IS NULL THEN
    SELECT id INTO v_target_user_id
    FROM auth.users
    WHERE lower(email) = v_clean_email
    LIMIT 1;
  END IF;

  INSERT INTO public.staff_members (
    user_id, full_name, email, phone, role, is_active, created_by
  )
  VALUES (
    v_target_user_id,
    COALESCE(NULLIF(trim(COALESCE(p_full_name, '')), ''), NULLIF(v_profile.full_name, ''), split_part(v_clean_email, '@', 1)),
    v_clean_email,
    COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), COALESCE(v_profile.phone, '')),
    p_role,
    true,
    v_uid
  )
  ON CONFLICT (email) DO UPDATE SET
    user_id = COALESCE(public.staff_members.user_id, EXCLUDED.user_id),
    full_name = CASE
      WHEN NULLIF(trim(COALESCE(p_full_name, '')), '') IS NOT NULL THEN trim(p_full_name)
      ELSE public.staff_members.full_name
    END,
    phone = CASE
      WHEN NULLIF(trim(COALESCE(p_phone, '')), '') IS NOT NULL THEN trim(p_phone)
      ELSE public.staff_members.phone
    END,
    role = p_role,
    is_active = true
  RETURNING * INTO v_staff;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (
    v_uid,
    'manager',
    'assign_staff',
    'staff',
    v_staff.id::text,
    jsonb_build_object('email', v_clean_email, 'role', p_role, 'linked', v_target_user_id IS NOT NULL)
  );

  RETURN v_staff;
END;
$$;

-- تعديل الدور الوظيفي لعضو إداري (مشرف <-> مدير عام)
CREATE OR REPLACE FUNCTION public.admin_update_staff_role(
  p_staff_id uuid,
  p_role public.admin_role_enum
)
RETURNS public.staff_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_staff public.staff_members;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  UPDATE public.staff_members
  SET role = p_role
  WHERE id = p_staff_id
  RETURNING * INTO v_staff;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Staff member not found';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'update_staff_role', 'staff', v_staff.id::text, jsonb_build_object('role', p_role));

  RETURN v_staff;
END;
$$;

-- تحديث كمية المخزون التفصيلية لمتغير محدد (لون + مقاس)
CREATE OR REPLACE FUNCTION public.admin_upsert_variant_stock(
  p_variant_id uuid,
  p_stock_quantity integer
)
RETURNS public.product_variants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_old_stock integer;
  v_new_stock integer;
  v_variant public.product_variants;
  v_meta record;
BEGIN
  IF v_role IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT pv.stock_quantity, p.name AS product_name, p.price, pc.name AS color_name, ps.size_label
  INTO v_meta
  FROM public.product_variants pv
  JOIN public.products p ON p.id = pv.product_id
  JOIN public.product_colors pc ON pc.id = pv.color_id
  LEFT JOIN public.product_sizes ps ON ps.id = pv.size_id
  WHERE pv.id = p_variant_id
  FOR UPDATE OF pv;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Variant not found';
  END IF;

  v_old_stock := v_meta.stock_quantity;

  UPDATE public.product_variants
  SET stock_quantity = GREATEST(reserved_quantity, GREATEST(0, p_stock_quantity))
  WHERE id = p_variant_id
  RETURNING * INTO v_variant;

  v_new_stock := v_variant.stock_quantity;
  IF v_new_stock <> v_old_stock THEN
    INSERT INTO public.inventory_movements (
      product_id, variant_id, actor_user_id, movement_type, quantity_delta,
      unit_price_syp, product_name_snapshot, variant_label_snapshot, note
    )
    VALUES (
      v_variant.product_id,
      v_variant.id,
      v_uid,
      CASE WHEN v_new_stock > v_old_stock THEN 'restock' ELSE 'adjustment' END,
      v_new_stock - v_old_stock,
      COALESCE(v_meta.price, 0),
      COALESCE(v_meta.product_name, ''),
      trim(COALESCE(v_meta.color_name, '') || COALESCE(' · ' || v_meta.size_label, '')),
      'تعديل يدوي من جرد المخزون (' || v_old_stock::text || ' → ' || v_new_stock::text || ')'
    );
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, v_role, 'update_variant_stock', 'product_variant', v_variant.id::text, jsonb_build_object('stock_quantity', v_variant.stock_quantity));

  RETURN v_variant;
END;
$$;

-- حفظ وتعديل مصفوفة النمر والكميات لكل لون دفعة واحدة داخل صفحة تعديل المنتج
CREATE OR REPLACE FUNCTION public.admin_save_product_variants(
  p_product_id uuid,
  p_entries jsonb DEFAULT '[]'::jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_product public.products;
  v_entry jsonb;
  v_color_id uuid;
  v_color_name text;
  v_clean_size text;
  v_size_id uuid;
  v_qty integer;
  v_sort integer;
  v_existing public.product_variants;
  v_updated public.product_variants;
  v_count integer := 0;
BEGIN
  IF v_role IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  FOR v_entry IN SELECT * FROM jsonb_array_elements(COALESCE(p_entries, '[]'::jsonb))
  LOOP
    v_color_id := NULLIF(trim(COALESCE(v_entry->>'color_id', '')), '')::uuid;
    IF v_color_id IS NULL THEN
      CONTINUE;
    END IF;

    SELECT name INTO v_color_name
    FROM public.product_colors
    WHERE id = v_color_id AND product_id = p_product_id;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    v_clean_size := NULLIF(trim(COALESCE(v_entry->>'size_label', '')), '');
    v_qty := GREATEST(0, COALESCE((v_entry->>'stock_quantity')::integer, 0));

    IF v_clean_size IS NOT NULL THEN
      v_sort := CASE
        WHEN v_clean_size ~ '^\d+$' THEN v_clean_size::integer
        ELSE 100
      END;
      INSERT INTO public.product_sizes (product_id, size_label, sort_order)
      VALUES (p_product_id, v_clean_size, v_sort)
      ON CONFLICT (product_id, size_label) DO NOTHING;

      SELECT id INTO v_size_id
      FROM public.product_sizes
      WHERE product_id = p_product_id AND size_label = v_clean_size
      LIMIT 1;
    ELSE
      v_size_id := NULL;
    END IF;

    SELECT * INTO v_existing
    FROM public.product_variants
    WHERE product_id = p_product_id
      AND color_id = v_color_id
      AND COALESCE(size_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(v_size_id, '00000000-0000-0000-0000-000000000000'::uuid)
    FOR UPDATE;

    IF FOUND THEN
      UPDATE public.product_variants
      SET
        stock_quantity = GREATEST(reserved_quantity, v_qty),
        is_active = true
      WHERE id = v_existing.id
      RETURNING * INTO v_updated;

      IF v_updated.stock_quantity <> v_existing.stock_quantity THEN
        INSERT INTO public.inventory_movements (
          product_id, variant_id, actor_user_id, movement_type, quantity_delta,
          unit_price_syp, product_name_snapshot, variant_label_snapshot, note
        )
        VALUES (
          p_product_id,
          v_updated.id,
          v_uid,
          CASE WHEN v_updated.stock_quantity > v_existing.stock_quantity THEN 'restock' ELSE 'adjustment' END,
          v_updated.stock_quantity - v_existing.stock_quantity,
          v_product.price,
          v_product.name,
          trim(v_color_name || COALESCE(' · ' || v_clean_size, '')),
          'تعديل النمر والمخزون من صفحة المنتج (' || v_existing.stock_quantity::text || ' → ' || v_updated.stock_quantity::text || ')'
        );
      END IF;
    ELSE
      INSERT INTO public.product_variants (
        product_id, color_id, size_id, sku_variant, stock_quantity, is_active
      )
      VALUES (
        p_product_id,
        v_color_id,
        v_size_id,
        v_product.sku || '-' || substr(v_color_id::text, 1, 4) || COALESCE('-' || v_clean_size, '-STD') || '-' || substr(gen_random_uuid()::text, 1, 4),
        v_qty,
        true
      )
      RETURNING * INTO v_updated;

      IF v_updated.stock_quantity > 0 THEN
        INSERT INTO public.inventory_movements (
          product_id, variant_id, actor_user_id, movement_type, quantity_delta,
          unit_price_syp, product_name_snapshot, variant_label_snapshot, note
        )
        VALUES (
          p_product_id,
          v_updated.id,
          v_uid,
          'restock',
          v_updated.stock_quantity,
          v_product.price,
          v_product.name,
          trim(v_color_name || COALESCE(' · ' || v_clean_size, '')),
          'إضافة مقاس/كمية جديدة من صفحة تعديل المنتج'
        );
      END IF;
    END IF;

    IF (v_updated.stock_quantity - v_updated.reserved_quantity) > 0 THEN
      INSERT INTO public.notifications (recipient_user_id, type, title, body, reference_type, reference_id)
      SELECT DISTINCT
        sa.user_id,
        'restock_alert',
        'توفّر المنتج المطلوب من جديد',
        'أصبح "' || v_product.name || '" متوفراً الآن بلون ' || v_color_name ||
          COALESCE(' ونمرة ' || v_clean_size, '') || '.',
        'product',
        p_product_id
      FROM public.stock_alerts sa
      WHERE sa.product_id = p_product_id
        AND sa.status = 'waiting'
        AND sa.user_id IS NOT NULL
        AND (sa.color_id IS NULL OR sa.color_id = v_color_id)
        AND (sa.size_label = '' OR sa.size_label = COALESCE(v_clean_size, ''));

      UPDATE public.stock_alerts sa
      SET status = 'notified'
      WHERE sa.product_id = p_product_id
        AND sa.status = 'waiting'
        AND (sa.color_id IS NULL OR sa.color_id = v_color_id)
        AND (sa.size_label = '' OR sa.size_label = COALESCE(v_clean_size, ''));
    END IF;

    v_count := v_count + 1;
  END LOOP;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, v_role, 'save_product_variants', 'product', p_product_id::text, jsonb_build_object('updated_variants', v_count));

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_save_product_variants(uuid, jsonb) TO authenticated;

-- إضافة لون جديد لمنتج قائم مع ربط صورته وتوليد متغيرات المقاسات
CREATE OR REPLACE FUNCTION public.admin_add_product_color(
  p_product_id uuid,
  p_color_name text,
  p_color_hex text,
  p_image_url text DEFAULT NULL,
  p_image_storage_path text DEFAULT '',
  p_initial_stock integer DEFAULT 0
)
RETURNS public.product_colors
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_product public.products;
  v_color public.product_colors;
  v_size record;
  v_has_sizes boolean := false;
  v_safe_stock integer := GREATEST(0, COALESCE(p_initial_stock, 0));
BEGIN
  IF v_role IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  INSERT INTO public.product_colors (product_id, name, hex, sort_order)
  VALUES (
    p_product_id,
    trim(p_color_name),
    upper(trim(p_color_hex)),
    COALESCE((SELECT max(sort_order) + 1 FROM public.product_colors WHERE product_id = p_product_id), 0)
  )
  RETURNING * INTO v_color;

  IF p_image_url IS NOT NULL AND char_length(trim(p_image_url)) > 0 THEN
    INSERT INTO public.product_images (product_id, color_id, storage_path, public_url, sort_order, is_primary)
    VALUES (
      p_product_id,
      v_color.id,
      COALESCE(p_image_storage_path, ''),
      trim(p_image_url),
      COALESCE((SELECT max(sort_order) + 1 FROM public.product_images WHERE product_id = p_product_id), 1),
      false
    );
  END IF;

  FOR v_size IN
    SELECT id, size_label FROM public.product_sizes WHERE product_id = p_product_id ORDER BY sort_order ASC
  LOOP
    v_has_sizes := true;
    INSERT INTO public.product_variants (product_id, color_id, size_id, sku_variant, stock_quantity)
    VALUES (
      p_product_id,
      v_color.id,
      v_size.id,
      v_product.sku || '-' || substr(v_color.id::text, 1, 4) || '-' || v_size.size_label,
      v_safe_stock
    );
  END LOOP;

  IF NOT v_has_sizes THEN
    INSERT INTO public.product_variants (product_id, color_id, size_id, sku_variant, stock_quantity)
    VALUES (
      p_product_id,
      v_color.id,
      NULL,
      v_product.sku || '-' || substr(v_color.id::text, 1, 4) || '-STD',
      v_safe_stock
    );
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, v_role, 'add_product_color', 'product', p_product_id::text, jsonb_build_object('color', v_color.name, 'hex', v_color.hex));

  RETURN v_color;
END;
$$;

-- إضافة صورة إضافية للمنتج (مع ربط اختياري باللون)
CREATE OR REPLACE FUNCTION public.admin_add_product_image(
  p_product_id uuid,
  p_image_url text,
  p_storage_path text DEFAULT '',
  p_color_id uuid DEFAULT NULL,
  p_is_primary boolean DEFAULT false
)
RETURNS public.product_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_img public.product_images;
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  IF p_is_primary THEN
    UPDATE public.product_images SET is_primary = false WHERE product_id = p_product_id;
  END IF;

  INSERT INTO public.product_images (product_id, color_id, storage_path, public_url, sort_order, is_primary)
  VALUES (
    p_product_id,
    p_color_id,
    COALESCE(p_storage_path, ''),
    trim(p_image_url),
    COALESCE((SELECT max(sort_order) + 1 FROM public.product_images WHERE product_id = p_product_id), 0),
    p_is_primary
  )
  RETURNING * INTO v_img;

  RETURN v_img;
END;
$$;

-- حذف صورة من المنتج (مع الإبقاء على صورة واحدة على الأقل)
CREATE OR REPLACE FUNCTION public.admin_delete_product_image(p_image_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_img public.product_images;
  v_count integer;
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_img FROM public.product_images WHERE id = p_image_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT count(*) INTO v_count FROM public.product_images WHERE product_id = v_img.product_id;
  IF v_count <= 1 THEN
    RAISE EXCEPTION 'Product must keep at least one image';
  END IF;

  DELETE FROM public.product_images WHERE id = p_image_id;
END;
$$;

-- تعديل ربط الصورة باللون أو تعيينها كصورة رئيسية
CREATE OR REPLACE FUNCTION public.admin_update_product_image_meta(
  p_image_id uuid,
  p_color_id uuid DEFAULT NULL,
  p_is_primary boolean DEFAULT NULL
)
RETURNS public.product_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_img public.product_images;
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  SELECT * INTO v_img FROM public.product_images WHERE id = p_image_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product image not found';
  END IF;

  IF COALESCE(p_is_primary, false) THEN
    UPDATE public.product_images
    SET is_primary = false
    WHERE product_id = v_img.product_id AND id <> p_image_id;
  END IF;

  UPDATE public.product_images
  SET
    color_id = p_color_id,
    is_primary = COALESCE(p_is_primary, is_primary)
  WHERE id = p_image_id
  RETURNING * INTO v_img;

  RETURN v_img;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_add_product_color(uuid, text, text, text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_add_product_image(uuid, text, text, uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_product_image(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_product_image_meta(uuid, uuid, boolean) TO authenticated;


-- البحث الآمن عن بريد الحساب انطلاقاً من رقم الهاتف لتسجيل الدخول بالهاتف أو البريد
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean text := trim(COALESCE(p_identifier, ''));
  v_digits text := regexp_replace(v_clean, '\D', '', 'g');
  v_tail text;
  v_email text;
BEGIN
  IF position('@' IN v_clean) > 0 THEN
    RETURN lower(v_clean);
  END IF;

  IF char_length(v_digits) < 8 THEN
    RETURN NULL;
  END IF;

  v_tail := right(v_digits, 9);

  SELECT email INTO v_email
  FROM public.profiles
  WHERE char_length(regexp_replace(phone, '\D', '', 'g')) >= 8
    AND right(regexp_replace(phone, '\D', '', 'g'), 9) = v_tail
    AND char_length(trim(email)) > 0
  ORDER BY updated_at DESC
  LIMIT 1;

  RETURN lower(NULLIF(trim(COALESCE(v_email, '')), ''));
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO anon, authenticated;

-- تسجيل طلب تنبيه عند توفر مقاس أو منتج نافد (نبهيني عند التوفر)
CREATE OR REPLACE FUNCTION public.submit_stock_alert(
  p_product_id uuid,
  p_color_id uuid DEFAULT NULL,
  p_size_label text DEFAULT '',
  p_contact_phone text DEFAULT ''
)
RETURNS public.stock_alerts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_phone text := trim(COALESCE(p_contact_phone, ''));
  v_product_name text;
  v_alert public.stock_alerts;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF char_length(v_phone) < 7 THEN
    RAISE EXCEPTION 'Valid phone number is required';
  END IF;

  SELECT name INTO v_product_name FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  INSERT INTO public.stock_alerts (user_id, product_id, color_id, size_label, contact_phone, status)
  VALUES (v_uid, p_product_id, p_color_id, COALESCE(trim(p_size_label), ''), v_phone, 'waiting')
  RETURNING * INTO v_alert;

  INSERT INTO public.notifications (target_staff_role, type, title, body, reference_type, reference_id)
  VALUES (
    'supervisor',
    'stock_alert',
    'طلب تنبيه توفر منتج',
    'عميلة طلبت تنبيهها عند توفر "' || v_product_name || '"' ||
      CASE WHEN char_length(trim(COALESCE(p_size_label, ''))) > 0 THEN ' (مقاس ' || trim(p_size_label) || ')' ELSE '' END,
    'product',
    p_product_id
  );

  RETURN v_alert;
END;
$$;

-- تحديث حالة تنبيه التوفر بعد التواصل مع العميلة
CREATE OR REPLACE FUNCTION public.update_stock_alert_status(
  p_alert_id uuid,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  IF p_status NOT IN ('waiting', 'notified', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;

  UPDATE public.stock_alerts SET status = p_status WHERE id = p_alert_id;
END;
$$;

-- تثبيت بيع مباشر داخل المحل (POS) — خصم فوري من المخزون وتسجيل طلب مكتمل وحركة مخزون (مع دعم تعديل السعر عند الخصم)
DROP FUNCTION IF EXISTS public.record_in_store_sale(uuid, integer, text, text, text);
CREATE OR REPLACE FUNCTION public.record_in_store_sale(
  p_variant_id uuid,
  p_quantity integer DEFAULT 1,
  p_customer_name text DEFAULT 'زبونة المحل',
  p_customer_phone text DEFAULT '—',
  p_notes text DEFAULT '',
  p_unit_price bigint DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_qty integer := GREATEST(1, COALESCE(p_quantity, 1));
  v_variant record;
  v_effective_price bigint;
  v_img text;
  v_pickup text;
  v_order public.orders;
BEGIN
  IF v_role IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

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
  WHERE pv.id = p_variant_id
  FOR UPDATE OF pv;

  IF NOT FOUND OR NOT v_variant.variant_active OR NOT v_variant.product_active THEN
    RAISE EXCEPTION 'Product variant unavailable';
  END IF;

  IF (v_variant.stock_quantity - v_variant.reserved_quantity) < v_qty THEN
    RAISE EXCEPTION 'Insufficient available stock for in-store sale';
  END IF;

  v_effective_price := CASE
    WHEN p_unit_price IS NOT NULL AND p_unit_price > 0 THEN p_unit_price
    ELSE v_variant.unit_price
  END;

  UPDATE public.product_variants
  SET stock_quantity = stock_quantity - v_qty
  WHERE id = p_variant_id;

  SELECT COALESCE(
    (SELECT public_url FROM public.product_images WHERE product_id = v_variant.product_id ORDER BY is_primary DESC, sort_order ASC LIMIT 1),
    ''
  ) INTO v_img;

  SELECT official_pickup_address INTO v_pickup FROM public.store_settings WHERE id = 1;

  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (v_uid, 'طاقم متجر بيكاسو', '', '')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.orders (
    user_id, channel, customer_name, customer_phone, city, address, notes, total_amount, status
  )
  VALUES (
    v_uid,
    'in_store',
    COALESCE(NULLIF(trim(p_customer_name), ''), 'زبونة المحل'),
    COALESCE(NULLIF(trim(p_customer_phone), ''), '—'),
    'حلب',
    COALESCE(v_pickup, 'حلب – سيف الدولة – جانب ملبوسات النملات'),
    COALESCE(NULLIF(trim(p_notes), ''), 'بيع مباشر من نقطة بيع المتجر'),
    v_effective_price * v_qty,
    'completed'
  )
  RETURNING * INTO v_order;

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
    v_img, v_effective_price, v_qty
  );

  INSERT INTO public.inventory_movements (
    product_id, variant_id, actor_user_id, movement_type, quantity_delta,
    unit_price_syp, product_name_snapshot, variant_label_snapshot, note
  )
  VALUES (
    v_variant.product_id, v_variant.variant_id, v_uid, 'in_store_sale',
    -v_qty, v_effective_price, v_variant.product_name,
    trim(v_variant.color_name || COALESCE(' · ' || v_variant.size_label, '')),
    'بيع مباشر في المحل — فاتورة ' || v_order.order_number ||
      CASE WHEN v_effective_price <> v_variant.unit_price THEN ' (سعر خاص)' ELSE '' END
  );

  IF (v_variant.stock_quantity - v_qty - v_variant.reserved_quantity) <= 2 THEN
    INSERT INTO public.notifications (target_staff_role, type, title, body, reference_type, reference_id)
    VALUES (
      'supervisor',
      'low_stock',
      'تنبيه انخفاض المخزون',
      'بعد البيع بالمحل، بقي من "' || v_variant.product_name || '" (' || v_variant.color_name || COALESCE(' · نمرة ' || v_variant.size_label, '') || ') عدد ' || GREATEST(0, v_variant.stock_quantity - v_qty - v_variant.reserved_quantity)::text || ' قطعة.',
      'product',
      v_variant.product_id
    );
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (
    v_uid, v_role, 'in_store_sale', 'order', v_order.id::text,
    jsonb_build_object(
      'order_number', v_order.order_number,
      'total', v_order.total_amount,
      'qty', v_qty,
      'unit_price', v_effective_price,
      'catalog_price', v_variant.unit_price
    )
  );

  RETURN v_order;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_in_store_sale(uuid, integer, text, text, text, bigint) TO authenticated;

-- تعليم جميع الإشعارات كمقروءة (للعميلة أو الإدارة)
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read(p_scope text DEFAULT 'customer')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_scope = 'staff' THEN
    IF NOT public.is_active_staff() THEN
      RAISE EXCEPTION 'Staff permission required';
    END IF;
    UPDATE public.notifications
    SET is_read = true
    WHERE target_staff_role IS NOT NULL AND is_read = false;
  ELSE
    UPDATE public.notifications
    SET is_read = true
    WHERE recipient_user_id = v_uid AND target_staff_role IS NULL AND is_read = false;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read(text) TO authenticated;

-- حذف الإشعارات المقروءة اختيارياً من السجل
CREATE OR REPLACE FUNCTION public.clear_read_notifications(p_scope text DEFAULT 'customer')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_scope = 'staff' THEN
    IF NOT public.is_active_staff() THEN
      RAISE EXCEPTION 'Staff permission required';
    END IF;
    DELETE FROM public.notifications
    WHERE target_staff_role IS NOT NULL AND is_read = true;
  ELSE
    DELETE FROM public.notifications
    WHERE recipient_user_id = v_uid AND target_staff_role IS NULL AND is_read = true;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.clear_read_notifications(text) TO authenticated;

-- إنشاء منتج كامل بمصفوفة ألوان × مقاسات وصور متعددة في خطوة واحدة (30 ثانية)
CREATE OR REPLACE FUNCTION public.admin_create_product_matrix(
  p_sku text,
  p_category_id uuid,
  p_name text,
  p_description text,
  p_price bigint,
  p_old_price bigint DEFAULT NULL,
  p_material text DEFAULT '',
  p_images jsonb DEFAULT '[]'::jsonb,
  p_colors jsonb DEFAULT '[]'::jsonb,
  p_sizes text[] DEFAULT NULL,
  p_matrix jsonb DEFAULT '[]'::jsonb
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.admin_role_enum := public.current_staff_role();
  v_product public.products;
  v_color_ids uuid[] := ARRAY[]::uuid[];
  v_size_ids jsonb := '{}'::jsonb;
  v_color_item jsonb;
  v_color_id uuid;
  v_size_label text;
  v_size_id uuid;
  v_img_item jsonb;
  v_mat_item jsonb;
  v_idx integer := 0;
  v_c_idx integer;
  v_img_color_id uuid;
  v_qty integer;
  v_total_added integer := 0;
BEGIN
  IF v_role IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  INSERT INTO public.products (sku, category_id, name, description, price, old_price, material, is_new, is_active)
  VALUES (
    trim(p_sku),
    p_category_id,
    trim(p_name),
    COALESCE(trim(p_description), ''),
    p_price,
    p_old_price,
    COALESCE(trim(p_material), ''),
    true,
    true
  )
  RETURNING * INTO v_product;

  -- Colors (inserted first so images can optionally link to color_id)
  v_idx := 0;
  FOR v_color_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_colors, '[]'::jsonb))
  LOOP
    INSERT INTO public.product_colors (product_id, name, hex, sort_order)
    VALUES (
      v_product.id,
      COALESCE(NULLIF(trim(v_color_item->>'name'), ''), 'أسود ملكي'),
      COALESCE(NULLIF(trim(v_color_item->>'hex'), ''), '#141416'),
      v_idx
    )
    RETURNING id INTO v_color_id;
    v_color_ids := array_append(v_color_ids, v_color_id);
    v_idx := v_idx + 1;
  END LOOP;

  IF array_length(v_color_ids, 1) IS NULL THEN
    INSERT INTO public.product_colors (product_id, name, hex, sort_order)
    VALUES (v_product.id, 'أسود ملكي', '#141416', 0)
    RETURNING id INTO v_color_id;
    v_color_ids := array_append(v_color_ids, v_color_id);
  END IF;

  -- Images
  v_idx := 0;
  FOR v_img_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_images, '[]'::jsonb))
  LOOP
    v_img_color_id := NULL;
    IF (v_img_item ? 'color_index')
      AND NULLIF(trim(COALESCE(v_img_item->>'color_index', '')), '') IS NOT NULL THEN
      v_c_idx := (v_img_item->>'color_index')::integer + 1;
      IF v_c_idx >= 1 AND v_c_idx <= array_length(v_color_ids, 1) THEN
        v_img_color_id := v_color_ids[v_c_idx];
      END IF;
    END IF;

    INSERT INTO public.product_images (product_id, color_id, storage_path, public_url, sort_order, is_primary)
    VALUES (
      v_product.id,
      v_img_color_id,
      COALESCE(v_img_item->>'storage_path', ''),
      trim(v_img_item->>'public_url'),
      v_idx,
      COALESCE((v_img_item->>'is_primary')::boolean, v_idx = 0)
    );
    v_idx := v_idx + 1;
  END LOOP;

  -- Sizes
  IF p_sizes IS NOT NULL AND array_length(p_sizes, 1) > 0 THEN
    v_idx := 0;
    FOREACH v_size_label IN ARRAY p_sizes
    LOOP
      INSERT INTO public.product_sizes (product_id, size_label, sort_order)
      VALUES (v_product.id, v_size_label, v_idx)
      RETURNING id INTO v_size_id;
      v_size_ids := jsonb_set(v_size_ids, ARRAY[v_size_label], to_jsonb(v_size_id::text));
      v_idx := v_idx + 1;
    END LOOP;
  END IF;

  -- Matrix Variants
  FOR v_mat_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_matrix, '[]'::jsonb))
  LOOP
    v_c_idx := COALESCE((v_mat_item->>'color_index')::integer, 0) + 1;
    IF v_c_idx < 1 OR v_c_idx > array_length(v_color_ids, 1) THEN
      CONTINUE;
    END IF;
    v_color_id := v_color_ids[v_c_idx];
    v_size_label := NULLIF(trim(COALESCE(v_mat_item->>'size_label', '')), '');
    v_size_id := CASE
      WHEN v_size_label IS NOT NULL AND v_size_ids ? v_size_label THEN (v_size_ids->>v_size_label)::uuid
      ELSE NULL
    END;
    v_qty := GREATEST(0, COALESCE((v_mat_item->>'stock_quantity')::integer, 0));
    v_total_added := v_total_added + v_qty;

    INSERT INTO public.product_variants (product_id, color_id, size_id, sku_variant, stock_quantity)
    VALUES (
      v_product.id,
      v_color_id,
      v_size_id,
      v_product.sku || '-C' || v_c_idx::text || COALESCE('-' || v_size_label, '-STD'),
      v_qty
    )
    ON CONFLICT DO NOTHING;
  END LOOP;

  IF v_total_added > 0 THEN
    INSERT INTO public.inventory_movements (
      product_id, actor_user_id, movement_type, quantity_delta,
      unit_price_syp, product_name_snapshot, variant_label_snapshot, note
    )
    VALUES (
      v_product.id, v_uid, 'initial_stock', v_total_added, v_product.price,
      v_product.name, 'مصفوفة الألوان والمقاسات', 'رصيد افتتاحي عند إضافة المنتج'
    );
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, v_role, 'create_product_matrix', 'product', v_product.id::text, jsonb_build_object('sku', v_product.sku, 'name', v_product.name, 'initial_stock', v_total_added));

  RETURN v_product;
END;
$$;

-- =====================================================================
-- 6B. MANAGER-ONLY FULL EDIT & DELETE RPCs ACROSS ALL ADMIN SECTIONS
-- =====================================================================

-- تعديل بيانات طلب (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_order_details(
  p_order_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_total_amount bigint
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  IF p_total_amount IS NULL OR p_total_amount <= 0 THEN
    RAISE EXCEPTION 'Valid total amount is required';
  END IF;

  UPDATE public.orders
  SET
    customer_name = COALESCE(NULLIF(trim(p_customer_name), ''), customer_name),
    customer_phone = COALESCE(NULLIF(trim(p_customer_phone), ''), customer_phone),
    city = COALESCE(NULLIF(trim(p_city), ''), city),
    address = COALESCE(NULLIF(trim(p_address), ''), address),
    notes = COALESCE(trim(p_notes), ''),
    total_amount = p_total_amount
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (
    v_uid, 'manager', 'update_order_details', 'order', v_order.id::text,
    jsonb_build_object('order_number', v_order.order_number, 'total_amount', v_order.total_amount)
  );

  RETURN v_order;
END;
$$;

-- حذف طلب أو فاتورة بيع مباشر مع خيار إرجاع المخزون (للمدير العام فقط)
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

-- تعديل بيانات إثبات تحويل شام كاش (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_transfer_proof(
  p_proof_id uuid,
  p_amount_syp bigint,
  p_sender_name text DEFAULT NULL,
  p_sender_phone text DEFAULT NULL,
  p_transaction_ref text DEFAULT NULL,
  p_rejection_reason text DEFAULT NULL
)
RETURNS public.transfer_proofs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_proof public.transfer_proofs;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  IF p_amount_syp IS NULL OR p_amount_syp <= 0 THEN
    RAISE EXCEPTION 'Valid transfer amount is required';
  END IF;

  SELECT * INTO v_proof FROM public.transfer_proofs WHERE id = p_proof_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer proof not found';
  END IF;

  UPDATE public.transfer_proofs
  SET
    amount_syp = p_amount_syp,
    sender_name = CASE
      WHEN NULLIF(trim(COALESCE(receipt_storage_path, '')), '') IS NULL THEN COALESCE(NULLIF(trim(COALESCE(p_sender_name, '')), ''), sender_name)
      ELSE NULLIF(trim(COALESCE(p_sender_name, '')), '')
    END,
    sender_phone = CASE
      WHEN NULLIF(trim(COALESCE(receipt_storage_path, '')), '') IS NULL THEN COALESCE(NULLIF(trim(COALESCE(p_sender_phone, '')), ''), sender_phone)
      ELSE NULLIF(trim(COALESCE(p_sender_phone, '')), '')
    END,
    transaction_ref = NULLIF(trim(COALESCE(p_transaction_ref, '')), ''),
    rejection_reason = NULLIF(trim(COALESCE(p_rejection_reason, '')), '')
  WHERE id = p_proof_id
  RETURNING * INTO v_proof;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (
    v_uid, 'manager', 'update_transfer_proof', 'transfer_proof', v_proof.id::text,
    jsonb_build_object('amount_syp', v_proof.amount_syp, 'transaction_ref', v_proof.transaction_ref)
  );

  RETURN v_proof;
END;
$$;

-- حذف إثبات تحويل شام كاش (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_transfer_proof(p_proof_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_proof public.transfer_proofs;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  DELETE FROM public.transfer_proofs WHERE id = p_proof_id RETURNING * INTO v_proof;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (
    v_uid, 'manager', 'delete_transfer_proof', 'transfer_proof', p_proof_id::text,
    jsonb_build_object('order_id', v_proof.order_id, 'amount_syp', v_proof.amount_syp)
  );
END;
$$;

-- تعديل بيانات حجز (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_reservation_details(
  p_reservation_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_pickup_address text
)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_res public.reservations;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  UPDATE public.reservations
  SET
    customer_name = COALESCE(NULLIF(trim(p_customer_name), ''), customer_name),
    customer_phone = COALESCE(NULLIF(trim(p_customer_phone), ''), customer_phone),
    pickup_address = COALESCE(NULLIF(trim(p_pickup_address), ''), pickup_address)
  WHERE id = p_reservation_id
  RETURNING * INTO v_res;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reservation not found';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (
    v_uid, 'manager', 'update_reservation_details', 'reservation', v_res.id::text,
    jsonb_build_object('customer_name', v_res.customer_name, 'customer_phone', v_res.customer_phone)
  );

  RETURN v_res;
END;
$$;

-- حذف حجز نهائياً مع تحرير الكمية المحجوزة إن وجدت (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_reservation(p_reservation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_res public.reservations;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_res.status IN ('active', 'ready_for_pickup') AND v_res.variant_id IS NOT NULL THEN
    UPDATE public.product_variants
    SET reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity)
    WHERE id = v_res.variant_id;
  END IF;

  DELETE FROM public.reservations WHERE id = p_reservation_id;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (
    v_uid, 'manager', 'delete_reservation', 'reservation', p_reservation_id::text,
    jsonb_build_object('reservation_number', v_res.reservation_number, 'status', v_res.status)
  );
END;
$$;

-- تعديل لون منتج (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_product_color(
  p_color_id uuid,
  p_name text,
  p_hex text
)
RETURNS public.product_colors
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_color public.product_colors;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  UPDATE public.product_colors
  SET
    name = COALESCE(NULLIF(trim(p_name), ''), name),
    hex = COALESCE(NULLIF(upper(trim(p_hex)), ''), hex)
  WHERE id = p_color_id
  RETURNING * INTO v_color;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Color not found';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'update_product_color', 'product', v_color.product_id::text, jsonb_build_object('color', v_color.name, 'hex', v_color.hex));

  RETURN v_color;
END;
$$;

-- حذف لون منتج مع متغيراته (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_product_color(p_color_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_color public.product_colors;
  v_count integer;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  SELECT * INTO v_color FROM public.product_colors WHERE id = p_color_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT count(*) INTO v_count FROM public.product_colors WHERE product_id = v_color.product_id;
  IF v_count <= 1 THEN
    RAISE EXCEPTION 'Product must keep at least one color';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.product_variants WHERE color_id = p_color_id AND reserved_quantity > 0
  ) THEN
    RAISE EXCEPTION 'Cannot delete color with active reservations';
  END IF;

  DELETE FROM public.product_colors WHERE id = p_color_id;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (v_uid, 'manager', 'delete_product_color', 'product', v_color.product_id::text, jsonb_build_object('color', v_color.name));
END;
$$;

-- حذف متغير (لون + مقاس) من المخزون (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_product_variant(p_variant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_variant public.product_variants;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  SELECT * INTO v_variant FROM public.product_variants WHERE id = p_variant_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_variant.reserved_quantity > 0 THEN
    RAISE EXCEPTION 'Cannot delete variant with active reservations';
  END IF;

  DELETE FROM public.product_variants WHERE id = p_variant_id;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (v_uid, 'manager', 'delete_product_variant', 'product_variant', p_variant_id::text, jsonb_build_object('product_id', v_variant.product_id));
END;
$$;

-- تعديل سجل حركة مخزون (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_inventory_movement(
  p_movement_id uuid,
  p_movement_type text,
  p_quantity_delta integer,
  p_unit_price_syp bigint,
  p_note text
)
RETURNS public.inventory_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_mov public.inventory_movements;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  UPDATE public.inventory_movements
  SET
    movement_type = COALESCE(NULLIF(trim(p_movement_type), ''), movement_type),
    quantity_delta = COALESCE(p_quantity_delta, quantity_delta),
    unit_price_syp = GREATEST(0, COALESCE(p_unit_price_syp, unit_price_syp)),
    note = COALESCE(trim(p_note), '')
  WHERE id = p_movement_id
  RETURNING * INTO v_mov;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory movement not found';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'update_inventory_movement', 'product', COALESCE(v_mov.product_id::text, v_mov.id::text), jsonb_build_object('quantity_delta', v_mov.quantity_delta, 'unit_price_syp', v_mov.unit_price_syp));

  RETURN v_mov;
END;
$$;

-- حذف سجل من دفتر حركات المخزون (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_inventory_movement(p_movement_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_mov public.inventory_movements;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  DELETE FROM public.inventory_movements WHERE id = p_movement_id RETURNING * INTO v_mov;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (v_uid, 'manager', 'delete_inventory_movement', 'product', COALESCE(v_mov.product_id::text, p_movement_id::text), jsonb_build_object('note', v_mov.note));
END;
$$;

-- تعديل ملف عميلة من لوحة الإدارة (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_customer_profile(
  p_user_id uuid,
  p_full_name text,
  p_phone text,
  p_city text,
  p_address text DEFAULT '',
  p_preferred_size text DEFAULT ''
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof public.profiles;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  UPDATE public.profiles
  SET
    full_name = COALESCE(NULLIF(trim(p_full_name), ''), full_name),
    phone = COALESCE(trim(p_phone), ''),
    city = COALESCE(NULLIF(trim(p_city), ''), city),
    address = COALESCE(trim(p_address), ''),
    preferred_size = COALESCE(trim(p_preferred_size), '')
  WHERE id = p_user_id
  RETURNING * INTO v_prof;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer profile not found';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'update_customer_profile', 'customer', p_user_id::text, jsonb_build_object('full_name', v_prof.full_name, 'city', v_prof.city));

  RETURN v_prof;
END;
$$;

-- حذف ملف عميلة من لوحة الإدارة (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_customer_profile(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof public.profiles;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  IF p_user_id = v_uid THEN
    RAISE EXCEPTION 'Cannot delete your own active profile';
  END IF;

  DELETE FROM public.profiles WHERE id = p_user_id RETURNING * INTO v_prof;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (v_uid, 'manager', 'delete_customer_profile', 'customer', p_user_id::text, jsonb_build_object('full_name', v_prof.full_name, 'email', v_prof.email));
END;
$$;

-- تعديل بيانات عضو طاقم إداري (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_staff_member(
  p_staff_id uuid,
  p_full_name text,
  p_phone text,
  p_role public.admin_role_enum,
  p_is_active boolean
)
RETURNS public.staff_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_staff public.staff_members;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  SELECT * INTO v_staff FROM public.staff_members WHERE id = p_staff_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Staff member not found';
  END IF;

  IF v_staff.user_id = v_uid AND (p_is_active = false OR p_role <> 'manager') THEN
    RAISE EXCEPTION 'Cannot demote or disable your own active manager account';
  END IF;

  UPDATE public.staff_members
  SET
    full_name = COALESCE(NULLIF(trim(p_full_name), ''), full_name),
    phone = COALESCE(trim(p_phone), ''),
    role = COALESCE(p_role, role),
    is_active = COALESCE(p_is_active, is_active)
  WHERE id = p_staff_id
  RETURNING * INTO v_staff;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'update_staff_member', 'staff', v_staff.id::text, jsonb_build_object('full_name', v_staff.full_name, 'role', v_staff.role, 'is_active', v_staff.is_active));

  RETURN v_staff;
END;
$$;

-- حذف عضو طاقم إداري (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_staff_member(p_staff_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_staff public.staff_members;
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  SELECT * INTO v_staff FROM public.staff_members WHERE id = p_staff_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_staff.user_id = v_uid THEN
    RAISE EXCEPTION 'Cannot delete your own active manager record';
  END IF;

  DELETE FROM public.staff_members WHERE id = p_staff_id;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_data)
  VALUES (v_uid, 'manager', 'delete_staff_member', 'staff', p_staff_id::text, jsonb_build_object('email', v_staff.email, 'role', v_staff.role));
END;
$$;

-- حذف جميع إشعارات الإدارة (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_clear_all_staff_notifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  DELETE FROM public.notifications WHERE target_staff_role IS NOT NULL;
END;
$$;

-- حذف سجل رقابة أو مسح السجل (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_delete_audit_log(p_log_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  DELETE FROM public.admin_audit_logs WHERE id = p_log_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_clear_audit_logs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF NOT public.is_manager() OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  DELETE FROM public.admin_audit_logs;

  INSERT INTO public.admin_audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, new_data)
  VALUES (v_uid, 'manager', 'clear_audit_logs', 'staff', v_uid::text, jsonb_build_object('cleared_at', now()));
END;
$$;

-- تعديل وحذف طلبات التنبيه عند التوفر (للمدير العام فقط)
CREATE OR REPLACE FUNCTION public.admin_update_stock_alert(
  p_alert_id uuid,
  p_contact_phone text,
  p_size_label text,
  p_status text
)
RETURNS public.stock_alerts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alert public.stock_alerts;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  IF p_status NOT IN ('waiting', 'notified', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;

  UPDATE public.stock_alerts
  SET
    contact_phone = COALESCE(NULLIF(trim(p_contact_phone), ''), contact_phone),
    size_label = COALESCE(trim(p_size_label), ''),
    status = p_status
  WHERE id = p_alert_id
  RETURNING * INTO v_alert;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock alert not found';
  END IF;

  RETURN v_alert;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_stock_alert(p_alert_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Manager permission required';
  END IF;

  DELETE FROM public.stock_alerts WHERE id = p_alert_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_order_details(uuid, text, text, text, text, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_order(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_transfer_proof(uuid, bigint, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_transfer_proof(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_reservation_details(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_reservation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_product_color(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_product_color(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_product_variant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_inventory_movement(uuid, text, integer, bigint, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_inventory_movement(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_customer_profile(uuid, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_customer_profile(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_staff_member(uuid, text, text, public.admin_role_enum, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_staff_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_clear_all_staff_notifications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_audit_log(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_clear_audit_logs() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_stock_alert(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_stock_alert(uuid) TO authenticated;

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

-- الكتالوج (قراءة للجميع، إدارة كاملة للمدير العام والمشرفين)
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (is_active = true OR public.is_active_staff());

DROP POLICY IF EXISTS "categories_manager_write" ON public.categories;
DROP POLICY IF EXISTS "categories_staff_write" ON public.categories;
CREATE POLICY "categories_staff_write" ON public.categories
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT USING (is_active = true OR public.is_active_staff());

DROP POLICY IF EXISTS "products_manager_write" ON public.products;
DROP POLICY IF EXISTS "products_staff_write" ON public.products;
CREATE POLICY "products_staff_write" ON public.products
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "products_staff_update" ON public.products;

DROP POLICY IF EXISTS "product_images_public_read" ON public.product_images;
CREATE POLICY "product_images_public_read" ON public.product_images
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "product_images_manager_write" ON public.product_images;
DROP POLICY IF EXISTS "product_images_staff_write" ON public.product_images;
CREATE POLICY "product_images_staff_write" ON public.product_images
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "product_colors_public_read" ON public.product_colors;
CREATE POLICY "product_colors_public_read" ON public.product_colors
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "product_colors_manager_write" ON public.product_colors;
DROP POLICY IF EXISTS "product_colors_staff_write" ON public.product_colors;
CREATE POLICY "product_colors_staff_write" ON public.product_colors
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "product_sizes_public_read" ON public.product_sizes;
CREATE POLICY "product_sizes_public_read" ON public.product_sizes
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "product_sizes_manager_write" ON public.product_sizes;
DROP POLICY IF EXISTS "product_sizes_staff_write" ON public.product_sizes;
CREATE POLICY "product_sizes_staff_write" ON public.product_sizes
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "product_variants_public_read" ON public.product_variants;
CREATE POLICY "product_variants_public_read" ON public.product_variants
  FOR SELECT USING (is_active = true OR public.is_active_staff());

DROP POLICY IF EXISTS "product_variants_manager_write" ON public.product_variants;
DROP POLICY IF EXISTS "product_variants_staff_write" ON public.product_variants;
CREATE POLICY "product_variants_staff_write" ON public.product_variants
  FOR ALL USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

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

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own" ON public.notifications
  FOR DELETE USING (
    recipient_user_id = auth.uid()
    OR (target_staff_role IS NOT NULL AND public.is_active_staff())
  );

-- Audit Logs (قراءة للمدير العام فقط)
DROP POLICY IF EXISTS "audit_logs_manager_read_only" ON public.admin_audit_logs;
CREATE POLICY "audit_logs_manager_read_only" ON public.admin_audit_logs
  FOR SELECT USING (public.is_manager());

-- Stock Alerts (نبهيني عند التوفر)
ALTER TABLE public.stock_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "stock_alerts_own_or_staff" ON public.stock_alerts;
CREATE POLICY "stock_alerts_own_or_staff" ON public.stock_alerts
  FOR SELECT USING (auth.uid() = user_id OR public.is_active_staff());

DROP POLICY IF EXISTS "stock_alerts_insert_own" ON public.stock_alerts;
CREATE POLICY "stock_alerts_insert_own" ON public.stock_alerts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "stock_alerts_staff_update" ON public.stock_alerts;
CREATE POLICY "stock_alerts_staff_update" ON public.stock_alerts
  FOR UPDATE USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

-- Inventory Movements Ledger (قراءة للطاقم الإداري فقط)
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "inventory_movements_staff_read" ON public.inventory_movements;
CREATE POLICY "inventory_movements_staff_read" ON public.inventory_movements
  FOR SELECT USING (public.is_active_staff());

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
  FOR ALL USING (
    (bucket_id = 'product-images' AND public.is_active_staff())
    OR (bucket_id = 'store-assets' AND public.is_manager())
  )
  WITH CHECK (
    (bucket_id = 'product-images' AND public.is_active_staff())
    OR (bucket_id = 'store-assets' AND public.is_manager())
  );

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

-- ---------------------------------------------------------------------
-- 9. SUPABASE REALTIME PUBLICATION
-- ---------------------------------------------------------------------
ALTER TABLE public.orders REPLICA IDENTITY FULL;
ALTER TABLE public.transfer_proofs REPLICA IDENTITY FULL;
ALTER TABLE public.reservations REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.product_variants REPLICA IDENTITY FULL;
ALTER TABLE public.products REPLICA IDENTITY FULL;
ALTER TABLE public.categories REPLICA IDENTITY FULL;
ALTER TABLE public.store_settings REPLICA IDENTITY FULL;
ALTER TABLE public.stock_alerts REPLICA IDENTITY FULL;
ALTER TABLE public.inventory_movements REPLICA IDENTITY FULL;

DO $$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY[
    'orders',
    'transfer_proofs',
    'reservations',
    'notifications',
    'product_variants',
    'products',
    'categories',
    'store_settings',
    'stock_alerts',
    'inventory_movements'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_tables
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tbl);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END $$;

-- (18) اشتراكات إشعارات الهاتف (Web Push Subscriptions — معزولة لكل مستخدم)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text NOT NULL DEFAULT '',
  device_label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT push_subscriptions_endpoint_https CHECK (endpoint ~ '^https://'),
  CONSTRAINT push_subscriptions_endpoint_len CHECK (char_length(endpoint) BETWEEN 20 AND 2048),
  CONSTRAINT push_subscriptions_keys_len CHECK (
    char_length(p256dh) BETWEEN 16 AND 512
    AND char_length(auth) BETWEEN 8 AND 256
  )
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON public.push_subscriptions (user_id);

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subscriptions_select_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_select_own" ON public.push_subscriptions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_subscriptions_insert_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_insert_own" ON public.push_subscriptions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_subscriptions_update_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_update_own" ON public.push_subscriptions
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_subscriptions_delete_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_delete_own" ON public.push_subscriptions
  FOR DELETE USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.upsert_my_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text DEFAULT '',
  p_device_label text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_endpoint text := btrim(coalesce(p_endpoint, ''));
  v_p256dh text := btrim(coalesce(p_p256dh, ''));
  v_auth text := btrim(coalesce(p_auth, ''));
  v_ua text := left(coalesce(p_user_agent, ''), 300);
  v_label text := left(coalesce(p_device_label, ''), 80);
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'يجب تسجيل الدخول لتفعيل إشعارات الهاتف';
  END IF;

  IF v_endpoint !~ '^https://' OR char_length(v_endpoint) < 20 OR char_length(v_endpoint) > 2048 THEN
    RAISE EXCEPTION 'رابط اشتراك الإشعارات غير صالح';
  END IF;

  IF char_length(v_p256dh) < 16 OR char_length(v_p256dh) > 512 OR char_length(v_auth) < 8 OR char_length(v_auth) > 256 THEN
    RAISE EXCEPTION 'مفاتيح تشفير الإشعارات غير صالحة';
  END IF;

  INSERT INTO public.push_subscriptions (
    user_id, endpoint, p256dh, auth, user_agent, device_label, updated_at
  )
  VALUES (
    v_uid, v_endpoint, v_p256dh, v_auth, v_ua, v_label, now()
  )
  ON CONFLICT (endpoint) DO UPDATE SET
    user_id = v_uid,
    p256dh = EXCLUDED.p256dh,
    auth = EXCLUDED.auth,
    user_agent = EXCLUDED.user_agent,
    device_label = EXCLUDED.device_label,
    updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_my_push_subscription(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_my_push_subscription(text, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_best_seller_product_ids(
  p_limit integer DEFAULT 24
)
RETURNS TABLE (
  product_id uuid,
  sold_quantity bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    oi.product_id,
    SUM(oi.quantity)::bigint AS sold_quantity
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  JOIN public.products p ON p.id = oi.product_id
  WHERE oi.product_id IS NOT NULL
    AND p.is_active = true
    AND o.status IN ('payment_confirmed', 'preparing', 'ready_for_pickup', 'completed')
  GROUP BY oi.product_id
  HAVING SUM(oi.quantity) > 0
  ORDER BY sold_quantity DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 24), 100));
$$;

REVOKE ALL ON FUNCTION public.get_best_seller_product_ids(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_best_seller_product_ids(integer) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

