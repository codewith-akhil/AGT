-- Keep seller KYC focused on business details and one address-proof document.

CREATE OR REPLACE FUNCTION public.guard_seller_kyc_write()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_notify_kyc BOOLEAN := true;
BEGIN
  IF public.is_admin_account() THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_seller_account() OR NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Not authorized to modify this KYC submission.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.kyc_id := COALESCE(NULLIF(BTRIM(NEW.kyc_id), ''), public.generate_seller_kyc_id());
    IF COALESCE(NEW.status, 'draft') = 'draft' THEN
      NEW.status := 'draft';
      NEW.submitted_at := NULL;
    ELSE
      NEW.status := 'pending';
      NEW.submitted_at := COALESCE(NEW.submitted_at, NOW());
    END IF;
    NEW.reviewed_at := NULL;
    NEW.reviewed_by := NULL;
    NEW.rejection_reason := NULL;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'pending' THEN
      RAISE EXCEPTION 'KYC is pending review and cannot be edited.';
    END IF;
    IF OLD.status = 'approved' THEN
      RAISE EXCEPTION 'Approved KYC cannot be edited.';
    END IF;

    IF NEW.status = 'draft' AND OLD.status IN ('draft', 'rejected') THEN
      NEW.kyc_id := OLD.kyc_id;
      NEW.submitted_at := NULL;
      NEW.reviewed_at := NULL;
      NEW.reviewed_by := NULL;
      NEW.rejection_reason := NULL;
    ELSIF NEW.status = 'pending' AND OLD.status IN ('draft', 'rejected') THEN
      NEW.kyc_id := OLD.kyc_id;
      NEW.submitted_at := NOW();
      NEW.reviewed_at := NULL;
      NEW.reviewed_by := NULL;
      NEW.rejection_reason := NULL;
    ELSE
      NEW.status := OLD.status;
      NEW.kyc_id := OLD.kyc_id;
    END IF;
  END IF;

  NEW.business_name := BTRIM(COALESCE(NEW.business_name, ''));
  NEW.business_address := NULLIF(BTRIM(COALESCE(NEW.business_address, '')), '');
  NEW.business_type := BTRIM(COALESCE(NEW.business_type, 'Individual'));

  IF TG_OP = 'UPDATE' AND NEW.status = 'pending' AND OLD.status IN ('draft', 'rejected') THEN
    SELECT COALESCE(notify_kyc_submissions, true)
    INTO v_notify_kyc
    FROM public.platform_settings
    LIMIT 1;

    IF v_notify_kyc THEN
      PERFORM public.notify_all_admins(
        'kyc',
        'New seller KYC submission',
        'Seller ' || NEW.business_name || ' submitted KYC ' || NEW.kyc_id || ' for review.',
        '/admin/kyc'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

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

  IF NOT FOUND THEN
    INSERT INTO public.seller_kyc_submissions (
      user_id,
      kyc_id,
      status,
      business_type,
      business_name,
      business_address,
      kyc_step
    ) VALUES (
      v_user_id,
      public.generate_seller_kyc_id(),
      'draft',
      COALESCE(NULLIF(BTRIM(p_payload->>'businessType'), ''), 'Individual'),
      COALESCE(NULLIF(BTRIM(p_payload->>'businessName'), ''), 'Pending'),
      NULLIF(BTRIM(p_payload->>'businessAddress'), ''),
      LEAST(p_step + 1, 2)
    );
  ELSE
    UPDATE public.seller_kyc_submissions
    SET
      status = 'draft',
      business_type = COALESCE(NULLIF(BTRIM(p_payload->>'businessType'), ''), business_type),
      business_name = COALESCE(NULLIF(BTRIM(p_payload->>'businessName'), ''), business_name),
      business_address = COALESCE(NULLIF(BTRIM(p_payload->>'businessAddress'), ''), business_address),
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
  v_business_address TEXT;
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

  v_business_name := COALESCE(
    NULLIF(BTRIM(p_payload->>'businessName'), ''),
    NULLIF(BTRIM(v_row.business_name), '')
  );
  v_business_type := COALESCE(
    NULLIF(BTRIM(p_payload->>'businessType'), ''),
    NULLIF(BTRIM(v_row.business_type), '')
  );
  v_business_address := COALESCE(
    NULLIF(BTRIM(p_payload->>'businessAddress'), ''),
    NULLIF(BTRIM(v_row.business_address), '')
  );

  IF v_business_name IS NULL THEN
    RAISE EXCEPTION 'Business name is required.';
  END IF;

  IF v_business_type IS NULL THEN
    RAISE EXCEPTION 'Type of business is required.';
  END IF;

  IF v_business_address IS NULL THEN
    RAISE EXCEPTION 'Business address is required.';
  END IF;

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

WITH kept_documents AS (
  SELECT DISTINCT ON (user_id) id
  FROM public.seller_kyc_documents
  WHERE document_type IN ('business_address_proof', 'address_proof', 'individual_address_proof')
  ORDER BY
    user_id,
    CASE document_type
      WHEN 'business_address_proof' THEN 1
      WHEN 'address_proof' THEN 2
      ELSE 3
    END,
    document_slot,
    created_at DESC,
    id DESC
)
DELETE FROM public.seller_kyc_documents AS document
WHERE NOT EXISTS (
  SELECT 1
  FROM kept_documents AS kept
  WHERE kept.id = document.id
);

DROP FUNCTION IF EXISTS public.list_seller_kyc_submissions(TEXT);

ALTER TABLE public.seller_kyc_submissions
  DROP CONSTRAINT IF EXISTS seller_kyc_submissions_kyc_step_check,
  DROP CONSTRAINT IF EXISTS seller_kyc_submissions_names_not_empty,
  DROP COLUMN IF EXISTS tax_id,
  DROP COLUMN IF EXISTS account_holder_name,
  DROP COLUMN IF EXISTS bank_name,
  DROP COLUMN IF EXISTS account_number,
  DROP COLUMN IF EXISTS ifsc_swift,
  DROP COLUMN IF EXISTS terms_accepted_at,
  DROP COLUMN IF EXISTS seller_agreement_accepted_at,
  DROP COLUMN IF EXISTS shipping_return_policy_accepted_at,
  DROP COLUMN IF EXISTS contact_full_name,
  DROP COLUMN IF EXISTS contact_phone,
  DROP COLUMN IF EXISTS street_address,
  DROP COLUMN IF EXISTS address_line_2,
  DROP COLUMN IF EXISTS city,
  DROP COLUMN IF EXISTS state_province,
  DROP COLUMN IF EXISTS postal_code,
  DROP COLUMN IF EXISTS address_country,
  DROP COLUMN IF EXISTS business_street_address,
  DROP COLUMN IF EXISTS business_address_line_2,
  DROP COLUMN IF EXISTS business_city,
  DROP COLUMN IF EXISTS business_state_province,
  DROP COLUMN IF EXISTS business_postal_code,
  DROP COLUMN IF EXISTS business_address_country,
  DROP COLUMN IF EXISTS business_same_as_individual;

UPDATE public.seller_kyc_submissions
SET kyc_step = LEAST(GREATEST(kyc_step, 1), 2);

ALTER TABLE public.seller_kyc_submissions
  ADD CONSTRAINT seller_kyc_submissions_kyc_step_check
  CHECK (kyc_step BETWEEN 1 AND 2);

ALTER TABLE public.seller_kyc_documents
  DROP CONSTRAINT IF EXISTS seller_kyc_documents_unique_type,
  DROP CONSTRAINT IF EXISTS seller_kyc_documents_unique_slot,
  DROP CONSTRAINT IF EXISTS seller_kyc_documents_document_type_check,
  DROP CONSTRAINT IF EXISTS seller_kyc_documents_slot_check,
  DROP COLUMN IF EXISTS document_type,
  DROP COLUMN IF EXISTS document_slot,
  DROP COLUMN IF EXISTS is_required,
  ADD CONSTRAINT seller_kyc_documents_user_id_key UNIQUE (user_id);

DROP FUNCTION IF EXISTS public.format_kyc_address(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.get_admin_kyc_detail(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin_account() THEN
    RAISE EXCEPTION 'Admin access required.';
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'submission', row_to_json(k)::jsonb,
      'sellerEmail', u.email,
      'documents', COALESCE(
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'storagePath', d.storage_path,
              'fileName', d.file_name,
              'mimeType', d.mime_type
            )
            ORDER BY d.created_at DESC
          )
          FROM public.seller_kyc_documents d
          WHERE d.user_id = p_user_id
        ),
        '[]'::jsonb
      )
    )
    FROM public.seller_kyc_submissions k
    JOIN auth.users u ON u.id = k.user_id
    WHERE k.user_id = p_user_id
  );
