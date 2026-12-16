import { downloadKycVerificationPdf } from '../lib/downloadKycPdf'
import type { KycDetail, KycQueueItem } from '../lib/adminApprovals'

type AdminKycVerificationFormProps = {
  item: KycQueueItem
  detail: KycDetail | null
  documentUrls: Record<string, string>
  loading?: boolean
  onApprove?: () => void
  onReject?: () => void
}

function formatSubmissionDateTime(iso: string) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function FormField({ label, value }: { label: string; value: string }) {
  return (
    <div className="kyc-form-field">
      <span className="kyc-form-field__label">{label}</span>
      <span className="kyc-form-field__value">{value || '—'}</span>
    </div>
  )
}

export function AdminKycVerificationForm({
  item,
  detail,
  documentUrls,
  loading = false,
  onApprove,
  onReject,
}: AdminKycVerificationFormProps) {
  const submission = detail?.submission ?? {}
  const documents = detail?.documents ?? []
  const businessAddress = String(submission.business_address ?? item.businessAddress) || 'Not provided'
  const submittedAt = item.submittedAt || String(submission.submitted_at ?? '')
  const statusLabel = item.status.replaceAll('_', ' ').toUpperCase()
  const canDecide = item.status === 'pending' && onApprove && onReject

  return (
    <article className="kyc-verification-form">
      <header className="kyc-verification-form__header">
        <div className="kyc-verification-form__header-top">
          <h2 className="kyc-verification-form__title">KYC VERIFICATION FORM</h2>
          <button
            type="button"
            className="admin-btn admin-btn--sm admin-btn--ghost"
            disabled={loading}
            onClick={() => downloadKycVerificationPdf(item, detail)}
          >
            Download PDF
          </button>
        </div>
        <div className="kyc-verification-form__meta">
          <div className="kyc-verification-form__meta-left">
            <p>
              <strong>KYC ID:</strong> {item.kycId}
            </p>
            <p>
              <strong>Date &amp; Time:</strong> {formatSubmissionDateTime(submittedAt)}
            </p>
          </div>
          <div className="kyc-verification-form__meta-right">
            <span className={`kyc-verification-form__status kyc-verification-form__status--${item.status}`}>
              {statusLabel}
            </span>
          </div>
        </div>
      </header>

      {loading ? (
        <p className="kyc-verification-form__loading">Loading verification details...</p>
      ) : (
        <>
          <section className="kyc-form-section">
            <h3 className="kyc-form-section__title">Business details</h3>
            <div className="kyc-form-section__grid">
              <FormField label="Business name" value={item.businessName} />
              <FormField label="Business type" value={item.businessType} />
              <FormField label="Business address" value={businessAddress} />
              <FormField label="Email" value={item.sellerEmail || detail?.sellerEmail || ''} />
            </div>
          </section>

          {documents.length > 0 && (
            <section className="kyc-form-section">
              <h3 className="kyc-form-section__title">Uploaded KYC documents</h3>
              <div className="kyc-form-documents">
                {documents.map((doc) => {
                  const url = documentUrls[doc.storagePath]
                  const isImage = doc.mimeType?.startsWith('image/')

                  return (
                    <figure key={doc.storagePath} className="kyc-form-documents__item">
                      <figcaption>Business address proof</figcaption>
                      {url && isImage ? (
                        <a href={url} target="_blank" rel="noreferrer">
                          <img src={url} alt={doc.fileName} />
                        </a>
                      ) : url ? (
                        <a href={url} target="_blank" rel="noreferrer" className="kyc-form-documents__link">
                          View {doc.fileName}
                        </a>
                      ) : (
                        <span className="kyc-form-documents__missing">Preview unavailable</span>
                      )}
                    </figure>
                  )
                })}
              </div>
            </section>
          )}

          {item.status === 'rejected' && item.rejectionReason ? (
            <section className="kyc-form-section kyc-form-section--rejection">
              <h3 className="kyc-form-section__title">Rejection reason</h3>
              <p>{item.rejectionReason}</p>
            </section>
          ) : null}

          {canDecide ? (
            <footer className="kyc-verification-form__actions">
              <button type="button" className="kyc-form-btn kyc-form-btn--approve" onClick={onApprove}>
                Approve KYC
              </button>
              <button type="button" className="kyc-form-btn kyc-form-btn--reject" onClick={onReject}>
                Reject KYC
              </button>
            </footer>
          ) : null}

          <footer className="kyc-verification-form__decision">
            <strong>Approval status</strong>
            <span className={`kyc-verification-form__status kyc-verification-form__status--${item.status}`}>
              {statusLabel}
            </span>
            {item.status === 'approved' || item.status === 'rejected' ? (
              <p>
                <strong>Reviewed on:</strong> {formatSubmissionDateTime(item.reviewedAt ?? '')}
              </p>
            ) : null}
          </footer>
        </>
      )}
    </article>
  )
}
