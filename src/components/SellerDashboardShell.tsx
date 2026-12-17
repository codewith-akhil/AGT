import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BellIcon, MenuIcon, XIcon } from './Icons'
import { useAuth } from '../context/AuthContext'

const sellerNavItems = [
  { label: 'Dashboard', to: '/seller/dashboard' },
  { label: 'Profile', to: '/seller/profile' },
  { label: 'Products', to: '/seller/products' },
  { label: 'Orders', to: '/seller/orders' },
  { label: 'Wallet', to: '/seller/wallet' },
  { label: 'Help', to: '/seller/help' },
  { label: 'Terms & Policies', to: '/seller/terms-policies' },
]

const SellerDashboardLayoutContext = createContext(false)

function resolveSellerPageTitle(pathname: string) {
  if (pathname.startsWith('/seller/kyc')) return 'KYC Verification'
  if (pathname === '/seller/warehouse') return 'Warehouse'
  if (pathname === '/seller/profile/bank-details') return 'Bank Details'
  if (pathname === '/seller/profile/tax-details') return 'Tax Details'
  if (pathname === '/seller/products') return 'Products'
  if (pathname.startsWith('/seller/products/new/') || /^\/seller\/products\/\d+\/edit/.test(pathname)) return 'Add product'
  if (/^\/seller\/orders\/\d+$/.test(pathname)) return 'Order details'
  if (pathname === '/seller/agreement') return 'Seller Agreement'
  if (pathname === '/seller/notifications') return 'Notifications'

  const item = sellerNavItems.find((nav) => pathname === nav.to || pathname.startsWith(`${nav.to}/`))
  return item?.label ?? 'Seller Central'
}

export function SellerDashboardLayout() {
  const { pathname } = useLocation()
  const showPageHeading = [
    '/seller/dashboard',
    '/seller/products',
    '/seller/orders',
    '/seller/wallet',
    '/seller/help',
    '/seller/notifications',
  ].includes(pathname)

  return (
    <SellerDashboardLayoutContext.Provider value>
      <SellerDashboardShell
        layout
        hidePageHeading={!showPageHeading}
        contentClassName={pathname.startsWith('/seller/orders') ? 'seller-console__content--orders' : ''}
      >
        <Outlet />
      </SellerDashboardShell>
    </SellerDashboardLayoutContext.Provider>
  )
}

type SellerDashboardShellProps = {
  layout?: boolean
  title?: string
  subtitle?: string
  hidePageHeading?: boolean
  headerActionLeft?: ReactNode
  headerAction?: ReactNode
  contentClassName?: string
  children: ReactNode
}

export function SellerDashboardShell({
  layout = false,
  title,
  subtitle,
  hidePageHeading = true,
  headerActionLeft,
  headerAction,
  contentClassName = '',
  children,
}: SellerDashboardShellProps) {
  const isInsideLayout = useContext(SellerDashboardLayoutContext)
  if (isInsideLayout && !layout) return <>{children}</>

  return (
    <SellerDashboardShellFrame
      title={title}
      subtitle={subtitle}
      hidePageHeading={hidePageHeading}
      headerActionLeft={headerActionLeft}
      headerAction={headerAction}
      contentClassName={contentClassName}
    >
      {children}
    </SellerDashboardShellFrame>
  )
}

function SellerDashboardShellFrame({
  title,
  subtitle,
  hidePageHeading = true,
  headerActionLeft,
  headerAction,
  contentClassName = '',
  children,
}: Omit<SellerDashboardShellProps, 'layout'>) {
  const { signOutFromConsole } = useAuth()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const pageTitle = title ?? resolveSellerPageTitle(pathname)
  const resolvedHeaderAction = headerAction ?? (
    pathname === '/seller/orders' ? (
      <Link to="/seller/how-to-pack" className="seller-console__header-link">
        How to pack
      </Link>
    ) : undefined
  )
  const mainContentClass = [
    'seller-console__content',
    'seller-console__content--bento',
    hidePageHeading ? 'seller-console__content--flush' : '',
    contentClassName,
  ]
    .filter(Boolean)
    .join(' ')

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawerOpen])

  const closeDrawer = () => setDrawerOpen(false)

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? 'seller-console__link seller-console__link--active' : 'seller-console__link'

  return (
    <section className="seller-console seller-console--bento">
      <button
        type="button"
        className={`seller-console__drawer-backdrop${drawerOpen ? ' seller-console__drawer-backdrop--open' : ''}`}
        aria-label="Close navigation menu"
        onClick={closeDrawer}
      />

      <aside
        className={`seller-console__drawer${drawerOpen ? ' seller-console__drawer--open' : ''}`}
        aria-hidden={!drawerOpen}
      >
        <div className="seller-console__drawer-head">
          <Link to="/seller/dashboard" className="seller-console__brand" onClick={closeDrawer}>
            <span>AG</span>Sellers Portal
          </Link>
          <button type="button" className="seller-console__drawer-close" onClick={closeDrawer} aria-label="Close menu">
            <XIcon />
          </button>
        </div>
        <nav className="seller-console__nav" aria-label="Seller dashboard navigation">
          {sellerNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/seller/kyc' ? false : undefined}
              onClick={closeDrawer}
              className={navLinkClass}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button type="button" className="seller-console__signout" onClick={() => void signOutFromConsole()}>
          Sign out
        </button>
      </aside>

      <aside className="seller-console__sidebar" aria-label="Seller desktop navigation">
        <Link to="/seller/dashboard" className="seller-console__brand" aria-label="Sellers Portal">
          <span>AG</span>Sellers Portal
        </Link>

        <nav className="seller-console__nav" aria-label="Seller dashboard navigation">
          {sellerNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/seller/kyc' ? false : undefined}
              className={navLinkClass}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <button type="button" className="seller-console__signout" onClick={() => void signOutFromConsole()}>
          Sign out
        </button>
      </aside>

      <div className="seller-console__workspace">
        <header
          className={`seller-console__bar seller-console__mobile-bar${headerActionLeft ? ' seller-console__mobile-bar--leading' : ''}`}
        >
          <button
            type="button"
            className="seller-console__menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
          >
            <MenuIcon />
          </button>

          {headerActionLeft ? (
            <div className="seller-console__mobile-leading">{headerActionLeft}</div>
          ) : null}

          <h1 className="seller-console__mobile-title">{pageTitle}</h1>

          <div className="seller-console__mobile-actions">
            {resolvedHeaderAction}
            <Link to="/seller/notifications" className="seller-console__mobile-bell" aria-label="Notifications">
              <BellIcon />
              <span>3</span>
            </Link>
          </div>
        </header>

        <header className="seller-console__bar seller-console__header seller-console__header--desktop">
          <div className="seller-console__header-actions">
            {headerActionLeft}
            {resolvedHeaderAction}
            <Link to="/seller/notifications" className="seller-console__notification" aria-label="Notifications">
              <BellIcon />
              <strong>3</strong>
            </Link>
          </div>
        </header>

        <div className="seller-console__scroll">
          <main className={mainContentClass}>
            {!hidePageHeading ? (
              <div className="seller-console__page-heading">
                <h1>{pageTitle}</h1>
                {subtitle ? <p>{subtitle}</p> : null}
              </div>
            ) : null}
            {children}
          </main>
        </div>

      </div>
    </section>
  )
}
