import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

type SellerProfileSettingsLayoutProps = {
  activeSection: 'profile' | 'kyc' | 'warehouse' | 'bank'
  children: ReactNode
}

const profileSections = [
  { label: 'Profile Details', to: '/seller/profile', section: 'profile' },
  { label: 'KYC', to: '/seller/kyc', section: 'kyc' },
  { label: 'Warehouse', to: '/seller/warehouse', section: 'warehouse' },
  { label: 'Bank Details', to: '/seller/profile/bank-details', section: 'bank' },
] as const

export function SellerProfileSettingsLayout({ activeSection, children }: SellerProfileSettingsLayoutProps) {
  return (
    <div className="seller-profile-settings">
      <nav className="seller-profile-settings__nav" aria-label="Profile settings">
        {profileSections.map((item) => (
          <NavLink
            key={item.section}
            to={item.to}
            end={item.section === 'profile' || item.section === 'bank'}
            className={`seller-profile-settings__link${activeSection === item.section ? ' seller-profile-settings__link--active' : ''}`}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="seller-profile-settings__content">{children}</div>
    </div>
  )
}
