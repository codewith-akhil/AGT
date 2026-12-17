CREATE OR REPLACE FUNCTION public.generate_warehouse_id()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  chars CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate TEXT;
  i INT;
BEGIN
  LOOP
    candidate := '';
    FOR i IN 1..12 LOOP
      candidate := candidate || substr(chars, floor(random() * length(chars) + 1)::INT, 1);
    END LOOP;

    EXIT WHEN NOT EXISTS (
      SELECT 1
      FROM public.seller_warehouses
      WHERE warehouse_id = candidate
    );
  END LOOP;

  RETURN candidate;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_warehouse_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_warehouse_id() TO authenticated;
