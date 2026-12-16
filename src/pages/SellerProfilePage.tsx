import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { SellerDashboardShell } from '../components/SellerDashboardShell'
import { SellerProfileSettingsLayout } from '../components/SellerProfileSettingsLayout'
import { fetchSellerAccountProfile } from '../lib/sellerKyc'

export function SellerProfilePage() {
  const { pathname } = useLocation()
  const [profile, setProfile] = useState({ businessName: '', email: '', countryName: '', phone: '' })
  const [loading, setLoading] = useState(true)
  const isBankDetails = pathname === '/seller/profile/bank-details'
  const isTaxDetails = pathname === '/seller/profile/tax-details'
  const activeSection = isBankDetails ? 'bank' : isTaxDetails ? 'tax' : 'profile'

  useEffect(() => {
    let active = true

    fetchSellerAccountProfile()
      .then((accountProfile) => {
        if (!active) return
        if (accountProfile) setProfile(accountProfile)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return (
      <SellerDashboardShell>
        <SellerProfileSettingsLayout activeSection={activeSection}>
          <p>Loading seller profile...</p>
        </SellerProfileSettingsLayout>
      </SellerDashboardShell>
    )
  }

  return (
    <SellerDashboardShell>
      <SellerProfileSettingsLayout activeSection={activeSection}>
        {isBankDetails ? (
          <section className="seller-console-card seller-profile-bank-card">
            <div className="seller-console-card__header">
              <div>
                <h2>Bank Details</h2>
                <p>Enter the bank account information for your seller payouts.</p>
              </div>
            </div>
            <form className="seller-profile-bank-form" onSubmit={(event) => event.preventDefault()}>
              <label>
                Name / Business Name
                <input autoComplete="name" placeholder="Enter account or business name" />
              </label>
              <label>
                Account No.
                <input autoComplete="off" placeholder="Enter account number" />
              </label>
              <label>
                IFSC / IBAN / SWIFT Code
                <input autoCapitalize="characters" autoComplete="off" placeholder="Enter IFSC, IBAN, or SWIFT code" />
              </label>
              <label>
                Bank Name
                <input autoComplete="organization" placeholder="Enter bank name" />
              </label>
              <p className="seller-profile-bank-note" role="note">
                UI preview only. Bank details are not saved yet.
              </p>
              <button type="button" className="seller-primary-action" disabled>
                Save bank details
              </button>
            </form>
          </section>
        ) : isTaxDetails ? (
          <section className="seller-console-card seller-profile-bank-card">
            <div className="seller-console-card__header">
              <div>
                <h2>Tax Details</h2>
                <p>Add the tax information associated with your seller business.</p>
              </div>
            </div>
            <form className="seller-profile-bank-form" onSubmit={(event) => event.preventDefault()}>
              <label>
                Business name
                <input autoComplete="organization" placeholder="Enter registered business name" />
              </label>
              <label>
                Tax identification type
                <select defaultValue="">
                  <option value="" disabled>Select tax type</option>
                  <option value="gstin">GSTIN</option>
                  <option value="vat">VAT</option>
                  <option value="tin">TIN</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>
                Tax identification number
                <input autoComplete="off" placeholder="Enter tax identification number" />
              </label>
              <label>
                Country
                <input autoComplete="country-name" placeholder="Enter country" />
              </label>
              <p className="seller-profile-bank-note" role="note">
                UI preview only. Tax details are not saved yet.
              </p>
              <button type="button" className="seller-primary-action" disabled>
                Save tax details
              </button>
            </form>
          </section>
        ) : (
          <section className="seller-console-card seller-profile-account-card">
            <div className="seller-console-card__header">
              <div>
                <h2>Account details</h2>
                <p>Signup information linked to your seller account.</p>
              </div>
            </div>
            <div className="seller-status-list">
              <div><strong>Business name</strong><span>{profile.businessName || '—'}</span></div>
              <div><strong>Email</strong><span>{profile.email || '—'}</span></div>
              <div><strong>Phone</strong><span>{profile.phone || '—'}</span></div>
              <div><strong>Country</strong><span>{profile.countryName || '—'}</span></div>
            </div>
          </section>
        )}
      </SellerProfileSettingsLayout>
    </SellerDashboardShell>
  )
}
