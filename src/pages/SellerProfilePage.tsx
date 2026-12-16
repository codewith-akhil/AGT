import { useEffect, useState } from 'react'
import { SellerDashboardShell } from '../components/SellerDashboardShell'
import { fetchSellerAccountProfile } from '../lib/sellerKyc'

export function SellerProfilePage() {
  const [profile, setProfile] = useState({ businessName: '', email: '', countryName: '', phone: '' })
  const [loading, setLoading] = useState(true)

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
        <p>Loading seller profile...</p>
      </SellerDashboardShell>
    )
  }

  return (
    <SellerDashboardShell>
      <section className="seller-console-grid seller-console-grid--profile">
        <section className="seller-console-card">
          <div className="seller-console-card__header">
            <div>
              <h2>Account details</h2>
              <p>Signup information linked to your seller account.</p>
            </div>
            <span className="seller-badge seller-badge--success">Email verified</span>
          </div>
          <div className="seller-status-list">
            <div><strong>Business name</strong><span>{profile.businessName || '—'}</span></div>
            <div><strong>Email</strong><span>{profile.email || '—'}</span></div>
            <div><strong>Phone</strong><span>{profile.phone || '—'}</span></div>
            <div><strong>Country</strong><span>{profile.countryName || '—'}</span></div>
          </div>
        </section>

      </section>
    </SellerDashboardShell>
  )
}
