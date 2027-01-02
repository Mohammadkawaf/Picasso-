-- =====================================================================
-- PICASSO: Public read-only Best Sellers aggregation (no customer PII)
-- Returns only active product IDs and total confirmed sold quantities
-- from online confirmed orders and in-store POS sales.
-- Safe, idempotent migration. Run once in Supabase -> SQL Editor.
-- =====================================================================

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
