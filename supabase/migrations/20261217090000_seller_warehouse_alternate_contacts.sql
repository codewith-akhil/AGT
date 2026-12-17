ALTER TABLE public.seller_warehouses
  ADD COLUMN IF NOT EXISTS alternate_contact_name TEXT,
  ADD COLUMN IF NOT EXISTS alternate_contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS alternate_contact_email TEXT,
  ADD COLUMN IF NOT EXISTS alternate_contact_role_id BIGINT REFERENCES public.warehouse_contact_roles (id);

CREATE INDEX IF NOT EXISTS seller_warehouses_alternate_contact_role_idx
  ON public.seller_warehouses (alternate_contact_role_id);

CREATE OR REPLACE FUNCTION public.get_admin_warehouse(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row RECORD;
BEGIN
  IF NOT public.is_admin_account() THEN
    RAISE EXCEPTION 'Admin access required.';
  END IF;

  SELECT
    w.user_id,
    u.email::TEXT AS seller_email,
    sa.business_name,
    w.warehouse_id::TEXT,
    wat.tag_label AS address_tag_label,
    COALESCE(w.address_line_1, w.address_line) AS address_line_1,
    w.landmark,
    w.postal_code,
    w.city,
    w.state_name,
    w.country_name,
    w.latitude,
    w.longitude,
    w.location_label,
    w.contact_name,
    w.contact_email,
    w.contact_phone,
    wcr.role_label AS contact_role_label,
    w.alternate_contact_name,
    w.alternate_contact_phone,
    w.alternate_contact_email,
    awcr.role_label AS alternate_contact_role_label,
    w.operational_days,
    to_char(w.opening_time, 'HH24:MI') AS opening_time,
    to_char(w.closing_time, 'HH24:MI') AS closing_time,
    w.is_supplier_address,
    w.supplier_name,
    w.supplier_gstin,
    w.is_completed,
    w.shiprocket_pickup_location_name,
    w.shiprocket_pickup_synced_at,
    w.updated_at
  INTO v_row
  FROM public.seller_warehouses w
  JOIN auth.users u ON u.id = w.user_id
  LEFT JOIN public.seller_accounts sa ON sa.user_id = w.user_id
  LEFT JOIN public.warehouse_address_tags wat ON wat.id = w.address_tag_id
  LEFT JOIN public.warehouse_contact_roles wcr ON wcr.id = w.contact_role_id
  LEFT JOIN public.warehouse_contact_roles awcr ON awcr.id = w.alternate_contact_role_id
  WHERE w.user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_seller_warehouse(
  p_user_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin_account() THEN
    RAISE EXCEPTION 'Admin access required.';
  END IF;

  UPDATE public.seller_warehouses
  SET
    address_line_1 = COALESCE(NULLIF(BTRIM(p_payload->>'addressLine1'), ''), address_line_1),
    landmark = COALESCE(NULLIF(BTRIM(p_payload->>'landmark'), ''), landmark),
    postal_code = COALESCE(NULLIF(BTRIM(p_payload->>'postalCode'), ''), postal_code),
    city = COALESCE(NULLIF(BTRIM(p_payload->>'city'), ''), city),
    state_name = COALESCE(NULLIF(BTRIM(p_payload->>'stateName'), ''), state_name),
    country_name = COALESCE(NULLIF(BTRIM(p_payload->>'countryName'), ''), country_name),
    contact_name = COALESCE(NULLIF(BTRIM(p_payload->>'contactName'), ''), contact_name),
    contact_email = COALESCE(NULLIF(LOWER(BTRIM(p_payload->>'contactEmail')), ''), contact_email),
    contact_phone = COALESCE(NULLIF(BTRIM(p_payload->>'contactPhone'), ''), contact_phone),
    alternate_contact_name = NULLIF(BTRIM(p_payload->>'alternateContactName'), ''),
    alternate_contact_phone = NULLIF(BTRIM(p_payload->>'alternateContactPhone'), ''),
    alternate_contact_email = NULLIF(LOWER(BTRIM(p_payload->>'alternateContactEmail')), ''),
    alternate_contact_role_id = CASE
      WHEN NULLIF(BTRIM(p_payload->>'alternateContactRoleId'), '') IS NULL THEN alternate_contact_role_id
      ELSE (p_payload->>'alternateContactRoleId')::BIGINT
    END,
    opening_time = COALESCE(NULLIF(BTRIM(p_payload->>'openingTime'), ''), '')::TIME,
    closing_time = COALESCE(NULLIF(BTRIM(p_payload->>'closingTime'), ''), '')::TIME,
    supplier_name = COALESCE(NULLIF(BTRIM(p_payload->>'supplierName'), ''), supplier_name),
    supplier_gstin = COALESCE(NULLIF(UPPER(BTRIM(p_payload->>'supplierGstin')), ''), supplier_gstin),
    updated_at = NOW()
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Warehouse not found.';
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;
