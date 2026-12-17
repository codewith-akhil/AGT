import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SellerDashboardShell } from '../components/SellerDashboardShell'
import { SellerProfileSettingsLayout } from '../components/SellerProfileSettingsLayout'
import { StatusMessageDialog } from '../components/StatusMessageDialog'
import { WarehouseConfirmLocationDialog } from '../components/WarehouseConfirmLocationDialog'
import { WarehouseLocationMap } from '../components/WarehouseLocationMap'
import { detectLocationWithOpenCage, forwardGeocodeWithOpenCage } from '../lib/opencage'
import { lookupPincode } from '../lib/pincodeLookup'
import { fetchSellerAccountProfile } from '../lib/sellerKyc'
import {
  fetchSellerWarehouse,
  saveSellerWarehouse,
  WAREHOUSE_ADDRESS_LINE_ERROR,
  validateWarehouseContactPhone,
  validateWarehouseAddressLine1,
} from '../lib/sellerWarehouse'
import { fetchSellerWorkflow, type SellerWorkflowState } from '../lib/sellerWorkflow'
import { fetchWarehouseFormOptions, type WarehouseFormOptions } from '../lib/warehouseFormOptions'

function isIndianSeller(isoAlpha2: string) {
  return isoAlpha2.toUpperCase() === 'IN'
}

