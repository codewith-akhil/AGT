import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { PageLoadingState } from './PageLoadingState'
import { resolveRouteAccess } from '../lib/routeAccess'

type RouteAccessGuardProps = {
  children: ReactNode
}

export function RouteAccessGuard({ children }: RouteAccessGuardProps) {
  const location = useLocation()
  const [decision, setDecision] = useState<{
    pathname: string
    status: 'loading' | 'allowed' | 'denied'
    redirectPath?: string
  }>({ pathname: '', status: 'loading' })

  useEffect(() => {
    let active = true

    void resolveRouteAccess(location.pathname).then((result) => {
      if (!active) return

      setDecision({
        pathname: location.pathname,
        status: result.allowed ? 'allowed' : 'denied',
        redirectPath: result.redirectPath,
      })
    })

    return () => {
      active = false
    }
  }, [location.pathname])

  const isSameSellerSectionTransition =
    location.pathname.startsWith('/seller/')
    && decision.pathname.startsWith('/seller/')
    && decision.status === 'allowed'
  const decisionIsCurrent = decision.pathname === location.pathname

  if (!decisionIsCurrent && !isSameSellerSectionTransition) {
    return <PageLoadingState label="Checking access…" />
  }

  if (decisionIsCurrent && decision.status === 'loading') {
    return <PageLoadingState label="Checking access…" />
  }

  if (decisionIsCurrent && decision.status === 'denied') {
    return <Navigate to={decision.redirectPath ?? '/'} replace state={{ accessDenied: true }} />
  }

  return <>{children}</>
}
