import type { SellerKycDraft } from '../../lib/sellerKycWizard'

function RequiredMark() {
  return <span className="kyc-form-required" aria-hidden="true"> *</span>
}

type KycStepBusinessProps = {
  draft: SellerKycDraft
  disabled: boolean
  onChange: (patch: Partial<SellerKycDraft>) => void
}

export function KycStepBusiness({ draft, disabled, onChange }: KycStepBusinessProps) {
  return (
    <section className="seller-console-card kyc-address-card">
      <div className="seller-console-card__header">
        <div>
          <h2>Business details</h2>
          <p>Provide your business information and registered address.</p>
        </div>
      </div>
      <form className="checkout-form checkout-form--grid kyc-address-form">
        <label>
          Business name<RequiredMark />
          <input
            value={draft.businessName}
            disabled={disabled}
            onChange={(event) => onChange({ businessName: event.target.value })}
            required
          />
        </label>
        <label>
          Type of business<RequiredMark />
          <select
            value={draft.businessType}
            disabled={disabled}
            onChange={(event) => onChange({ businessType: event.target.value })}
            required
          >
            <option>Individual</option>
            <option>Proprietorship</option>
            <option>Partnership</option>
            <option>Private Limited</option>
            <option>LLP</option>
          </select>
        </label>
        <label className="checkout-form__full">
          Business address<RequiredMark />
          <textarea
            value={draft.businessAddress}
            disabled={disabled}
            onChange={(event) => onChange({ businessAddress: event.target.value })}
            rows={4}
            required
          />
        </label>
        <label className="checkout-form__full">
          Email address<RequiredMark />
          <input type="email" value={draft.email} disabled readOnly required />
        </label>
      </form>
    </section>
  )
}
