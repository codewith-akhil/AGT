import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SellerDashboardShell } from '../components/SellerDashboardShell'
import { fetchSellerAccountProfile } from '../lib/sellerKyc'
import { fetchSellerWorkflow, type SellerWorkflowState } from '../lib/sellerWorkflow'

export function SellerProfilePage() {
  const [profile, setProfile] = useState({ businessName: '', email: '', countryName: '', phone: '' })
  const [workflow, setWorkflow] = useState<SellerWorkflowState | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    Promise.all([fetchSellerAccountProfile(), fetchSellerWorkflow()])
      .then(([accountProfile, workflowState]) => {
        if (!active) return
        if (accountProfile) setProfile(accountProfile)
        setWorkflow(workflowState)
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
      <section className="seller-profile-page">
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

        <nav className="seller-profile-links" aria-label="Profile setup">
          <Link to="/seller/kyc" className="seller-profile-link">
            <span className="seller-profile-link__content">
              <strong>KYC Verification</strong>
              <span>Manage your business details and verification documents.</span>
            </span>
            <span className={`seller-profile-link__status${workflow?.kycStatus === 'approved' ? ' seller-profile-link__status--complete' : ''}`}>
              {workflow?.kycStatus === 'approved'
                ? 'Approved'
                : workflow?.kycStatus === 'pending'
                  ? 'In review'
                  : workflow?.kycStatus === 'rejected'
                    ? 'Action needed'
                    : 'Continue'}
            </span>
            <span className="seller-profile-link__arrow" aria-hidden="true">→</span>
          </Link>
          <Link to="/seller/warehouse" className="seller-profile-link">
            <span className="seller-profile-link__content">
              <strong>Warehouse</strong>
              <span>Manage your pickup address and operating hours.</span>
            </span>
            <span className={`seller-profile-link__status${workflow?.warehouseCompleted ? ' seller-profile-link__status--complete' : ''}`}>
              {workflow?.warehouseCompleted ? 'Complete' : 'Set up'}
            </span>
            <span className="seller-profile-link__arrow" aria-hidden="true">→</span>
          </Link>
        </nav>
      </section>
    </SellerDashboardShell>
  )
}
