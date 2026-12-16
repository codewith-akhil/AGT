import { CategoryNav } from '../components/CategoryNav'
import { HomepageProductSection } from '../components/HomepageProductSection'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function HomePage() {
  const { isSignedIn, accountType } = useAuth()
  const showSellerCta = !isSignedIn || accountType === 'buyer'

  return (
    <>
      <CategoryNav />
      <HomepageProductSection
        section="featured"
        title="Shades of Luxury"
        badge="SPONSORED"
        emptyTitle="No featured products yet"
        emptyMessage="Published marketplace listings will appear here."
        linkTo="/sale"
      />
      <HomepageProductSection
        section="hot-deals"
        title="Hot Deals in Lingerie"
        emptyTitle="No hot deals yet"
        emptyMessage="Hot-deal lingerie listings will appear here."
        linkTo="/sale"
      />
      <HomepageProductSection
        section="trending"
        title="Daily Wear Dresses"
        emptyTitle="No trending products yet"
        emptyMessage="Daily-wear dress listings will appear here."
        linkTo="/sale"
      />
      <HomepageProductSection
        section="genz-zone"
        title="Gen Z Zone"
        emptyTitle="No Gen Z products yet"
        emptyMessage="Gen Z listings will appear here."
        linkTo="/sale"
      />
      {showSellerCta && (
        <section className="home-seller-cta">
          <div className="container">
            <div className="home-seller-cta__inner">
              <h2>Start Selling on AGTRENZ</h2>
              <p>Join successful sellers and grow your business globally.</p>
              <Link to="/sellerslandingpage">Get Started Now</Link>
            </div>
          </div>
        </section>
      )}
    </>
  )
}
