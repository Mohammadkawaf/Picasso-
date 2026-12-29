-- ============================================================
-- PICASSO Web Push Notifications (Strict Admin / Customer Isolation)
-- Safe & idempotent migration — run once in Supabase SQL Editor.
-- ============================================================

-- 1. جدول اشتراكات أجهزة الإشعارات (مرتبط إجبارياً بصاحب الحساب)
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

-- 2. تفعيل RLS الصارم (كل مستخدم يتحكم باشتراكات أجهزته فقط — لا أحد يقرأ اشتراكات غيره)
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

-- 3. دالة آمنة لتسجيل أو نقل ملكية اشتراك الجهاز الحالي للمستخدم المسجل دخوله فقط
--    (تضمن عدم تسرب إشعارات حساب سابق لحساب جديد عند استخدام نفس الهاتف)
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
