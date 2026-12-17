import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SellerDashboardShell } from '../components/SellerDashboardShell'
import { buildCategoryTree, fetchCategoryTaxonomy, getHsnFromTree } from '../lib/catalogCategories'

export function SellerProductInformationPage() {
  const navigate = useNavigate()
  const [categoryTree, setCategoryTree] = useState<ReturnType<typeof buildCategoryTree>>({})
  const [loading, setLoading] = useState(true)
  const [categoryName, setCategoryName] = useState('')
  const [subCategoryName, setSubCategoryName] = useState('')
  const [productTypeName, setProductTypeName] = useState('')
  const [productName, setProductName] = useState('')

  useEffect(() => {
    let active = true

    fetchCategoryTaxonomy()
      .then((rows) => {
        if (active) setCategoryTree(buildCategoryTree(rows))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const categoryNames = useMemo(
    () => Object.keys(categoryTree).sort((left, right) => left.localeCompare(right)),
    [categoryTree],
  )

  const subCategoryNames = useMemo(
    () => categoryName ? Object.keys(categoryTree[categoryName] ?? {}).sort((left, right) => left.localeCompare(right)) : [],
    [categoryName, categoryTree],
  )

  const productTypes = useMemo(
    () => categoryName && subCategoryName
      ? categoryTree[categoryName]?.[subCategoryName]?.productTypes ?? []
      : [],
    [categoryName, subCategoryName, categoryTree],
  )

  const hsnCode = getHsnFromTree(categoryTree, categoryName, subCategoryName, productTypeName)

  const handleCategoryChange = (value: string) => {
    const nextSubCategory = Object.keys(categoryTree[value] ?? {}).sort((left, right) => left.localeCompare(right))[0] ?? ''
    const nextProductType = categoryTree[value]?.[nextSubCategory]?.productTypes[0] ?? ''
    setCategoryName(value)
    setSubCategoryName(nextSubCategory)
    setProductTypeName(nextProductType)
  }

  const handleSubCategoryChange = (value: string) => {
    const nextProductType = categoryTree[categoryName]?.[value]?.productTypes[0] ?? ''
    setSubCategoryName(value)
    setProductTypeName(nextProductType)
  }

  return (
    <SellerDashboardShell title="Add product" hidePageHeading>
      <section className="seller-product-information">
        <div className="seller-product-information__header">
          <div>
            <span>Step 1 of 5</span>
            <h1>Product information</h1>
          </div>
          <button type="button" className="seller-secondary-action" onClick={() => navigate('/seller/dashboard')}>
            Cancel
          </button>
        </div>

        {loading ? (
          <p className="seller-product-information__loading">Loading categories...</p>
        ) : (
          <form className="seller-product-information__form" onSubmit={(event) => event.preventDefault()}>
            <label>
              Category
              <select value={categoryName} onChange={(event) => handleCategoryChange(event.target.value)}>
                <option value="">Select category</option>
                {categoryNames.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>

            <label>
              Subcategory
              <select
                value={subCategoryName}
                disabled={!categoryName}
                onChange={(event) => handleSubCategoryChange(event.target.value)}
              >
                <option value="">Select subcategory</option>
                {subCategoryNames.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>

            <label>
              Product type
              <select
                value={productTypeName}
                disabled={!subCategoryName}
                onChange={(event) => setProductTypeName(event.target.value)}
              >
                <option value="">Select product type</option>
                {productTypes.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>

            <label>
              HSN code
              <input value={productTypeName ? hsnCode : ''} readOnly placeholder="Auto generated" />
            </label>

            <label className="seller-product-information__full">
              Product name
              <input
                value={productName}
                onChange={(event) => setProductName(event.target.value)}
                placeholder="Enter product name"
              />
            </label>

            <div className="seller-product-information__actions">
              <button type="button" className="seller-secondary-action" onClick={() => navigate('/seller/dashboard')}>
                Back
              </button>
              <button type="button" className="seller-primary-action" disabled={!categoryName || !subCategoryName || !productTypeName || !productName.trim()}>
                Continue
              </button>
            </div>
          </form>
        )}
      </section>
    </SellerDashboardShell>
  )
}
