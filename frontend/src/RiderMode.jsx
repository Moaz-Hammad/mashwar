import { useEffect, useState } from 'react'
import MapView from './MapView.jsx'
import { api, ACTIVE_STATUSES, STATUS_LABEL, money } from './api.js'

const SHORT = (text, size = 44) => (text && text.length > size ? `${text.slice(0, size)}…` : text || '')
// Nominatim returns "street, district, city, governorate, postcode, country".
// Keep the first parts, which are what a rider actually reads.
const cleanAddress = (text) => (text ? text.split(',').slice(0, 3).join(',').trim() : '')

export default function RiderMode({ tick }) {
  const [name, setName] = useState(() => localStorage.getItem('mashwar.riderName') || '')
  const [pickup, setPickup] = useState(null)
  const [drop, setDrop] = useState(null)
  const [picking, setPicking] = useState('pickup')
  const [quote, setQuote] = useState(null)
  const [route, setRoute] = useState(null)
  const [rideId, setRideId] = useState(() => {
    const raw = localStorage.getItem('mashwar.riderRideId')
    return raw ? Number(raw) : null
  })
  const [ride, setRide] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [stars, setStars] = useState(0)
  const [rideRoute, setRideRoute] = useState(null)
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState([])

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
        localStorage.removeItem('mashwar.riderRideId')
        setRideId(null)
      })
    return () => {
      cancelled = true
    }
  }, [rideId, tick])

  useEffect(() => {
    if (!pickup || !drop) {
      setQuote(null)
      setRoute(null)
      return undefined
    }
    let cancelled = false
    api
      .fare(pickup, drop)
      .then((value) => !cancelled && setQuote(value))
      .catch(() => !cancelled && setQuote(null))
    api
      .route(pickup, drop)
      .then((value) => !cancelled && setRoute(value?.points || null))
      .catch(() => !cancelled && setRoute(null))
    return () => {
      cancelled = true
    }
  }, [pickup, drop])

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

  const rideActive = ride && ACTIVE_STATUSES.includes(ride.status)
  const shownPickup = ride ? { lat: ride.pickupLat, lng: ride.pickupLng } : pickup
  const shownDrop = ride ? { lat: ride.dropLat, lng: ride.dropLng } : drop
  const driverPos =
    ride && ride.driverLat != null ? { lat: ride.driverLat, lng: ride.driverLng } : null

  async function handleMapPick(point) {
    if (rideActive || ride?.status === 'COMPLETED') return
    const isPickup = picking === 'pickup'
    const target = isPickup ? setPickup : setDrop
    target({ ...point, label: '' })
    setPicking(isPickup ? 'drop' : 'pickup')
    setError('')
    try {
      const { address } = await api.reverse(point.lat, point.lng)
      if (address) target({ ...point, label: cleanAddress(address) })
    } catch {
      /* keep the coordinates */
    }
  }

  async function search(event) {
    event.preventDefault()
    if (!query.trim()) return
    try {
      setPlaces(await api.searchPlace(query.trim()))
    } catch {
      setPlaces([])
    }
  }

  function choosePlace(place) {
    const point = { lat: place.lat, lng: place.lng, label: cleanAddress(place.displayName) }
    if (picking === 'pickup') setPickup(point)
    else setDrop(point)
    setPlaces([])
    setQuery('')
    setPicking(picking === 'pickup' ? 'drop' : 'pickup')
  }

  async function requestRide() {
    if (!pickup || !drop) return
    setBusy(true)
    setError('')
    try {
      const created = await api.createRide({
        riderName: name.trim() || 'راكب',
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        pickupAddress: pickup.label || SHORT(`${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`, 60),
        dropLat: drop.lat,
        dropLng: drop.lng,
        dropAddress: drop.label || SHORT(`${drop.lat.toFixed(5)}, ${drop.lng.toFixed(5)}`, 60),
      })
      localStorage.setItem('mashwar.riderName', name.trim())
      localStorage.setItem('mashwar.riderRideId', String(created.id))
      setRide(created)
      setRideId(created.id)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function cancelRide() {
    if (!ride) return
    setBusy(true)
    try {
      setRide(await api.cancel(ride.id))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function sendRating(value) {
    if (!ride) return
    setStars(value)
    try {
      setRide(await api.rate(ride.id, value, ''))
    } catch (e) {
      setError(e.message)
    }
  }

  function newRide() {
    localStorage.removeItem('mashwar.riderRideId')
    setRideId(null)
    setRide(null)
    setPickup(null)
    setDrop(null)
    setStars(0)
    setQuote(null)
    setRoute(null)
    setPicking('pickup')
  }

  return (
    <div className="screen">
      <div className="map-card">
        <MapView
          pickup={shownPickup}
          drop={shownDrop}
          driver={driverPos}
          route={ride ? rideRoute : route}
          onPick={handleMapPick}
        />
        <div className="map-hint">
          {rideActive || ride?.status === 'COMPLETED'
            ? ride.status === 'COMPLETED'
              ? 'الرحلة خلصت'
              : 'السواق شايفك على الخريطة'
            : picking === 'pickup'
              ? 'دوس على الخريطة تحدد مكانك'
              : drop
                ? 'تمام — اطلب الرحلة لما تكون جاهز'
                : 'دوس على الخريطة تحدد الوجهة'}
        </div>
      </div>

      {!ride || (!rideActive && ride.status !== 'COMPLETED') ? (
        <div className="sheet">
          <label className="field">
            <span>اسمك</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="مثال: معاذ"
            />
          </label>

          <div className="route-picker">
            <button
              type="button"
              className={`route-row ${picking === 'pickup' ? 'active' : ''}`}
              onClick={() => setPicking('pickup')}
            >
              <i className="dot green" />
              <span className="route-text">
                <b>من</b>
                <small>{pickup ? SHORT(pickup.label, 42) || 'تم التحديد على الخريطة' : 'مكان الانطلاق'}</small>
              </span>
            </button>
            <button
              type="button"
              className={`route-row ${picking === 'drop' ? 'active' : ''}`}
              onClick={() => setPicking('drop')}
            >
              <i className="dot red" />
              <span className="route-text">
                <b>إلى</b>
                <small>{drop ? SHORT(drop.label, 42) || 'تم التحديد على الخريطة' : 'الوجهة'}</small>
              </span>
            </button>
          </div>

          <form className="search" onSubmit={search}>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث عن مكان… (مثال: رمسيس)"
            />
            <button type="submit">بحث</button>
          </form>
          {places.length > 0 && (
            <ul className="places">
              {places.map((place) => (
                <li key={`${place.lat}-${place.lng}`}>
                  <button type="button" onClick={() => choosePlace(place)}>
                    {SHORT(place.displayName, 70)}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {quote && (
            <div className="quote">
              <div>
                <small>المسافة</small>
                <b>{quote.distanceKm.toFixed(1)} كم</b>
              </div>
              <div>
                <small>الوقت</small>
                <b>{quote.durationMin} دقيقة</b>
              </div>
              <div>
                <small>الأجرة المتوقعة</small>
                <b className="fare">{money(quote.fare)}</b>
              </div>
            </div>
          )}

          {error && <p className="error">{error}</p>}

          <button
            type="button"
            className="primary"
            disabled={!pickup || !drop || busy}
            onClick={requestRide}
          >
            {busy ? 'بيتم الطلب…' : 'اطلب الرحلة'}
          </button>
        </div>
      ) : null}

      {ride && rideActive && (
        <div className="sheet active-ride">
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
            {ride.driverName
              ? `السواق: ${ride.driverName}`
              : 'بندور على سواق قريب منك… السواقين هيشوفوا طلبك فورًا'}
          </p>
          <div className="ride-meta">
            <span>{ride.distanceKm.toFixed(1)} كم</span>
            <span>{ride.durationMin} دقيقة</span>
            <span>رقم الطلب #{ride.id}</span>
          </div>
          <button type="button" className="ghost" onClick={cancelRide} disabled={busy}>
            إلغاء الرحلة
          </button>
        </div>
      )}

      {ride && ride.status === 'COMPLETED' && (
        <div className="sheet active-ride">
          <div className="ride-head">
            <span className="status completed">{STATUS_LABEL.COMPLETED}</span>
            <span className="fare">{money(ride.fare)}</span>
          </div>
          <p className="muted">وصلت بالسلامة مع {ride.driverName || 'السواق'}.</p>
          <div className="stars">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                type="button"
                key={value}
                className={value <= (ride.rating || stars) ? 'star on' : 'star'}
                onClick={() => sendRating(value)}
                aria-label={`${value} نجوم`}
              >
                ★
              </button>
            ))}
          </div>
          <button type="button" className="primary" onClick={newRide}>
            رحلة جديدة
          </button>
        </div>
      )}
    </div>
  )
}
