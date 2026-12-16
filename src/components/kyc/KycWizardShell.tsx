import type { ReactNode } from 'react'

type KycWizardShellProps = {
  children: ReactNode
}

export function KycWizardShell({ children }: KycWizardShellProps) {
  return (
    <section className="kyc-wizard">
      <div className="kyc-wizard__content">{children}</div>
    </section>
  )
}

type KycWizardNavProps = {
  onBack?: () => void
  onNext?: () => void
  backLabel?: string
  nextLabel?: string
  nextDisabled?: boolean
  saving?: boolean
}

export function KycWizardNav({
  onBack,
  onNext,
  backLabel = 'Back',
  nextLabel = 'Next',
  nextDisabled = false,
  saving = false,
}: KycWizardNavProps) {
  return (
    <div className="kyc-wizard__nav">
      {onBack ? (
        <button type="button" className="seller-secondary-action" onClick={onBack} disabled={saving}>
          {backLabel}
        </button>
      ) : (
        <span />
      )}
      {onNext ? (
        <button type="button" className="seller-primary-action" disabled={nextDisabled || saving} onClick={onNext}>
          {saving ? 'Saving...' : nextLabel}
        </button>
      ) : null}
    </div>
  )
}
