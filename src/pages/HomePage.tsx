import { CategoryNav } from '../components/CategoryNav'
import { FeaturedProducts } from '../components/FeaturedProducts'
import { TrendingNow } from '../components/TrendingNow'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function HomePage() {
  const { isSignedIn, accountType } = useAuth()
  const showSellerCta = !isSignedIn || accountType === 'buyer'

  return (
    <>
      <CategoryNav />
      <FeaturedProducts />
      <TrendingNow />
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
