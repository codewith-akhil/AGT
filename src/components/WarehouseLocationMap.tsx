import { useState } from 'react'

type WarehouseLocationMapProps = {
  latitude: number | null
  longitude: number | null
  locationLabel?: string
  showMapControls?: boolean
}

function buildMapEmbedUrl(latitude: number, longitude: number) {
  const delta = 0.01
  const bbox = [
    longitude - delta,
    latitude - delta,
    longitude + delta,
    latitude + delta,
  ].join('%2C')

  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`
}

export function WarehouseLocationMap({
  latitude,
  longitude,
  locationLabel,
  showMapControls = false,
}: WarehouseLocationMapProps) {
  const [mapMode, setMapMode] = useState<'map' | 'satellite'>('map')

  if (latitude == null || longitude == null) {
    return (
      <div className="warehouse-map warehouse-map--empty">
        <p>Map preview will appear after you fetch and confirm your location.</p>
      </div>
    )
  }

  const src = mapMode === 'satellite'
    ? `https://www.google.com/maps?q=${latitude}%2C${longitude}&z=15&output=embed`
    : buildMapEmbedUrl(latitude, longitude)

  return (
    <>
      {showMapControls ? (
        <div className="warehouse-confirmed-map__tabs" aria-label="Map display">
          <button
            type="button"
            className={mapMode === 'map' ? 'warehouse-confirmed-map__tab--active' : ''}
            aria-pressed={mapMode === 'map'}
            onClick={() => setMapMode('map')}
          >
            Map
          </button>
          <button
            type="button"
            className={mapMode === 'satellite' ? 'warehouse-confirmed-map__tab--active' : ''}
            aria-pressed={mapMode === 'satellite'}
            onClick={() => setMapMode('satellite')}
          >
            Satellite
          </button>
        </div>
      ) : null}
      <div className="warehouse-map">
        <iframe
          title={locationLabel ? `Map for ${locationLabel}` : 'Warehouse location map'}
          src={src}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </>
  )
}
