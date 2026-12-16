import { supabase } from './supabase'

export type SellerAccountProfile = {
  businessName: string
  email: string
  countryName: string
  phone: string
  isoAlpha2: string
}

export type SellerKycSubmission = {
  userId: string
  kycId: string
  status: 'draft' | 'pending' | 'approved' | 'rejected'
  businessType: string
  businessName: string
  businessAddress: string
  addressLine1: string
  addressLine2: string
  city: string
  stateProvince: string
  postalCode: string
  country: string
  submittedAt: string
  rejectionReason: string | null
  kycStep: number
}

export type SellerKycDocument = {
  storagePath: string
  fileName: string
  mimeType: string | null
}

export async function fetchSellerKycEmail(): Promise<{ email: string; error: string | null }> {
  if (!supabase) return { email: '', error: 'Supabase is not configured.' }

  const { data, error } = await supabase.auth.getUser()
  if (error) return { email: '', error: error.message }
  if (!data.user?.email) return { email: '', error: 'Your account email could not be loaded.' }
  return { email: data.user.email, error: null }
}

export async function fetchSellerAccountProfile(): Promise<SellerAccountProfile | null> {
  if (!supabase) return null

  const { data: authData } = await supabase.auth.getUser()
  const user = authData.user
  if (!user) return null

  const { data, error } = await supabase
    .from('seller_accounts')
    .select('business_name, country_name, phone, iso_alpha2')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error || !data) return null

  return {
    businessName: data.business_name,
    email: user.email ?? '',
    countryName: data.country_name,
    phone: data.phone,
    isoAlpha2: String(data.iso_alpha2 ?? ''),
  }
}

export async function fetchSellerKycSubmission(): Promise<{
  submission: SellerKycSubmission | null
  error: string | null
}> {
  if (!supabase) return { submission: null, error: 'Supabase is not configured.' }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError) return { submission: null, error: authError.message }
  const user = authData.user
  if (!user) return { submission: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('seller_kyc_submissions')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error) return { submission: null, error: error.message }
  if (!data) return { submission: null, error: null }

  return {
    submission: {
      userId: data.user_id,
      kycId: data.kyc_id,
      status: data.status,
      businessType: data.business_type,
      businessName: data.business_name,
      businessAddress: data.business_address ?? '',
      addressLine1: data.business_address_line_1 ?? data.business_address ?? '',
      addressLine2: data.business_address_line_2 ?? '',
      city: data.business_city ?? '',
      stateProvince: data.business_state_province ?? '',
      postalCode: data.business_postal_code ?? '',
      country: data.business_address_country ?? '',
      submittedAt: data.submitted_at ?? '',
      rejectionReason: data.rejection_reason,
      kycStep: Number(data.kyc_step ?? 1),
    },
    error: null,
  }
}

export async function fetchSellerKycDocuments(): Promise<{
  documents: SellerKycDocument[]
  error: string | null
}> {
  if (!supabase) return { documents: [], error: 'Supabase is not configured.' }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError) return { documents: [], error: authError.message }
  const user = authData.user
  if (!user) return { documents: [], error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('seller_kyc_documents')
    .select('storage_path, file_name, mime_type')
    .eq('user_id', user.id)

  if (error) return { documents: [], error: error.message }
  if (!data) return { documents: [], error: 'No response from server.' }

  return {
    documents: data.map((row) => ({
      storagePath: row.storage_path,
      fileName: row.file_name,
      mimeType: row.mime_type,
    })),
    error: null,
  }
}
