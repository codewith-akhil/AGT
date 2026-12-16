ALTER TABLE public.seller_kyc_submissions
  ADD COLUMN business_address_line_1 TEXT,
  ADD COLUMN business_address_line_2 TEXT,
  ADD COLUMN business_city TEXT,
  ADD COLUMN business_state_province TEXT,
  ADD COLUMN business_postal_code TEXT,
  ADD COLUMN business_address_country TEXT;

UPDATE public.seller_kyc_submissions
SET business_address_line_1 = NULLIF(BTRIM(business_address), '')
WHERE business_address IS NOT NULL;

CREATE OR REPLACE FUNCTION public.save_seller_kyc_draft(
  p_step SMALLINT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_row public.seller_kyc_submissions%ROWTYPE;
  v_address_line_1 TEXT;
  v_address_line_2 TEXT;
  v_city TEXT;
  v_state_province TEXT;
  v_postal_code TEXT;
  v_country TEXT;
  v_business_address TEXT;
  v_legacy_business_address TEXT;
BEGIN
  IF NOT public.is_seller_account() OR v_user_id IS NULL THEN
    RAISE EXCEPTION 'Seller access required.';
  END IF;

  IF p_step IS NULL OR p_step < 1 OR p_step > 2 THEN
    RAISE EXCEPTION 'Invalid KYC step.';
  END IF;

  SELECT * INTO v_row
  FROM public.seller_kyc_submissions
  WHERE user_id = v_user_id;

  IF FOUND AND v_row.status IN ('pending', 'approved') THEN
    RAISE EXCEPTION 'KYC cannot be edited in the current status.';
  END IF;

  v_legacy_business_address := NULLIF(BTRIM(p_payload->>'businessAddress'), '');
  v_address_line_1 := COALESCE(
    NULLIF(BTRIM(p_payload->>'addressLine1'), ''),
    v_legacy_business_address,
    v_row.business_address_line_1,
    v_row.business_address
  );
  v_address_line_2 := CASE
    WHEN p_payload ? 'addressLine2' THEN NULLIF(BTRIM(p_payload->>'addressLine2'), '')
    ELSE v_row.business_address_line_2
  END;
  v_city := COALESCE(NULLIF(BTRIM(p_payload->>'city'), ''), v_row.business_city);
  v_state_province := COALESCE(NULLIF(BTRIM(p_payload->>'stateProvince'), ''), v_row.business_state_province);
  v_postal_code := COALESCE(NULLIF(BTRIM(p_payload->>'postalCode'), ''), v_row.business_postal_code);
  v_country := COALESCE(NULLIF(BTRIM(p_payload->>'country'), ''), v_row.business_address_country);

  v_business_address := NULLIF(BTRIM(CONCAT_WS(
    ', ',
    v_address_line_1,
    v_address_line_2,
    v_city,
    v_state_province,
    v_postal_code,
    v_country
  )), '');

  IF NOT FOUND THEN
    INSERT INTO public.seller_kyc_submissions (
      user_id,
      kyc_id,
      status,
      business_type,
      business_name,
      business_address,
      business_address_line_1,
      business_address_line_2,
      business_city,
      business_state_province,
      business_postal_code,
      business_address_country,
      kyc_step
    ) VALUES (
      v_user_id,
      public.generate_seller_kyc_id(),
      'draft',
      COALESCE(NULLIF(BTRIM(p_payload->>'businessType'), ''), 'Individual'),
      COALESCE(NULLIF(BTRIM(p_payload->>'businessName'), ''), 'Pending'),
      v_business_address,
      v_address_line_1,
      v_address_line_2,
      v_city,
      v_state_province,
      v_postal_code,
      v_country,
      LEAST(p_step + 1, 2)
    );
  ELSE
    UPDATE public.seller_kyc_submissions
    SET
      status = 'draft',
      business_type = COALESCE(NULLIF(BTRIM(p_payload->>'businessType'), ''), business_type),
      business_name = COALESCE(NULLIF(BTRIM(p_payload->>'businessName'), ''), business_name),
      business_address = v_business_address,
      business_address_line_1 = v_address_line_1,
      business_address_line_2 = v_address_line_2,
      business_city = v_city,
      business_state_province = v_state_province,
      business_postal_code = v_postal_code,
      business_address_country = v_country,
      kyc_step = GREATEST(kyc_step, LEAST(p_step + 1, 2))
    WHERE user_id = v_user_id
      AND status IN ('draft', 'rejected');
  END IF;

  SELECT * INTO v_row
  FROM public.seller_kyc_submissions
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'kycId', v_row.kyc_id,
    'kycStep', v_row.kyc_step,
    'status', v_row.status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_seller_kyc_for_approval(
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_row public.seller_kyc_submissions%ROWTYPE;
  v_business_name TEXT;
  v_business_type TEXT;
  v_address_line_1 TEXT;
  v_address_line_2 TEXT;
  v_city TEXT;
  v_state_province TEXT;
  v_postal_code TEXT;
  v_country TEXT;
  v_business_address TEXT;
  v_legacy_address_payload BOOLEAN;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF NOT public.is_seller_account() OR v_user_id IS NULL THEN
    RAISE EXCEPTION 'Seller access required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = v_user_id
      AND NULLIF(BTRIM(email), '') IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Email address is required.';
  END IF;

  SELECT * INTO v_row
  FROM public.seller_kyc_submissions
  WHERE user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complete business details before submitting.';
  END IF;

  IF v_row.status IN ('pending', 'approved') THEN
    RAISE EXCEPTION 'KYC has already been submitted.';
  END IF;

  v_business_name := COALESCE(NULLIF(BTRIM(p_payload->>'businessName'), ''), NULLIF(BTRIM(v_row.business_name), ''));
  v_business_type := COALESCE(NULLIF(BTRIM(p_payload->>'businessType'), ''), NULLIF(BTRIM(v_row.business_type), ''));
  v_legacy_address_payload := p_payload ? 'businessAddress' AND NOT (p_payload ? 'addressLine1');
  v_address_line_1 := COALESCE(
    NULLIF(BTRIM(p_payload->>'addressLine1'), ''),
    NULLIF(BTRIM(p_payload->>'businessAddress'), ''),
    v_row.business_address_line_1,
    v_row.business_address
  );
  v_address_line_2 := CASE
    WHEN p_payload ? 'addressLine2' THEN NULLIF(BTRIM(p_payload->>'addressLine2'), '')
    ELSE v_row.business_address_line_2
  END;
  v_city := COALESCE(NULLIF(BTRIM(p_payload->>'city'), ''), v_row.business_city);
  v_state_province := COALESCE(NULLIF(BTRIM(p_payload->>'stateProvince'), ''), v_row.business_state_province);
  v_postal_code := COALESCE(NULLIF(BTRIM(p_payload->>'postalCode'), ''), v_row.business_postal_code);
  v_country := COALESCE(NULLIF(BTRIM(p_payload->>'country'), ''), v_row.business_address_country);

  IF v_business_name IS NULL THEN
    RAISE EXCEPTION 'Business name is required.';
  END IF;

  IF v_business_type IS NULL THEN
    RAISE EXCEPTION 'Type of business is required.';
  END IF;

  IF v_address_line_1 IS NULL THEN
    RAISE EXCEPTION 'Address line 1 is required.';
  END IF;

  IF NOT v_legacy_address_payload THEN
    IF v_city IS NULL THEN
      RAISE EXCEPTION 'City is required.';
    END IF;

    IF v_state_province IS NULL THEN
      RAISE EXCEPTION 'State or province is required.';
    END IF;

    IF v_postal_code IS NULL THEN
      RAISE EXCEPTION 'Postal code is required.';
    END IF;

    IF v_country IS NULL THEN
      RAISE EXCEPTION 'Country is required.';
    END IF;
  END IF;

  v_business_address := CASE
    WHEN v_legacy_address_payload THEN NULLIF(BTRIM(p_payload->>'businessAddress'), '')
    ELSE NULLIF(BTRIM(CONCAT_WS(
      ', ',
      v_address_line_1,
      v_address_line_2,
      v_city,
      v_state_province,
      v_postal_code,
      v_country
    )), '')
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_documents
    WHERE user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Upload your business address proof before submitting.';
  END IF;

  UPDATE public.seller_kyc_submissions
  SET
    status = 'pending',
    business_type = v_business_type,
    business_name = v_business_name,
    business_address = v_business_address,
    business_address_line_1 = v_address_line_1,
    business_address_line_2 = v_address_line_2,
    business_city = v_city,
    business_state_province = v_state_province,
    business_postal_code = v_postal_code,
    business_address_country = v_country,
    kyc_step = 2,
    submitted_at = v_now
  WHERE user_id = v_user_id
    AND status IN ('draft', 'rejected');

  SELECT * INTO v_row
  FROM public.seller_kyc_submissions
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'kycId', v_row.kyc_id,
    'submittedAt', v_row.submitted_at,
    'status', v_row.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_seller_kyc_draft(SMALLINT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_seller_kyc_draft(SMALLINT, JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_seller_kyc_for_approval(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_seller_kyc_for_approval(JSONB) TO authenticated;
