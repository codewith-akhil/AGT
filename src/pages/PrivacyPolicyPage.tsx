import { PrivacyPolicyBody } from '../components/legal/PrivacyPolicyBody'

export function PrivacyPolicyPage() {
  return (
    <section className="simple-page simple-page--bento">
      <div className="container simple-page__inner">
        <article className="admin-bento__cell admin-bento__cell--wide seller-agreement-document seller-agreement-document--public">
          <div className="admin-bento__head seller-agreement-document__head">
            <div>
              <span className="seller-agreement-document__eyebrow">Legal</span>
              <h2>Privacy Policy</h2>
              <p>How AGTRENZ collects, uses, stores, shares, and protects your personal information.</p>
            </div>
          </div>
          <PrivacyPolicyBody />
        </article>
      </div>
    </section>
  )
}