export function SellerWarehousePage() {
  const navigate = useNavigate()
  const [workflow, setWorkflow] = useState<SellerWorkflowState | null>(null)
  const [options, setOptions] = useState<WarehouseFormOptions | null>(null)
  const [addressTagId, setAddressTagId] = useState('')
  const [addressLine1, setAddressLine1] = useState('')
  const [locationSearchQuery, setLocationSearchQuery] = useState('')
  const [locationMethod, setLocationMethod] = useState<'manual' | 'present'>('manual')
  const [landmark, setLandmark] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [city, setCity] = useState('')
  const [stateName, setStateName] = useState('')
  const [countryName, setCountryName] = useState('')
  const [sellerIsoAlpha2, setSellerIsoAlpha2] = useState('')
  const [latitude, setLatitude] = useState<number | null>(null)
  const [longitude, setLongitude] = useState<number | null>(null)
  const [locationLabel, setLocationLabel] = useState('')
  const [pendingLocation, setPendingLocation] = useState<{
    latitude: number
    longitude: number
    locationLabel: string
    city: string
    state: string
    country: string
    addressLine1?: string
    postalCode?: string
  } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactRoleId, setContactRoleId] = useState('')
  const [alternateContactName, setAlternateContactName] = useState('')
  const [alternateContactPhone, setAlternateContactPhone] = useState('')
  const [alternateContactEmail, setAlternateContactEmail] = useState('')
  const [alternateContactRoleId, setAlternateContactRoleId] = useState('')
  const [operationalDays, setOperationalDays] = useState<string[]>([])
  const [openingTime, setOpeningTime] = useState('')
  const [closingTime, setClosingTime] = useState('')
  const [isSupplierAddress, setIsSupplierAddress] = useState(false)
  const [supplierName, setSupplierName] = useState('')
  const [supplierGstin, setSupplierGstin] = useState('')
  const [shiprocketPickupLocationName, setShiprocketPickupLocationName] = useState('')
  const [addressLineError, setAddressLineError] = useState('')
  const [pincodeLoading, setPincodeLoading] = useState(false)
  const [pincodeHint, setPincodeHint] = useState('')
  const [locationLoading, setLocationLoading] = useState(false)
  const [addressLocateLoading, setAddressLocateLoading] = useState(false)
  const [locationFetchError, setLocationFetchError] = useState('')
  const [locationNotice, setLocationNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [isWarehouseLocked, setIsWarehouseLocked] = useState(false)
  const [statusDialog, setStatusDialog] = useState<{
    title: string
    message: string
    variant: 'success' | 'error'
  } | null>(null)

  const isIndiaWarehouse = useMemo(
    () => isIndianSeller(sellerIsoAlpha2) || countryName.trim().toLowerCase() === 'india',
    [sellerIsoAlpha2, countryName],
  )

  useEffect(() => {
    let active = true

    Promise.all([
      fetchSellerWorkflow(),
      fetchSellerWarehouse(),
      fetchWarehouseFormOptions(),
      fetchSellerAccountProfile(),
    ])
      .then(([workflowState, warehouse, formOptions, accountProfile]) => {
        if (!active) return
        setWorkflow(workflowState)
        setOptions(formOptions)

        if (accountProfile) {
          setSellerIsoAlpha2(accountProfile.isoAlpha2)
          if (!warehouse) {
            if (accountProfile.countryName) setCountryName(accountProfile.countryName)
            if (accountProfile.phone) setContactPhone(accountProfile.phone)
          }
        }

        if (warehouse) {
          setAddressTagId(warehouse.addressTagId ? String(warehouse.addressTagId) : '')
          setAddressLine1(warehouse.addressLine1)
          setLocationSearchQuery(warehouse.addressLine1 || warehouse.locationLabel)
          setLandmark(warehouse.landmark)
          setPostalCode(warehouse.postalCode)
          setCity(warehouse.city)
          setStateName(warehouse.stateName)
          setCountryName(warehouse.countryName || accountProfile?.countryName || '')
          setLatitude(warehouse.latitude)
          setLongitude(warehouse.longitude)
          setLocationLabel(warehouse.locationLabel)
          setContactName(warehouse.contactName)
          setContactEmail(warehouse.contactEmail)
          setContactPhone(warehouse.contactPhone)
          setContactRoleId(warehouse.contactRoleId ? String(warehouse.contactRoleId) : '')
          setAlternateContactName(warehouse.alternateContactName)
          setAlternateContactPhone(warehouse.alternateContactPhone)
          setAlternateContactEmail(warehouse.alternateContactEmail)
          setAlternateContactRoleId(warehouse.alternateContactRoleId ? String(warehouse.alternateContactRoleId) : '')
          setOperationalDays(warehouse.operationalDays)
          setOpeningTime(warehouse.openingTime)
          setClosingTime(warehouse.closingTime)
          setIsSupplierAddress(warehouse.isSupplierAddress)
          setSupplierName(warehouse.supplierName)
          setSupplierGstin(warehouse.supplierGstin)
          setShiprocketPickupLocationName(warehouse.shiprocketPickupLocationName)
          setIsWarehouseLocked(warehouse.isCompleted)
        } else if (formOptions.addressTags[0]) {
          setAddressTagId(String(formOptions.addressTags[0].id))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isIndiaWarehouse || isWarehouseLocked) {
      setPincodeHint('')
      return
    }

    const normalized = postalCode.replace(/\D/g, '')
    if (normalized.length !== 6) {
      setPincodeHint('')
      return
    }

    let active = true
    setPincodeLoading(true)
    setPincodeHint('')

    void lookupPincode(normalized).then((result) => {
      if (!active) return

      setPincodeLoading(false)
      if (!result) {
        setPincodeHint('Pincode lookup found no match. Enter city and state manually.')
        return
      }

      setCity(result.city)
      setStateName(result.state)
      setCountryName(result.country)
    })

    return () => {
      active = false
    }
  }, [postalCode, isIndiaWarehouse, isWarehouseLocked])

  const toggleOperationalDay = (dayCode: string) => {
    if (isWarehouseLocked) return
    setOperationalDays((current) =>
      current.includes(dayCode) ? current.filter((code) => code !== dayCode) : [...current, dayCode],
    )
  }

  const handleAddressLine1Change = (value: string) => {
    if (isWarehouseLocked) return
    setAddressLine1(value)
    setLocationSearchQuery(value)
    setLatitude(null)
    setLongitude(null)
    setLocationLabel('')
    if (!value.trim()) {
      setAddressLineError('')
      return
    }

    setAddressLineError(validateWarehouseAddressLine1(value) ? '' : WAREHOUSE_ADDRESS_LINE_ERROR)
  }

  const handleConfirmedAddressChange = (value: string) => {
    if (isWarehouseLocked) return
    setAddressLine1(value)
    setAddressLineError(validateWarehouseAddressLine1(value) ? '' : WAREHOUSE_ADDRESS_LINE_ERROR)
  }

  const applyDetectedLocation = (location: {
    latitude: number
    longitude: number
    locationLabel: string
    city: string
    state: string
    country: string
    addressLine1?: string
    postalCode?: string
  }) => {
    if (isWarehouseLocked) return
    setPendingLocation(location)
    setConfirmOpen(true)
  }

  const showSaveDialog = (title: string, message: string, variant: 'success' | 'error') => {
    setStatusDialog({ title, message, variant })
  }

  const handleFetchCurrentLocation = async () => {
    if (isWarehouseLocked) return

    setLocationFetchError('')
    setLocationNotice('')
    setLocationLoading(true)

    const result = await detectLocationWithOpenCage()
    setLocationLoading(false)

    if (!result.ok) {
      setLocationFetchError(result.message)
      return
    }

    if (result.notice) {
      setLocationNotice(result.notice)
    }

    applyDetectedLocation({
      latitude: result.location.latitude,
      longitude: result.location.longitude,
      locationLabel: result.location.locationLabel,
      city: result.location.city,
      state: result.location.state,
      country: result.location.country,
      addressLine1: result.location.addressLine1,
      postalCode: result.location.postalCode,
    })
  }

  const handleLocateFromAddress = async () => {
    if (isWarehouseLocked) return

    setLocationFetchError('')
    setLocationNotice('')

    const query = locationSearchQuery.trim()
    if (query.trim().length < 3) {
      setLocationFetchError('Enter a building, street, or area to search for its location.')
      return
    }

    setAddressLocateLoading(true)
    const result = await forwardGeocodeWithOpenCage(query)
    setAddressLocateLoading(false)

    if (!result.ok) {
      setLocationFetchError(result.message)
      return
    }

    applyDetectedLocation({
      latitude: result.location.latitude,
      longitude: result.location.longitude,
      locationLabel: result.location.locationLabel,
      city: result.location.city,
      state: result.location.state,
      country: result.location.country,
      addressLine1: result.location.addressLine1,
      postalCode: result.location.postalCode,
    })
  }

  const handleConfirmLocation = () => {
    if (!pendingLocation || isWarehouseLocked) return

    setLatitude(pendingLocation.latitude)
    setLongitude(pendingLocation.longitude)
    setLocationLabel(pendingLocation.locationLabel)
    if (pendingLocation.addressLine1) {
      setAddressLine1(pendingLocation.addressLine1)
      setLocationSearchQuery(pendingLocation.addressLine1)
    }
    if (locationMethod === 'present') {
      const currentAddress = pendingLocation.addressLine1 || pendingLocation.locationLabel
      setAddressLine1(currentAddress)
      setLocationSearchQuery(currentAddress)
      setPostalCode(pendingLocation.postalCode ?? '')
    } else {
      if (pendingLocation.addressLine1 && !addressLine1.trim()) {
        setAddressLine1(pendingLocation.addressLine1)
        setLocationSearchQuery(pendingLocation.addressLine1)
      }
      if (pendingLocation.postalCode) setPostalCode(pendingLocation.postalCode)
    }
    if (pendingLocation.city) setCity(pendingLocation.city)
    if (pendingLocation.state) setStateName(pendingLocation.state)
    if (pendingLocation.country) setCountryName(pendingLocation.country)

    setLocationFetchError('')

    setConfirmOpen(false)
    setPendingLocation(null)
  }

  const handleWhatsAppVerification = () => {
    if (!validateWarehouseContactPhone(contactPhone, sellerIsoAlpha2)) {
      setLocationFetchError(
        isIndianSeller(sellerIsoAlpha2)
          ? 'Enter a valid 10-digit mobile number first.'
          : 'Enter a valid mobile number first.',
      )
      return
    }

    const message = `I need help verifying my warehouse pickup location. My contact number is ${contactPhone}. I will share my current location in this chat.`
    window.open(
      `https://wa.me/917736122139?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const handleSaveWarehouse = async () => {
    if (isWarehouseLocked) return

    if (!validateWarehouseAddressLine1(addressLine1)) {
      setAddressLineError(WAREHOUSE_ADDRESS_LINE_ERROR)
      showSaveDialog('Could not save warehouse', WAREHOUSE_ADDRESS_LINE_ERROR, 'error')
      return
    }

    if (latitude == null || longitude == null || !locationLabel.trim()) {
      showSaveDialog(
        'Could not save warehouse',
        'Fetch and confirm your location on the map before saving.',
        'error',
      )
      return
    }

    setSaving(true)

    const result = await saveSellerWarehouse({
      addressTagId: Number(addressTagId),
      addressLine1,
      landmark,
      postalCode,
      city,
      stateName,
      countryName,
      latitude,
      longitude,
      locationLabel,
      contactName,
      contactEmail,
      contactPhone,
      contactRoleId: Number(contactRoleId),
      alternateContactName,
      alternateContactPhone,
      alternateContactEmail,
      alternateContactRoleId: alternateContactRoleId ? Number(alternateContactRoleId) : null,
      operationalDays,
      openingTime,
      closingTime,
      isSupplierAddress,
      supplierName,
      supplierGstin,
      shiprocketPickupLocationName,
    }, { sellerIsoAlpha2 })

    setSaving(false)

    if (!result.ok) {
      showSaveDialog('Could not save warehouse', result.message, 'error')
      return
    }

    const nextWorkflow = await fetchSellerWorkflow()
    setWorkflow(nextWorkflow)
    setIsWarehouseLocked(true)
    showSaveDialog(
      'Warehouse saved',
      'Warehouse verified and saved. Product listing is now unlocked.',
      'success',
    )
  }

  if (loading || !workflow || !options) {
    return (
      <SellerDashboardShell>
        <SellerProfileSettingsLayout activeSection="warehouse">
          <p>Loading warehouse...</p>
        </SellerProfileSettingsLayout>
      </SellerDashboardShell>
    )
  }

  if (workflow.kycStatus !== 'approved') {
    return (
      <SellerDashboardShell>
        <SellerProfileSettingsLayout activeSection="warehouse">
          <section className="seller-console-card seller-gate-card">
            <h2>Warehouse setup locked</h2>
            <p>Your KYC must be approved by admin before you can add warehouse address and fulfillment settings.</p>
            <div className="seller-status-list">
              <div><strong>KYC ID</strong><span>{workflow.kycId || 'Not submitted'}</span></div>
              <div><strong>KYC status</strong><span>{workflow.kycStatus.replace('_', ' ')}</span></div>
            </div>
            <Link to="/seller/kyc" className="seller-primary-action seller-profile-kyc-link">
              Open KYC verification
            </Link>
          </section>
        </SellerProfileSettingsLayout>
      </SellerDashboardShell>
    )
  }

  if (isWarehouseLocked) {
    return (
      <SellerDashboardShell>
        <SellerProfileSettingsLayout activeSection="warehouse">
          <section className="seller-verified-state" aria-label="Verified warehouse details">
            <div className="seller-verified-state__banner">
              <span className="seller-verified-state__check" aria-hidden="true">✓</span>
              <div>
                <h2>Warehouse Verified</h2>
                <p>Your pickup address has been verified and saved.</p>
              </div>
              <strong className="seller-verified-state__badge">VERIFIED</strong>
            </div>

            <div className="seller-verified-state__grid">
              <div className="seller-verified-details">
                <article className="seller-verified-details-card">
                  <h3>Pickup Address</h3>
                  <dl>
                    <div><dt>Address tag</dt><dd>{options.addressTags.find((tag) => String(tag.id) === addressTagId)?.label || '—'}</dd></div>
                    <div><dt>Complete address</dt><dd>{addressLine1 || '—'}</dd></div>
                    <div><dt>Landmark</dt><dd>{landmark || '—'}</dd></div>
                    <div><dt>Pincode</dt><dd>{postalCode || '—'}</dd></div>
                    <div><dt>City</dt><dd>{city || '—'}</dd></div>
                    <div><dt>State</dt><dd>{stateName || '—'}</dd></div>
                    <div><dt>Country</dt><dd>{countryName || '—'}</dd></div>
                  </dl>
                </article>

                <article className="seller-verified-details-card">
                  <h3>Primary Contact</h3>
                  <dl>
                    <div><dt>Name</dt><dd>{contactName || '—'}</dd></div>
                    <div><dt>Email</dt><dd>{contactEmail || '—'}</dd></div>
                    <div><dt>Mobile</dt><dd>{contactPhone || '—'}</dd></div>
                    <div><dt>Role</dt><dd>{options.contactRoles.find((role) => String(role.id) === contactRoleId)?.label || '—'}</dd></div>
                  </dl>
                </article>
              </div>

              <div className="seller-verified-map">
                <h3>Location</h3>
                <WarehouseLocationMap latitude={latitude} longitude={longitude} locationLabel={locationLabel} />
              </div>
            </div>
          </section>
        </SellerProfileSettingsLayout>
      </SellerDashboardShell>
    )
  }

  return (
    <SellerDashboardShell>
      <SellerProfileSettingsLayout activeSection="warehouse">
        <section className="seller-console-grid seller-warehouse-page">
          <article className="seller-console-card seller-warehouse-card">
          {isWarehouseLocked ? (
            <p className="warehouse-locked-notice">
              Warehouse saved and verified. Details can no longer be edited.
            </p>
          ) : null}

          <form
            className={`seller-warehouse-form${isWarehouseLocked ? ' seller-warehouse-form--locked' : ''}`}
            onSubmit={(event) => event.preventDefault()}
          >
            <section className="warehouse-address-section">
              <h2>Address Details</h2>

              <div className="warehouse-address-tags" role="group" aria-label="Address type">
                {options.addressTags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className={`warehouse-address-tag${addressTagId === String(tag.id) ? ' warehouse-address-tag--selected' : ''}`}
                    disabled={isWarehouseLocked}
                    aria-pressed={addressTagId === String(tag.id)}
                    onClick={() => setAddressTagId(String(tag.id))}
                  >
                    {tag.label}
                  </button>
                ))}
              </div>

              <fieldset className="warehouse-location-choice">
                <legend>Do you want to use your present location?</legend>
                <label>
                  <input
                    type="radio"
                    name="warehouse-location-method"
                    value="present"
                    checked={locationMethod === 'present'}
                    disabled={isWarehouseLocked}
                    onChange={() => {
                      setLocationMethod('present')
                      setLocationFetchError('')
                    }}
                  />
                  <span>Yes, use my present location</span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="warehouse-location-method"
                    value="manual"
                    checked={locationMethod === 'manual'}
                    disabled={isWarehouseLocked}
                    onChange={() => {
                      setLocationMethod('manual')
                      setLocationFetchError('')
                    }}
                  />
                  <span>No, I will add the location manually</span>
                </label>
              </fieldset>

              {locationMethod === 'present' ? (
                <div className="warehouse-whatsapp-panel">
                  <label htmlFor="warehouse-location-phone">Mobile number</label>
                  <div className="warehouse-whatsapp-panel__phone">
                    <span aria-hidden="true">{isIndiaWarehouse ? '+91' : '+'}</span>
                    <input
                      id="warehouse-location-phone"
                      value={contactPhone}
                      disabled={isWarehouseLocked}
                      onChange={(event) => {
                        const digits = event.target.value.replace(/\D/g, '')
                        setContactPhone(isIndianSeller(sellerIsoAlpha2) ? digits.slice(0, 10) : digits.slice(0, 15))
                      }}
                      inputMode="numeric"
                      placeholder="Enter mobile number"
                    />
                  </div>
                  <div className="warehouse-whatsapp-panel__actions">
                    <button
                      type="button"
                      className="warehouse-whatsapp-button"
                      disabled={isWarehouseLocked}
                      onClick={handleWhatsAppVerification}
                    >
                      Verify Via WhatsApp
                    </button>
                    <button
                      type="button"
                      className="warehouse-retry-button"
                      disabled={isWarehouseLocked || locationLoading}
                      onClick={() => void handleFetchCurrentLocation()}
                    >
                      {locationLoading ? 'Retrying...' : 'Retry'}
                    </button>
                  </div>
                  <p className="warehouse-field-hint">
                    WhatsApp opens seller support. Share your location there, then use Retry to confirm it here.
                  </p>
                </div>
              ) : (
                <div className="warehouse-manual-location">
                  {locationLabel ? (
                    <div className="warehouse-confirmed-layout">
                      <div className="warehouse-confirmed-fields">
                        <h3><span aria-hidden="true">‹</span> Please Type Your Address</h3>
                        <label htmlFor="warehouse-address-line">
                          Complete address
                          <input
                            id="warehouse-address-line"
                            value={addressLine1}
                            disabled={isWarehouseLocked}
                            onChange={(event) => handleConfirmedAddressChange(event.target.value)}
                            placeholder="House/Floor No., Building Name or Street"
                          />
                        </label>
                        {addressLineError ? <span className="warehouse-field-error">{addressLineError}</span> : null}
                        <label htmlFor="warehouse-landmark">
                          Landmark
                          <input
                            id="warehouse-landmark"
                            value={landmark}
                            disabled={isWarehouseLocked}
                            onChange={(event) => setLandmark(event.target.value)}
                          />
                        </label>
                        <div className="warehouse-confirmed-fields__row">
                          <label htmlFor="warehouse-postal-code">
                            {isIndiaWarehouse ? 'Pincode' : 'Postal code'}
                            <input
                              id="warehouse-postal-code"
                              value={postalCode}
                              disabled={isWarehouseLocked}
                              onChange={(event) => {
                                const value = event.target.value
                                setPostalCode(isIndiaWarehouse ? value.replace(/\D/g, '').slice(0, 6) : value.slice(0, 20))
                              }}
                              inputMode={isIndiaWarehouse ? 'numeric' : 'text'}
                            />
                          </label>
                          <label>
                            City
                            <input value={city} disabled={isWarehouseLocked} onChange={(event) => setCity(event.target.value)} />
                          </label>
                          <label>
                            State
                            <input value={stateName} disabled={isWarehouseLocked} onChange={(event) => setStateName(event.target.value)} />
                          </label>
                        </div>
                        <label>
                          Country
                          <input value={countryName} disabled={isWarehouseLocked} onChange={(event) => setCountryName(event.target.value)} />
                        </label>
                        {pincodeLoading ? <span className="warehouse-field-hint">Looking up city and state...</span> : null}
                        {pincodeHint ? <span className="warehouse-field-error">{pincodeHint}</span> : null}
                      </div>
                      <div className="warehouse-confirmed-map">
                        <WarehouseLocationMap
                          latitude={latitude}
                          longitude={longitude}
                          locationLabel={locationLabel}
                          showMapControls
                        />
                        {!isWarehouseLocked ? (
                          <button
                            type="button"
                            className="warehouse-edit-location"
                            onClick={() => {
                              setLatitude(null)
                              setLongitude(null)
                              setLocationLabel('')
                            }}
                          >
                            Edit Location
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <>
                      <label htmlFor="warehouse-location-search">Search your pickup address</label>
                      <div className="warehouse-location-search">
                        <input
                          id="warehouse-location-search"
                          value={locationSearchQuery}
                          disabled={isWarehouseLocked}
                          onChange={(event) => handleAddressLine1Change(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              void handleLocateFromAddress()
                            }
                          }}
                          placeholder="Search building name, street, area or landmark"
                          autoComplete="street-address"
                        />
                        <button
                          type="button"
                          aria-label="Search address location"
                          disabled={isWarehouseLocked || addressLocateLoading}
                          onClick={() => void handleLocateFromAddress()}
                        >
                          {addressLocateLoading ? '…' : '⌕'}
                        </button>
                      </div>
                      {addressLineError ? <span className="warehouse-field-error">{addressLineError}</span> : null}
                      <button
                        type="button"
                        className="warehouse-current-location-button"
                        disabled={isWarehouseLocked || locationLoading || addressLocateLoading}
                        onClick={() => void handleFetchCurrentLocation()}
                      >
                        <span aria-hidden="true">⌖</span>
                        {locationLoading ? 'Getting your location...' : 'Use my current location'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {locationFetchError ? <p className="warehouse-location-error" role="alert">{locationFetchError}</p> : null}
              {locationNotice ? <p className="warehouse-location-notice">{locationNotice}</p> : null}
            </section>

            <details className="warehouse-accordion">
              <summary>Contact Details</summary>
              <div className="warehouse-contact-grid">
                <label>
                  Name
                  <input value={contactName} disabled={isWarehouseLocked} onChange={(event) => setContactName(event.target.value)} />
                </label>
                <label>
                  Email
                  <input
                    type="email"
                    value={contactEmail}
                    disabled={isWarehouseLocked}
                    onChange={(event) => setContactEmail(event.target.value)}
                  />
                </label>
                <label>
                  Mobile number
                  <input
                    value={contactPhone}
                    disabled={isWarehouseLocked}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/\D/g, '')
                      setContactPhone(isIndianSeller(sellerIsoAlpha2) ? digits.slice(0, 10) : digits.slice(0, 15))
                    }}
                    inputMode="numeric"
                  />
                </label>
                <label>
                  Role
                  <select value={contactRoleId} disabled={isWarehouseLocked} onChange={(event) => setContactRoleId(event.target.value)}>
                    <option value="">Select role</option>
                    {options.contactRoles.map((role) => (
                      <option key={role.id} value={role.id}>{role.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="warehouse-alternate-contact">
                <div className="warehouse-alternate-contact__heading">
                  <h3>Alternate Pickup/RTO Coordinator (Optional)</h3>
                </div>
                <div className="warehouse-contact-grid">
                  <label>
                    Name
                    <input
                      value={alternateContactName}
                      disabled={isWarehouseLocked}
                      onChange={(event) => setAlternateContactName(event.target.value)}
                      placeholder="Name of the alternate coordinator"
                    />
                  </label>
                  <label>
                    Alternate phone number
                    <input
                      value={alternateContactPhone}
                      disabled={isWarehouseLocked}
                      onChange={(event) => {
                        const digits = event.target.value.replace(/\D/g, '')
                        setAlternateContactPhone(isIndianSeller(sellerIsoAlpha2) ? digits.slice(0, 10) : digits.slice(0, 15))
                      }}
                      inputMode="numeric"
                      placeholder="Enter 10 digit mobile number"
                    />
                  </label>
                  <label>
                    Email address
                    <input
                      type="email"
                      value={alternateContactEmail}
                      disabled={isWarehouseLocked}
                      onChange={(event) => setAlternateContactEmail(event.target.value)}
                      placeholder="alternate@email.com"
                    />
                  </label>
                  <label>
                    Role
                    <select
                      value={alternateContactRoleId}
                      disabled={isWarehouseLocked}
                      onChange={(event) => setAlternateContactRoleId(event.target.value)}
                    >
                      <option value="">Select role</option>
                      {options.contactRoles.map((role) => (
                        <option key={role.id} value={role.id}>{role.label}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </details>

            <details className="warehouse-accordion">
              <summary>Operational timings</summary>
              <div className="warehouse-accordion__content">
                <div className="warehouse-weekdays">
                  {options.weekdays.map((day) => (
                    <label key={day.id} className="warehouse-weekday">
                      <input
                        type="checkbox"
                        checked={operationalDays.includes(day.code)}
                        disabled={isWarehouseLocked}
                        onChange={() => toggleOperationalDay(day.code)}
                      />
                      <span>{day.label}</span>
                    </label>
                  ))}
                </div>
                <div className="warehouse-time-grid">
                  <label>
                    Opening time
                    <select value={openingTime} disabled={isWarehouseLocked} onChange={(event) => setOpeningTime(event.target.value)}>
                      <option value="">Select opening time</option>
                      {options.timeSlots.map((slot) => (
                        <option key={slot.id} value={slot.time}>{slot.label}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Closing time
                    <select value={closingTime} disabled={isWarehouseLocked} onChange={(event) => setClosingTime(event.target.value)}>
                      <option value="">Select closing time</option>
                      {options.timeSlots.map((slot) => (
                        <option key={slot.id} value={slot.time}>{slot.label}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </details>

            <details className="warehouse-accordion warehouse-accordion--optional">
              <summary>Add RTO Address and Supplier</summary>
              <div className="warehouse-accordion__content">
                <label className="warehouse-supplier-check">
                  <input
                    type="checkbox"
                    checked={isSupplierAddress}
                    disabled={isWarehouseLocked}
                    onChange={(event) => setIsSupplierAddress(event.target.checked)}
                  />
                  <span>Use this address as a supplier/vendor address</span>
                </label>
                {isSupplierAddress ? (
                  <div className="warehouse-supplier-grid">
                    <label>
                      Supplier name
                      <input value={supplierName} disabled={isWarehouseLocked} onChange={(event) => setSupplierName(event.target.value)} />
                    </label>
                    <label>
                      Supplier GSTIN
                      <input
                        value={supplierGstin}
                        disabled={isWarehouseLocked}
                        onChange={(event) => setSupplierGstin(event.target.value.toUpperCase())}
                        maxLength={15}
                      />
                    </label>
                  </div>
                ) : null}
              </div>
            </details>

            {!isWarehouseLocked ? (
              <div className="warehouse-form-actions">
                <button type="button" className="warehouse-cancel-button" onClick={() => navigate('/seller/dashboard')}>
                  Cancel
                </button>
                <button type="button" className="warehouse-save-button" disabled={saving} onClick={() => void handleSaveWarehouse()}>
                  {saving ? 'Saving...' : 'Verify and Save Address'}
                </button>
              </div>
            ) : null}
          </form>
          </article>
        </section>
      </SellerProfileSettingsLayout>

      <StatusMessageDialog
        open={statusDialog !== null}
        title={statusDialog?.title ?? ''}
        message={statusDialog?.message ?? ''}
        variant={statusDialog?.variant}
        onClose={() => setStatusDialog(null)}
      />

      <WarehouseConfirmLocationDialog
        open={confirmOpen}
        locationLabel={pendingLocation?.locationLabel ?? ''}
        latitude={pendingLocation?.latitude ?? 0}
        longitude={pendingLocation?.longitude ?? 0}
        searchQuery={locationSearchQuery}
        searching={addressLocateLoading}
        onSearchQueryChange={setLocationSearchQuery}
        onSearch={() => void handleLocateFromAddress()}
        onCancel={() => {
          setConfirmOpen(false)
          setPendingLocation(null)
        }}
        onConfirm={handleConfirmLocation}
      />
    </SellerDashboardShell>
  )
}
