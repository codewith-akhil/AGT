import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { KycSuccessDialog } from '../components/kyc/KycSuccessDialog'
import { KycWizardNav, KycWizardShell } from '../components/kyc/KycWizardShell'
import { SellerDashboardShell } from '../components/SellerDashboardShell'
import { SellerProfileSettingsLayout } from '../components/SellerProfileSettingsLayout'
import { fetchSellerCountryOptions, type SellerCountryOption } from '../lib/sellerCountries'
import {
  fetchSellerAccountProfile,
  fetchSellerKycEmail,
  fetchSellerKycDocuments,
  fetchSellerKycSubmission,
  type SellerKycDocument,
} from '../lib/sellerKyc'
import {
  createEmptyKycDraft,
  deleteSellerKycDocument,
  saveSellerKycDraftStep,
  submitSellerKycForApproval,
  TOTAL_KYC_STEPS,
  upsertSellerKycDocument,
  validateKycStep1,
  validateKycStep2,
  type SellerKycDraft,
} from '../lib/sellerKycWizard'
import { uploadKycDocument, validateKycDocumentFile } from '../lib/sellerStorage'
import { defaultWorkflowState, fetchSellerWorkflow, type SellerWorkflowState } from '../lib/sellerWorkflow'
import { KycStepAddressProof } from './kyc/KycStepAddressProof'
import { KycStepBusiness } from './kyc/KycStepBusiness'

function parseStep(value: string | undefined) {
  const step = Number.parseInt(value ?? '1', 10)
  if (!Number.isFinite(step) || step < 1 || step > TOTAL_KYC_STEPS) return 1
  return step
}

