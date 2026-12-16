import { KycUploadField } from '../../components/kyc/KycUploadField'
import type { SellerKycDocument } from '../../lib/sellerKyc'

type KycStepAddressProofProps = {
  document: SellerKycDocument | null
  uploadProgress: number
  disabled: boolean
  onUpload: (file: File) => Promise<void>
  onDelete: () => Promise<void>
}

export function KycStepAddressProof({
  document,
  uploadProgress,
  disabled,
  onUpload,
  onDelete,
}: KycStepAddressProofProps) {
  return (
    <section className="seller-console-card">
      <div className="seller-console-card__header">
        <div>
          <h2>Business address proof</h2>
          <p>Upload one document that verifies the business address provided.</p>
        </div>
      </div>
      <div className="kyc-upload-grid kyc-upload-grid--wizard">
        <KycUploadField
          label="Business address proof"
          required
          fileName={document?.fileName}
          mimeType={document?.mimeType}
          storagePath={document?.storagePath}
          progress={uploadProgress || (document ? 100 : 0)}
          disabled={disabled}
          onUpload={onUpload}
          onDelete={onDelete}
        />
      </div>
    </section>
  )
}
