import { useEffect, useState } from 'react'
import { api, STATUS_LABEL, money } from './api.js'

const formatDate = (iso) => {
  if (!iso) return ''
  const date = new Date(iso)
  return date.toLocaleString('ar-EG', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export default function History({ tick, active }) {
  const [role, setRole] = useState('RIDER')
  const [name, setName] = useState(
    () => localStorage.getItem('mashwar.riderName') || localStorage.getItem('mashwar.driverName') || '',
  )
  const [rides, setRides] = useState([])
  const [error, setError] = useState('')

  // The tab is always mounted, so pick up the name typed in the other tabs
  // the moment the user opens this one.
  useEffect(() => {
    if (!active || name.trim()) return
    const saved =
      localStorage.getItem('mashwar.riderName') || localStorage.getItem('mashwar.driverName') || ''
    if (saved) setName(saved)
  }, [active, name, tick])

  useEffect(() => {
    if (!name.trim()) {
      setRides([])
      return
    }
    let cancelled = false
    api
      .history(role, name.trim())
      .then((value) => !cancelled && setRides(value))
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [role, name, tick])

  return (
    <div className="screen">
      <div className="sheet">
        <h2>رحلاتي</h2>
        <div className="segmented">
          <button type="button" className={role === 'RIDER' ? 'on' : ''} onClick={() => setRole('RIDER')}>
            كراكب
          </button>
          <button type="button" className={role === 'DRIVER' ? 'on' : ''} onClick={() => setRole('DRIVER')}>
            كسواق
          </button>
        </div>
        <label className="field">
          <span>الاسم</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="اسمك" />
        </label>
        {error && <p className="error">{error}</p>}
        {rides.length === 0 && <p className="muted">مفيش رحلات لسه.</p>}
        <ul className="history">
          {rides.map((ride) => (
            <li key={ride.id}>
              <div className="ride-head">
                <span className={`status ${ride.status.toLowerCase()}`}>{STATUS_LABEL[ride.status]}</span>
                <span className="fare">{money(ride.fare)}</span>
              </div>
              <p className="ride-line">
                <i className="dot green" /> <span>{ride.pickupAddress}</span>
              </p>
              <p className="ride-line">
                <i className="dot red" /> <span>{ride.dropAddress}</span>
              </p>
              <div className="ride-meta">
                <span>{formatDate(ride.createdAt)}</span>
                <span>{ride.distanceKm.toFixed(1)} كم</span>
                {ride.rating ? <span>{'★'.repeat(ride.rating)}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
