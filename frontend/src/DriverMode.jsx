import { useEffect, useRef, useState } from 'react'
import MapView from './MapView.jsx'
import { api, ACTIVE_STATUSES, STATUS_LABEL, money } from './api.js'

const SHORT = (text, size = 44) => (text && text.length > size ? `${text.slice(0, size)}…` : text || '')
const CAIRO = { lat: 30.0444, lng: 31.2357 }

function straightLine(from, to, steps = 14) {
  const points = []
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    points.push([from.lat + (to.lat - from.lat) * t, from.lng + (to.lng - from.lng) * t])
  }
  return points
}

async function buildPath(from, to) {
  try {
    const route = await api.route(from, to)
    if (route?.points?.length > 1) return route.points
  } catch {
    /* fall through to the straight line */
  }
  return straightLine(from, to)
}

export default function DriverMode({ tick }) {
  const [name, setName] = useState(() => localStorage.getItem('mashwar.driverName') || '')
  const [car, setCar] = useState(() => localStorage.getItem('mashwar.driverCar') || '')
  const [driver, setDriver] = useState(() => {
    const raw = localStorage.getItem('mashwar.driver')
    if (!raw) return null
    try {
      return JSON.parse(raw)
    } catch {
      return null
    }
  })
  const [online, setOnline] = useState(false)
  const [openRides, setOpenRides] = useState([])
  const [rideId, setRideId] = useState(() => {
    const raw = localStorage.getItem('mashwar.driverRideId')
    return raw ? Number(raw) : null
  })
  const [ride, setRide] = useState(null)
  const [position, setPosition] = useState(null)
  const [moving, setMoving] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [rideRoute, setRideRoute] = useState(null)
  const timer = useRef(null)

  useEffect(() => () => clearInterval(timer.current), [])

  useEffect(() => {
    if (!online) return undefined
    let cancelled = false
    api
      .openRides()
      .then((value) => !cancelled && setOpenRides(value))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [online, tick])

  useEffect(() => {
    if (!rideId) {
      setRide(null)
      return undefined
    }
    let cancelled = false
    api
      .ride(rideId)
      .then((value) => !cancelled && setRide(value))
      .catch(() => {
        if (cancelled) return
        localStorage.removeItem('mashwar.driverRideId')
        setRideId(null)
      })
    return () => {
      cancelled = true
    }
  }, [rideId, tick])

  async function signIn(event) {
    event.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setError('')
    try {
      const value = await api.driverSignIn(name.trim(), car.trim())
      localStorage.setItem('mashwar.driverName', name.trim())
      localStorage.setItem('mashwar.driverCar', car.trim())
      localStorage.setItem('mashwar.driver', JSON.stringify(value))
      setDriver(value)
      setPosition({ lat: value.lat || CAIRO.lat, lng: value.lng || CAIRO.lng })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function toggleOnline() {
    if (!driver) return
    const next = !online
    const point = position || { lat: CAIRO.lat, lng: CAIRO.lng }
    setOnline(next)
    try {
      const updated = await api.driverLocation(driver.id, point.lat, point.lng, next)
      setDriver(updated)
      localStorage.setItem('mashwar.driver', JSON.stringify(updated))
      setPosition({ lat: updated.lat, lng: updated.lng })
    } catch (e) {
      setError(e.message)
    }
  }

  async function accept(rideToTake) {
    if (!driver) return
    setBusy(true)
    setError('')
    try {
      const accepted = await api.accept(rideToTake.id, driver.name)
      localStorage.setItem('mashwar.driverRideId', String(accepted.id))
      setRideId(accepted.id)
      setRide(accepted)
      const point = position || { lat: driver.lat, lng: driver.lng }
      await api.driverLocation(driver.id, point.lat, point.lng, true).catch(() => {})
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function advance(action) {
    if (!ride) return
    setBusy(true)
    try {
      const updated = action === 'start' ? await api.start(ride.id) : await api.complete(ride.id)
      setRide(updated)
      if (updated.status === 'COMPLETED') {
        clearInterval(timer.current)
        setMoving(false)
        localStorage.removeItem('mashwar.driverRideId')
        setRideId(null)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  /** Moves the car along a real road route so the rider sees it live on the map. */
  async function toggleMoving() {
    if (moving) {
      clearInterval(timer.current)
      setMoving(false)
      return
    }
    if (!ride || !driver) return
    const start = position || { lat: driver.lat, lng: driver.lng }
    const pickupPoint = { lat: ride.pickupLat, lng: ride.pickupLng }
    const dropPoint = { lat: ride.dropLat, lng: ride.dropLng }
    const first = await buildPath(start, pickupPoint)
    const second = await buildPath(pickupPoint, dropPoint)
    const path = [...first, ...second.slice(1)]
    let index = 0
    setMoving(true)
    timer.current = setInterval(async () => {
      index = (index + 1) % path.length
      const [lat, lng] = path[index]
      setPosition({ lat, lng })
      await api.driverLocation(driver.id, lat, lng, true).catch(() => {})
    }, 900)
  }

  useEffect(() => {
    if (!ride) {
      setRideRoute(null)
      return undefined
    }
    let cancelled = false
    api
      .route({ lat: ride.pickupLat, lng: ride.pickupLng }, { lat: ride.dropLat, lng: ride.dropLng })
      .then((value) => !cancelled && setRideRoute(value?.points || null))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [ride?.id, ride?.status])

  function distanceToPickup(item) {
    const from = driverPos || CAIRO
    const dLat = item.pickupLat - from.lat
    const dLng = item.pickupLng - from.lng
    return Math.sqrt(dLat * dLat + dLng * dLng)
  }

  const rideActive = ride && ACTIVE_STATUSES.includes(ride.status)
  const byDistance = (a, b) => distanceToPickup(a) - distanceToPickup(b)
  const driverPos = position || (driver ? { lat: driver.lat, lng: driver.lng } : null)

  if (!driver) {
    return (
      <div className="screen">
        <div className="sheet">
          <h2>وضع السواق</h2>
          <p className="muted">سجّل اسمك وعربيتك عشان تشوف الطلبات القريبة منك.</p>
          <form onSubmit={signIn} className="stack">
            <label className="field">
              <span>اسمك</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="مثال: كريم" />
            </label>
            <label className="field">
              <span>العربية</span>
              <input value={car} onChange={(event) => setCar(event.target.value)} placeholder="مثال: نيسان صني" />
            </label>
            <button type="submit" className="primary" disabled={busy || !name.trim()}>
              ابدأ الشغل
            </button>
          </form>
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="screen">
      <div className="map-card">
        <MapView
          pickup={ride ? { lat: ride.pickupLat, lng: ride.pickupLng } : null}
          drop={ride ? { lat: ride.dropLat, lng: ride.dropLng } : null}
          driver={driverPos}
          route={rideRoute}
          onPick={(point) => setPosition(point)}
        />
        <div className="map-hint">
          {online ? 'أنت أونلاين — دوس على الخريطة تحدد مكانك' : 'أنت أوفلاين'}
        </div>
      </div>

      <div className="sheet">
        <div className="ride-head">
          <span className={`status ${online ? 'ongoing' : 'cancelled'}`}>
            {online ? 'أونلاين' : 'أوفلاين'}
          </span>
          <span className="muted">
            {driver.name} · {driver.carModel || 'من غير عربية'}
          </span>
        </div>
        <button type="button" className={online ? 'ghost' : 'primary'} onClick={toggleOnline}>
          {online ? 'اقفل الشغل' : 'اشتغل'}
        </button>

        {error && <p className="error">{error}</p>}

        {rideActive && (
          <div className="active-ride">
            <div className="ride-head">
              <span className={`status ${ride.status.toLowerCase()}`}>{STATUS_LABEL[ride.status]}</span>
              <span className="fare">{money(ride.fare)}</span>
            </div>
            <p className="ride-line">
              <i className="dot green" /> <span>{SHORT(ride.pickupAddress, 60)}</span>
            </p>
            <p className="ride-line">
              <i className="dot red" /> <span>{SHORT(ride.dropAddress, 60)}</span>
            </p>
            <p className="muted">
              الراكب: {ride.riderName} · {ride.distanceKm.toFixed(1)} كم · {ride.durationMin} دقيقة
            </p>
            <div className="actions">
              {ride.status === 'ACCEPTED' && (
                <button type="button" className="primary" disabled={busy} onClick={() => advance('start')}>
                  وصلت للراكب — ابدأ الرحلة
                </button>
              )}
              {ride.status === 'ONGOING' && (
                <button type="button" className="primary" disabled={busy} onClick={() => advance('complete')}>
                  خلصت الرحلة
                </button>
              )}
              <button type="button" className="ghost" onClick={toggleMoving}>
                {moving ? 'وقّف العربية' : 'حرّك العربية (محاكاة)'}
              </button>
            </div>
          </div>
        )}

        {!rideActive && (
          <>
            <h3>طلبات قريبة ({openRides.length})</h3>
            {openRides.length === 0 && <p className="muted">مفيش طلبات دلوقتي. استنى شوية.</p>}
            <ul className="requests">
              {[...openRides].sort(byDistance).map((item) => (
                <li key={item.id}>
                  <div>
                    <b>{SHORT(item.pickupAddress, 34)}</b>
                    <small>
                      {item.distanceKm.toFixed(1)} كم · {money(item.fare)} · {item.riderName}
                    </small>
                  </div>
                  <button type="button" className="primary small" onClick={() => accept(item)} disabled={busy}>
                    اقبل
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
