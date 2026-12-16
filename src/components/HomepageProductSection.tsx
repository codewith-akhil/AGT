import { useEffect, useState } from 'react'
import { PanelEmptyState } from './PanelEmptyState'
import { ProductCard } from './ProductCard'
import { SectionHeader } from './SectionHeader'
import {
  fetchHighlightSectionProducts,
  type HighlightSection,
} from '../lib/storefrontHighlights'
import type { Product } from '../data/products'

type HomepageProductSectionProps = {
  section: HighlightSection
  title: string
  emptyTitle: string
  emptyMessage: string
  badge?: string
  linkTo?: string
}

export function HomepageProductSection({
  section,
  title,
  emptyTitle,
  emptyMessage,
  badge,
  linkTo,
}: HomepageProductSectionProps) {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    fetchHighlightSectionProducts(section)
      .then((rows) => {
        if (active) setProducts(rows)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [section])

  return (
    <section className="products-section">
      <div className="container">
        <SectionHeader title={title} badge={badge} linkTo={linkTo} />
        {loading ? (
          <p>Loading {title.toLowerCase()} products...</p>
        ) : products.length > 0 ? (
          <div className="products-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <PanelEmptyState title={emptyTitle} message={emptyMessage} />
        )}
      </div>
    </section>
  )
}
