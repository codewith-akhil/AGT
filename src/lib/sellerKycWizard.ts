import { type SellerKycDocument } from './sellerKyc'
import { supabase } from './supabase'

export const KYC_WIZARD_STEP_LABELS = ['Business details', 'Address proof'] as const

export const TOTAL_KYC_STEPS = KYC_WIZARD_STEP_LABELS.length

export type SellerKycDraft = {
  businessName: string
  businessType: string
  addressLine1: string
  addressLine2: string
  city: string
  stateProvince: string
  postalCode: string
  country: string
  email: string
  kycStep: number
}

export function createEmptyKycDraft(country = ''): SellerKycDraft {
  return {
    businessName: '',
    businessType: 'Individual',
    addressLine1: '',
    addressLine2: '',
    city: '',
    stateProvince: '',
    postalCode: '',
    country,
    email: '',
    kycStep: 1,
  }
}

type MutationResult = { ok: true; kycId?: string; submittedAt?: string } | { ok: false; message: string }

function draftToPayload(draft: SellerKycDraft) {
  return {
    businessName: draft.businessName,
    businessType: draft.businessType,
    addressLine1: draft.addressLine1,
    addressLine2: draft.addressLine2,
    city: draft.city,
    stateProvince: draft.stateProvince,
    postalCode: draft.postalCode,
    country: draft.country,
  }
}

export function validateKycStep1(draft: SellerKycDraft): string | null {
  if (!draft.email.trim()) return 'Email address is required.'
  if (!draft.businessName.trim()) return 'Business name is required.'
  if (!draft.businessType.trim()) return 'Type of business is required.'
  if (!draft.addressLine1.trim()) return 'Address line 1 is required.'
  if (!draft.city.trim()) return 'City is required.'
  if (!draft.stateProvince.trim()) return 'State or province is required.'
  if (!draft.postalCode.trim()) return 'Postal code is required.'
  if (!draft.country.trim()) return 'Country is required.'
  return null
}

export function validateKycStep2(document: SellerKycDocument | null): string | null {
  if (!document) return 'Upload your business address proof before submitting.'
  return null
}

export async function saveSellerKycDraftStep(
  step: number,
  draft: SellerKycDraft,
): Promise<MutationResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not configured.' }

  const { data, error } = await supabase.rpc('save_seller_kyc_draft', {
    p_step: step,
    p_payload: draftToPayload(draft),
  })

  if (error) return { ok: false, message: error.message }
  return { ok: true, kycId: String(data?.kycId ?? '') }
}

export async function submitSellerKycForApproval(
  draft: SellerKycDraft,
  document: SellerKycDocument | null,
): Promise<MutationResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not configured.' }

  const validationError = validateKycStep1(draft) ?? validateKycStep2(document)
  if (validationError) return { ok: false, message: validationError }

  const { data, error } = await supabase.rpc('submit_seller_kyc_for_approval', {
    p_payload: draftToPayload(draft),
  })

  if (error) return { ok: false, message: error.message }
  return {
    ok: true,
    kycId: String(data?.kycId ?? ''),
    submittedAt: String(data?.submittedAt ?? new Date().toISOString()),
  }
}

export async function upsertSellerKycDocument(doc: SellerKycDocument): Promise<MutationResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not configured.' }

  const { data: authData } = await supabase.auth.getUser()
  const user = authData.user
  if (!user) return { ok: false, message: 'You must be signed in.' }

  const { error } = await supabase.from('seller_kyc_documents').upsert(
    {
      user_id: user.id,
      storage_path: doc.storagePath,
      file_name: doc.fileName,
      mime_type: doc.mimeType,
    },
    { onConflict: 'user_id' },
  )

  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function deleteSellerKycDocument(storagePath?: string): Promise<MutationResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not configured.' }

  const { data: authData } = await supabase.auth.getUser()
  const user = authData.user
  if (!user) return { ok: false, message: 'You must be signed in.' }

  if (storagePath) {
    const { error } = await supabase.storage.from('seller-kyc').remove([storagePath])
    if (error) return { ok: false, message: error.message }
  }

  const { error } = await supabase
    .from('seller_kyc_documents')
    .delete()
    .eq('user_id', user.id)

  if (error) return { ok: false, message: error.message }
  return { ok: true }
}
