import type { SellerKycDraft } from '../../lib/sellerKycWizard'
import type { SellerCountryOption } from '../../lib/sellerCountries'

function RequiredMark() {
  return <span className="kyc-form-required" aria-hidden="true"> *</span>
}

type KycStepBusinessProps = {
  draft: SellerKycDraft
  countries: SellerCountryOption[]
  disabled: boolean
  onChange: (patch: Partial<SellerKycDraft>) => void
}

export function KycStepBusiness({ draft, countries, disabled, onChange }: KycStepBusinessProps) {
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
          Address line 1<RequiredMark />
          <input
            value={draft.addressLine1}
            disabled={disabled}
            autoComplete="address-line1"
            placeholder="Building, street, locality"
            onChange={(event) => onChange({ addressLine1: event.target.value })}
            required
          />
        </label>
        <label className="checkout-form__full">
          Address line 2 <span className="kyc-form-optional">(optional)</span>
          <input
            value={draft.addressLine2}
            disabled={disabled}
            autoComplete="address-line2"
            placeholder="Apartment, suite, floor, landmark"
            onChange={(event) => onChange({ addressLine2: event.target.value })}
          />
        </label>
        <label>
          City<RequiredMark />
          <input
            value={draft.city}
            disabled={disabled}
            autoComplete="address-level2"
            onChange={(event) => onChange({ city: event.target.value })}
            required
          />
        </label>
        <label>
          State / Province<RequiredMark />
          <input
            value={draft.stateProvince}
            disabled={disabled}
            autoComplete="address-level1"
            onChange={(event) => onChange({ stateProvince: event.target.value })}
            required
          />
        </label>
        <label>
          Postal code<RequiredMark />
          <input
            value={draft.postalCode}
            disabled={disabled}
            autoComplete="postal-code"
            onChange={(event) => onChange({ postalCode: event.target.value })}
            required
          />
        </label>
        <label>
          Country<RequiredMark />
          <select
            value={draft.country}
            disabled={disabled}
            autoComplete="country-name"
            onChange={(event) => onChange({ country: event.target.value })}
            required
          >
            <option value="">Select country</option>
            {draft.country && !countries.some((country) => country.country_name === draft.country) ? (
              <option value={draft.country}>{draft.country}</option>
            ) : null}
            {countries.map((country) => (
              <option key={country.id} value={country.country_name}>
                {country.country_name}
              </option>
            ))}
          </select>
        </label>
        <label className="checkout-form__full">
          Email address<RequiredMark />
          <input type="email" value={draft.email} disabled readOnly required />
        </label>
      </form>
    </section>
  )
}