END;
$$;

CREATE FUNCTION public.list_seller_kyc_submissions(p_status TEXT DEFAULT NULL)
RETURNS TABLE (
  user_id UUID,
  kyc_id TEXT,
  status TEXT,
  business_type TEXT,
  business_name TEXT,
  business_address TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  seller_email TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin_account() THEN
    RAISE EXCEPTION 'Admin access required.';
  END IF;

  RETURN QUERY
  SELECT
    k.user_id,
    k.kyc_id::TEXT,
    k.status,
    k.business_type,
    k.business_name,
    k.business_address,
    k.submitted_at,
    k.reviewed_at,
    k.rejection_reason,
    u.email::TEXT
  FROM public.seller_kyc_submissions k
  JOIN auth.users u ON u.id = k.user_id
  WHERE k.status <> 'draft'
    AND (p_status IS NULL OR k.status = p_status)
  ORDER BY k.submitted_at DESC NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_kyc_detail(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_kyc_detail(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.list_seller_kyc_submissions(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_seller_kyc_submissions(TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.save_seller_kyc_draft(SMALLINT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_seller_kyc_draft(SMALLINT, JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_seller_kyc_for_approval(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_seller_kyc_for_approval(JSONB) TO authenticated;

DROP POLICY IF EXISTS "Sellers manage own KYC documents" ON public.seller_kyc_documents;
DROP POLICY IF EXISTS "Sellers read own KYC documents" ON public.seller_kyc_documents;
DROP POLICY IF EXISTS "Sellers insert editable KYC documents" ON public.seller_kyc_documents;
DROP POLICY IF EXISTS "Sellers update editable KYC documents" ON public.seller_kyc_documents;
DROP POLICY IF EXISTS "Sellers delete editable KYC documents" ON public.seller_kyc_documents;

CREATE POLICY "Sellers read own KYC documents"
ON public.seller_kyc_documents
FOR SELECT
TO authenticated
USING (public.is_seller_account() AND auth.uid() = user_id);

CREATE POLICY "Sellers insert editable KYC documents"
ON public.seller_kyc_documents
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_seller_account()
  AND auth.uid() = user_id
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
);

CREATE POLICY "Sellers update editable KYC documents"
ON public.seller_kyc_documents
FOR UPDATE
TO authenticated
USING (
  public.is_seller_account()
  AND auth.uid() = user_id
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
)
WITH CHECK (
  public.is_seller_account()
  AND auth.uid() = user_id
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
);

CREATE POLICY "Sellers delete editable KYC documents"
ON public.seller_kyc_documents
FOR DELETE
TO authenticated
USING (
  public.is_seller_account()
  AND auth.uid() = user_id
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
);

DROP POLICY IF EXISTS "Sellers upload own KYC files" ON storage.objects;
CREATE POLICY "Sellers upload own KYC files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'seller-kyc'
  AND public.is_seller_account()
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
);

DROP POLICY IF EXISTS "Sellers update own KYC files" ON storage.objects;
CREATE POLICY "Sellers update own KYC files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'seller-kyc'
  AND public.is_seller_account()
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
)
WITH CHECK (
  bucket_id = 'seller-kyc'
  AND public.is_seller_account()
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
);

DROP POLICY IF EXISTS "Sellers delete own KYC files" ON storage.objects;
CREATE POLICY "Sellers delete own KYC files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'seller-kyc'
  AND public.is_seller_account()
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
  AND NOT EXISTS (
    SELECT 1
    FROM public.seller_kyc_submissions
    WHERE user_id = auth.uid()
      AND status IN ('pending', 'approved')
  )
);