export function SellerKycVerificationPage() {
  const navigate = useNavigate()
  const { step: stepParam } = useParams()
  const currentStep = parseStep(stepParam)

  const [workflow, setWorkflow] = useState<SellerWorkflowState | null>(null)
  const [draft, setDraft] = useState<SellerKycDraft>(createEmptyKycDraft())
  const [countries, setCountries] = useState<SellerCountryOption[]>([])
  const [document, setDocument] = useState<SellerKycDocument | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [kycId, setKycId] = useState('')
  const [rejectionReason, setRejectionReason] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [successOpen, setSuccessOpen] = useState(false)
  const [submittedAt, setSubmittedAt] = useState('')

  const readOnly = workflow?.kycStatus === 'pending' || workflow?.kycStatus === 'approved'

  const goToStep = useCallback(
    (step: number) => navigate(`/seller/kyc/step/${step}`),
    [navigate],
  )

  const patchDraft = useCallback((patch: Partial<SellerKycDraft>) => {
    setDraft((current) => ({ ...current, ...patch }))
  }, [])

  useEffect(() => {
    let active = true

    Promise.all([
      fetchSellerWorkflow(),
      fetchSellerAccountProfile(),
      fetchSellerKycEmail(),
      fetchSellerKycSubmission(),
      fetchSellerKycDocuments(),
      fetchSellerCountryOptions(),
    ])
      .then(([workflowState, accountProfile, emailResult, submissionResult, documentsResult, countryOptions]) => {
        if (!active) return

        setCountries(countryOptions)
        const loadErrors = [
          emailResult.error,
          submissionResult.error,
          documentsResult.error,
        ].filter((message): message is string => Boolean(message))
        if (loadErrors.length > 0) {
          setLoadError(true)
          setError(loadErrors.join(' '))
        }

        const nextDraft = createEmptyKycDraft(accountProfile?.countryName ?? '')
        nextDraft.email = emailResult.email
        if (accountProfile) nextDraft.businessName = accountProfile.businessName

        const submission = submissionResult.submission
        setWorkflow({
          ...workflowState,
          kycId: submission?.kycId ?? workflowState.kycId,
          kycStatus: submission?.status ?? workflowState.kycStatus,
          rejectionReason: submission?.rejectionReason ?? workflowState.rejectionReason,
        })

        if (submission) {
          nextDraft.businessName = submission.businessName
          nextDraft.businessType = submission.businessType
          nextDraft.addressLine1 = submission.addressLine1
          nextDraft.addressLine2 = submission.addressLine2
          nextDraft.city = submission.city
          nextDraft.stateProvince = submission.stateProvince
          nextDraft.postalCode = submission.postalCode
          nextDraft.country = submission.country || accountProfile?.countryName || ''
          nextDraft.kycStep = submission.kycStep
          setKycId(submission.kycId)
          setRejectionReason(submission.rejectionReason)
        } else if (workflowState.kycId) {
          setKycId(workflowState.kycId)
        }

        setDraft(nextDraft)
        setDocument(documentsResult.documents[0] ?? null)
      })
      .catch((loadFailure: unknown) => {
        if (!active) return
        setWorkflow(defaultWorkflowState)
        setLoadError(true)
        setError(
          loadFailure instanceof Error
            ? `Unable to load KYC information: ${loadFailure.message}`
            : 'Unable to load KYC information.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleUpload = async (file: File) => {
    if (readOnly || loadError) return

    setError('')
    const validationError = validateKycDocumentFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    setUploadProgress(20)
    const upload = await uploadKycDocument(file)
    if (!upload.ok) {
      setUploadProgress(0)
      setError(upload.message)
      return
    }

    setUploadProgress(70)
    const nextDocument: SellerKycDocument = {
      storagePath: upload.storagePath,
      fileName: upload.fileName,
      mimeType: upload.mimeType,
    }
    const saved = await upsertSellerKycDocument(nextDocument)
    if (!saved.ok) {
      setUploadProgress(0)
      setError(saved.message)
      return
    }

    setDocument(nextDocument)
    setUploadProgress(100)
  }

  const handleDelete = async () => {
    if (readOnly) return

    const result = await deleteSellerKycDocument(document?.storagePath)
    if (!result.ok) {
      setError(result.message)
      return
    }

    setDocument(null)
    setUploadProgress(0)
  }

  const handleNext = async () => {
    if (loadError) return
    setError('')
    if (readOnly) {
      goToStep(2)
      return
    }

    const validationError = validateKycStep1(draft)
    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    const result = await saveSellerKycDraftStep(1, draft)
    setSaving(false)

    if (!result.ok) {
      setError(result.message)
      return
    }

    if (result.kycId) setKycId(result.kycId)
    patchDraft({ kycStep: 2 })
    goToStep(2)
  }

  const handleSubmit = async () => {
    if (loadError) return
    setError('')
    const validationError = validateKycStep2(document)
    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    const result = await submitSellerKycForApproval(draft, document)
    setSaving(false)

    if (!result.ok) {
      setError(result.message)
      return
    }

    const nextWorkflow = await fetchSellerWorkflow()
    setWorkflow(nextWorkflow)
    if (result.kycId) setKycId(result.kycId)
    setSubmittedAt(result.submittedAt ?? new Date().toISOString())
    setSuccessOpen(true)
  }

  if (!loading && !stepParam) {
    const resumeStep = readOnly
      ? TOTAL_KYC_STEPS
      : Math.min(Math.max(draft.kycStep, 1), TOTAL_KYC_STEPS)
    return <Navigate to={`/seller/kyc/step/${resumeStep}`} replace />
  }

  return (
    <SellerDashboardShell>
      <SellerProfileSettingsLayout activeSection="kyc">
        <div className="seller-kyc-page">
          {loading ? (
            <section className="seller-console-card kyc-loading-card" aria-busy="true" aria-live="polite">
              <div className="kyc-loading-card__line kyc-loading-card__line--title" />
              <div className="kyc-loading-card__line kyc-loading-card__line--copy" />
              <div className="kyc-loading-card__fields">
                <div className="kyc-loading-card__line" />
                <div className="kyc-loading-card__line" />
                <div className="kyc-loading-card__line kyc-loading-card__line--full" />
              </div>
              <span className="sr-only">Loading verification form</span>
            </section>
          ) : (
            <>
              {error ? <div className="auth-message auth-message--error">{error}</div> : null}
              {rejectionReason ? (
                <div className="auth-message auth-message--error">
                  KYC rejected: {rejectionReason}. Update your details and resubmit.
                </div>
              ) : null}

              {workflow?.kycStatus === 'approved' ? (
                <section className="seller-verified-state" aria-label="Verified KYC details">
                  <div className="seller-verified-state__banner">
                    <span className="seller-verified-state__check" aria-hidden="true">✓</span>
                    <div>
                      <h2>KYC Verified</h2>
                      <p>Your business information has been approved.</p>
                    </div>
                    <strong className="seller-verified-state__badge">VERIFIED</strong>
                  </div>

                  <div className="seller-verified-state__grid">
                    <article className="seller-verified-details-card">
                      <h3>Business Details</h3>
                      <dl>
                        <div><dt>Business name</dt><dd>{draft.businessName || '—'}</dd></div>
                        <div><dt>Business type</dt><dd>{draft.businessType || '—'}</dd></div>
                        <div><dt>Email</dt><dd>{draft.email || '—'}</dd></div>
                      </dl>
                    </article>

                    <article className="seller-verified-details-card">
                      <h3>Registered Address</h3>
                      <address>
                        {[draft.addressLine1, draft.addressLine2, draft.city, draft.stateProvince, draft.postalCode, draft.country]
                          .filter(Boolean)
                          .join(', ')}
                      </address>
                    </article>

                    <article className="seller-verified-details-card seller-verified-details-card--document">
                      <h3>Address Proof</h3>
                      {document ? (
                        <p>{document.fileName}</p>
                      ) : (
                        <p>No document name available.</p>
                      )}
                      <span>Verified document</span>
                    </article>
                  </div>
                </section>
              ) : (
              <KycWizardShell>
                {currentStep === 1 ? (
                  <KycStepBusiness
                    draft={draft}
                    countries={countries}
                    disabled={readOnly || loadError}
                    onChange={patchDraft}
                  />
                ) : (
                  <KycStepAddressProof
                    document={document}
                    uploadProgress={uploadProgress}
                    disabled={readOnly || loadError}
                    onUpload={handleUpload}
                    onDelete={handleDelete}
                  />
                )}

                {currentStep === 1 ? (
                  <KycWizardNav onNext={handleNext} nextDisabled={loadError} saving={saving} />
                ) : (
                  <KycWizardNav
                    onBack={() => goToStep(1)}
                    onNext={readOnly ? undefined : handleSubmit}
                    nextLabel="Submit for approval"
                    nextDisabled={loadError}
                    saving={saving}
                  />
                )}
              </KycWizardShell>
              )}
            </>
          )}
        </div>
      </SellerProfileSettingsLayout>

      <KycSuccessDialog
        open={successOpen}
        kycId={kycId}
        submittedAt={submittedAt}
        onClose={() => {
          setSuccessOpen(false)
          goToStep(2)
        }}
      />
    </SellerDashboardShell>
  )
}
