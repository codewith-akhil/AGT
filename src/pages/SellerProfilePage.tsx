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
        <SellerProfileSettingsLayout activeSection={isBankDetails ? 'bank' : 'profile'}>
          <p>Loading seller profile...</p>
        </SellerProfileSettingsLayout>
      </SellerDashboardShell>
    )
  }

  return (
    <SellerDashboardShell>
      <SellerProfileSettingsLayout activeSection={isBankDetails ? 'bank' : 'profile'}>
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
                Account holder name
                <input autoComplete="name" placeholder="Enter account holder name" />
              </label>
              <label>
                Bank name
                <input autoComplete="organization" placeholder="Enter bank name" />
              </label>
              <label>
                Account number
                <input inputMode="numeric" autoComplete="off" placeholder="Enter account number" />
              </label>
              <label>
                IFSC / SWIFT code
                <input autoCapitalize="characters" autoComplete="off" placeholder="Enter IFSC / SWIFT code" />
              </label>
              <p className="seller-profile-bank-note" role="note">
                UI preview only. Bank details are not saved yet.
              </p>
              <button type="button" className="seller-primary-action" disabled>
                Save bank details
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
