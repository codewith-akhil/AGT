import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { KycSuccessDialog } from '../components/kyc/KycSuccessDialog'
import { KycWizardNav, KycWizardShell } from '../components/kyc/KycWizardShell'
import { SellerDashboardShell } from '../components/SellerDashboardShell'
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
import { fetchSellerWorkflow, type SellerWorkflowState } from '../lib/sellerWorkflow'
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
    ])
    .then(([workflowState, accountProfile, emailResult, submissionResult, documentsResult]) => {
        if (!active) return

        setWorkflow(workflowState)
      const loadErrors = [
        emailResult.error,
        submissionResult.error,
        documentsResult.error,
      ].filter((message): message is string => Boolean(message))
      if (loadErrors.length > 0) {
        setLoadError(true)
        setError(loadErrors.join(' '))
      }

        const nextDraft = createEmptyKycDraft()
        nextDraft.email = emailResult.email
        if (accountProfile) nextDraft.businessName = accountProfile.businessName

      const submission = submissionResult.submission
        if (submission) {
          nextDraft.businessName = submission.businessName
          nextDraft.businessType = submission.businessType
          nextDraft.businessAddress = submission.businessAddress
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

  if (loading || !workflow) {
    return (
      <SellerDashboardShell>
        <p>Loading KYC verification...</p>
      </SellerDashboardShell>
    )
  }

  if (!stepParam) {
    const resumeStep = readOnly
      ? TOTAL_KYC_STEPS
      : Math.min(Math.max(draft.kycStep, 1), TOTAL_KYC_STEPS)
    return <Navigate to={`/seller/kyc/step/${resumeStep}`} replace />
  }

  return (
    <SellerDashboardShell>
      {error ? <div className="auth-message auth-message--error">{error}</div> : null}
      {rejectionReason ? (
        <div className="auth-message auth-message--error">
          KYC rejected: {rejectionReason}. Update your details and resubmit.
        </div>
      ) : null}

      <KycWizardShell currentStep={currentStep}>
        {currentStep === 1 ? (
          <KycStepBusiness draft={draft} disabled={readOnly || loadError} onChange={patchDraft} />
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
