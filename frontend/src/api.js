// Small fetch wrapper. Every call goes through /api, which Vite proxies to the
// Spring Boot server in development and which is served by the same host in prod.
// The API lives either on the same origin (Vite proxy / Spring Boot) or on the
// Cloudflare Worker, which the build points at with VITE_API_BASE.
export const API_BASE = import.meta.env.VITE_API_BASE || '/api'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!response.ok) {
    let message = `خطأ ${response.status}`
    try {
      const body = await response.json()
      message = body.message || message
    } catch {
      /* keep the status text */
    }
    throw new Error(message)
  }
  if (response.status === 204) return null
  return response.json()
}

export const api = {
  fare: (p, d) =>
    request(`/fare?pickupLat=${p.lat}&pickupLng=${p.lng}&dropLat=${d.lat}&dropLng=${d.lng}`),
  route: (p, d) => request(`/geo/route?fromLat=${p.lat}&fromLng=${p.lng}&toLat=${d.lat}&toLng=${d.lng}`),
  createRide: (body) => request('/rides', { method: 'POST', body: JSON.stringify(body) }),
  ride: (id) => request(`/rides/${id}`),
  openRides: () => request('/rides/open'),
  history: (role, name) =>
    request(`/rides/history?role=${role}&name=${encodeURIComponent(name)}`),
  accept: (id, driverName) =>
    request(`/rides/${id}/accept`, { method: 'POST', body: JSON.stringify({ driverName }) }),
  start: (id) => request(`/rides/${id}/start`, { method: 'POST' }),
  complete: (id) => request(`/rides/${id}/complete`, { method: 'POST' }),
  cancel: (id) => request(`/rides/${id}/cancel`, { method: 'POST' }),
  rate: (id, stars, comment) =>
    request(`/rides/${id}/rating`, { method: 'POST', body: JSON.stringify({ stars, comment }) }),
  driverSignIn: (name, carModel) =>
    request('/drivers', { method: 'POST', body: JSON.stringify({ name, carModel }) }),
  driverLocation: (id, lat, lng, online) =>
    request(`/drivers/${id}/location`, {
      method: 'PATCH',
      body: JSON.stringify({ lat, lng, online }),
    }),
  nearbyDrivers: (lat, lng, limit = 5) =>
    request(`/drivers/nearby?lat=${lat}&lng=${lng}&limit=${limit}`),
  searchPlace: (q) => request(`/geo/search?q=${encodeURIComponent(q)}&limit=5`),
  reverse: (lat, lng) => request(`/geo/reverse?lat=${lat}&lng=${lng}`),
}

export const STATUS_LABEL = {
  REQUESTED: 'مطلوبة',
  ACCEPTED: 'السواق جاي',
  ONGOING: 'الرحلة جارية',
  COMPLETED: 'خلصت',
  CANCELLED: 'اتلغت',
}

export const money = (value) => `${Number(value || 0).toFixed(2)} ج.م`

export const ACTIVE_STATUSES = ['REQUESTED', 'ACCEPTED', 'ONGOING']
