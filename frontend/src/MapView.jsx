import { useEffect, useRef } from 'react'
import L from 'leaflet'

const CAIRO = [30.0444, 31.2357]

const dotIcon = (color) =>
  L.divIcon({
    className: 'mashwar-dot',
    html: `<span style="background:${color}"></span>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })

const carIcon = L.divIcon({
  className: 'mashwar-car',
  html: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="11" fill="#0b0f14" stroke="#ffffff" stroke-width="2"/>
      <path d="M6.4 14.2l1.1-3a2 2 0 011.9-1.3h5.2a2 2 0 011.9 1.3l1.1 3" stroke="#16c784" stroke-width="1.5" stroke-linecap="round"/>
      <rect x="5.6" y="13.8" width="12.8" height="3.4" rx="1.2" fill="#16c784"/>
      <circle cx="8.7" cy="18.1" r="1.15" fill="#16c784"/>
      <circle cx="15.3" cy="18.1" r="1.15" fill="#16c784"/>
    </svg>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
})

/**
 * Leaflet map on free OpenStreetMap tiles.
 * - tap on the map reports the point through onPick (used to choose pickup/drop)
 * - pickup / drop / driver markers and the route line are kept in sync with props
 */
export default function MapView({ pickup, drop, driver, route, onPick }) {
  const container = useRef(null)
  const mapRef = useRef(null)
  const layers = useRef({ pickup: null, drop: null, driver: null, route: null })
  const pickHandler = useRef(onPick)
  pickHandler.current = onPick

  useEffect(() => {
    if (mapRef.current) return undefined
    const map = L.map(container.current, {
      zoomControl: false,
      attributionControl: false,
    }).setView(CAIRO, 13)

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map)
    map.on('click', (event) => {
      if (pickHandler.current) {
        pickHandler.current({ lat: event.latlng.lat, lng: event.latlng.lng })
      }
    })
    mapRef.current = map

    // The map lives inside a card that changes size when tabs switch.
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(container.current)

    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const current = layers.current

    if (pickup) {
      if (!current.pickup) {
        current.pickup = L.marker([pickup.lat, pickup.lng], { icon: dotIcon('#16c784') }).addTo(map)
      } else {
        current.pickup.setLatLng([pickup.lat, pickup.lng])
      }
    } else if (current.pickup) {
      current.pickup.remove()
      current.pickup = null
    }

    if (drop) {
      if (!current.drop) {
        current.drop = L.marker([drop.lat, drop.lng], { icon: dotIcon('#ff5a5f') }).addTo(map)
      } else {
        current.drop.setLatLng([drop.lat, drop.lng])
      }
    } else if (current.drop) {
      current.drop.remove()
      current.drop = null
    }

    if (driver) {
      if (!current.driver) {
        current.driver = L.marker([driver.lat, driver.lng], { icon: carIcon }).addTo(map)
      } else {
        current.driver.setLatLng([driver.lat, driver.lng])
      }
    } else if (current.driver) {
      current.driver.remove()
      current.driver = null
    }

    if (current.route) {
      current.route.remove()
      current.route = null
    }
    if (route && route.length > 1) {
      current.route = L.polyline(route, { color: '#0b0f14', weight: 4, opacity: 0.85 }).addTo(map)
    } else if (pickup && drop) {
      current.route = L.polyline(
        [
          [pickup.lat, pickup.lng],
          [drop.lat, drop.lng],
        ],
        { color: '#0b0f14', weight: 3, opacity: 0.5, dashArray: '6 8' },
      ).addTo(map)
    }

    const points = []
    if (pickup) points.push([pickup.lat, pickup.lng])
    if (drop) points.push([drop.lat, drop.lng])
    if (driver) points.push([driver.lat, driver.lng])
    if (points.length > 1) {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 15 })
    }
  }, [pickup, drop, driver, route])

  return <div className="map" ref={container} />
}
