/**
 * Mashwar API on Cloudflare Workers + D1.
 *
 * Same endpoints, fare model and ride states as the Spring Boot backend, so the
 * React app runs against either one. Free data sources only: OpenStreetMap for
 * geocoding and OSRM for road routes.
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const UA = 'MashwarRideMvp/0.1 (student project)';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
  });

const fail = (message, status = 400) => json({ message, status }, status);

// ---------------------------------------------------------------- fare model
const BASE_FARE = 10;
const PER_KM = 5;
const PER_MIN = 1.5;
const MIN_FARE = 20;
const ROAD_FACTOR = 1.35;
const AVG_SPEED_KMH = 25;

function haversineKm(lat1, lng1, lat2, lng2) {
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function quote(pickupLat, pickupLng, dropLat, dropLng) {
  const straight = haversineKm(pickupLat, pickupLng, dropLat, dropLng);
  const distanceKm = Math.round(straight * ROAD_FACTOR * 100) / 100;
  const durationMin = Math.max(3, Math.round((distanceKm / AVG_SPEED_KMH) * 60) + 2);
  let fare = BASE_FARE + distanceKm * PER_KM + durationMin * PER_MIN;
  fare = Math.max(MIN_FARE, fare);
  fare = Math.round(fare * 2) / 2;
  return { distanceKm, durationMin, fare };
}

// ---------------------------------------------------------------- row mapping
const toRide = (row) =>
  row && {
    id: row.id,
    riderName: row.rider_name,
    driverName: row.driver_name,
    pickupLat: row.pickup_lat,
    pickupLng: row.pickup_lng,
    pickupAddress: row.pickup_address,
    dropLat: row.drop_lat,
    dropLng: row.drop_lng,
    dropAddress: row.drop_address,
    distanceKm: row.distance_km,
    durationMin: row.duration_min,
    fare: row.fare,
    status: row.status,
    createdAt: row.created_at,
    acceptedAt: row.accepted_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    driverLat: row.driver_lat,
    driverLng: row.driver_lng,
    rating: row.rating,
    ratingComment: row.rating_comment,
  };

const toDriver = (row) =>
  row && {
    id: row.id,
    name: row.name,
    carModel: row.car_model,
    lat: row.lat,
    lng: row.lng,
    online: !!row.is_online,
    updatedAt: row.updated_at,
  };

const now = () => new Date().toISOString();

async function rideById(env, id) {
  return toRide(await env.DB.prepare('SELECT * FROM rides WHERE id = ?').bind(id).first());
}

// ---------------------------------------------------------------- geocoding
async function nominatim(path) {
  const response = await fetch(`https://nominatim.openstreetmap.org${path}`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
  });
  if (!response.ok) return null;
  return response.json();
}

async function roadRoute(fromLat, fromLng, toLat, toLng) {
  const url =
    `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}` +
    '?overview=full&geometries=geojson';
  const response = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!response.ok) return null;
  const data = await response.json();
  const route = data?.routes?.[0];
  if (!route) return null;
  return {
    points: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    distanceKm: Math.round(route.distance / 100) / 10,
    durationMin: Math.round(route.duration / 60),
  };
}

// ---------------------------------------------------------------- handlers
async function handle(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method;
  const q = url.searchParams;

  if (path === '/api/health') {
    return json({ status: 'ok', service: 'mashwar-api', runtime: 'cloudflare-worker' });
  }

  if (path === '/api/fare' && method === 'GET') {
    return json(
      quote(+q.get('pickupLat'), +q.get('pickupLng'), +q.get('dropLat'), +q.get('dropLng')),
    );
  }

  if (path === '/api/geo/route' && method === 'GET') {
    const route = await roadRoute(
      +q.get('fromLat'),
      +q.get('fromLng'),
      +q.get('toLat'),
      +q.get('toLng'),
    );
    return route ? json(route) : fail('Route not available', 503);
  }

  if (path === '/api/geo/search' && method === 'GET') {
    const data = await nominatim(
      `/search?format=jsonv2&limit=${Math.min(+q.get('limit') || 5, 8)}&q=${encodeURIComponent(
        q.get('q') || '',
      )}`,
    );
    return json(
      (data || []).map((item) => ({
        displayName: item.display_name,
        lat: +item.lat,
        lng: +item.lon,
      })),
    );
  }

  if (path === '/api/geo/reverse' && method === 'GET') {
    const data = await nominatim(`/reverse?format=jsonv2&zoom=18&lat=${q.get('lat')}&lon=${q.get('lng')}`);
    return json({ address: data?.display_name || '' });
  }

  // ---- rides
  if (path === '/api/rides' && method === 'POST') {
    const body = await request.json();
    if (!body.riderName || body.riderName.trim() === '') return fail('riderName is required');
    const price = quote(body.pickupLat, body.pickupLng, body.dropLat, body.dropLng);
    const result = await env.DB.prepare(
      `INSERT INTO rides (rider_name, pickup_lat, pickup_lng, pickup_address,
        drop_lat, drop_lng, drop_address, distance_km, duration_min, fare, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'REQUESTED', ?)`,
    )
      .bind(
        body.riderName.trim(),
        body.pickupLat,
        body.pickupLng,
        body.pickupAddress || '',
        body.dropLat,
        body.dropLng,
        body.dropAddress || '',
        price.distanceKm,
        price.durationMin,
        price.fare,
        now(),
      )
      .run();
    return json(await rideById(env, result.meta.last_row_id), 201);
  }

  if (path === '/api/rides/open' && method === 'GET') {
    const { results } = await env.DB.prepare(
      "SELECT * FROM rides WHERE status = 'REQUESTED' ORDER BY created_at ASC",
    ).all();
    return json(results.map(toRide));
  }

  if (path === '/api/rides/history' && method === 'GET') {
    const name = (q.get('name') || '').trim();
    if (!name) return fail('name is required');
    const column = (q.get('role') || 'RIDER').toUpperCase() === 'DRIVER' ? 'driver_name' : 'rider_name';
    const { results } = await env.DB.prepare(
      `SELECT * FROM rides WHERE ${column} = ? COLLATE NOCASE ORDER BY created_at DESC LIMIT 100`,
    )
      .bind(name)
      .all();
    return json(results.map(toRide));
  }

  const rideMatch = path.match(/^\/api\/rides\/(\d+)(\/[a-z]+)?$/);
  if (rideMatch) {
    const id = +rideMatch[1];
    const action = rideMatch[2];
    const ride = await rideById(env, id);
    if (!ride) return fail('Ride not found', 404);

    if (!action && method === 'GET') return json(ride);

    if (action === '/accept' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (!body.driverName || !body.driverName.trim()) return fail('driverName is required');
      if (ride.status !== 'REQUESTED') return fail('Ride is no longer available', 409);
      await env.DB.prepare(
        "UPDATE rides SET driver_name = ?, status = 'ACCEPTED', accepted_at = ? WHERE id = ?",
      )
        .bind(body.driverName.trim(), now(), id)
        .run();
      return json(await rideById(env, id));
    }

    if (action === '/start' && method === 'POST') {
      if (ride.status !== 'ACCEPTED') return fail('Ride has not been accepted yet', 409);
      await env.DB.prepare("UPDATE rides SET status = 'ONGOING', started_at = ? WHERE id = ?")
        .bind(now(), id)
        .run();
      return json(await rideById(env, id));
    }

    if (action === '/complete' && method === 'POST') {
      if (ride.status !== 'ONGOING') return fail('Ride is not running', 409);
      await env.DB.prepare("UPDATE rides SET status = 'COMPLETED', completed_at = ? WHERE id = ?")
        .bind(now(), id)
        .run();
      return json(await rideById(env, id));
    }

    if (action === '/cancel' && method === 'POST') {
      if (ride.status === 'COMPLETED' || ride.status === 'CANCELLED') {
        return fail('Ride is already finished', 409);
      }
      await env.DB.prepare("UPDATE rides SET status = 'CANCELLED' WHERE id = ?").bind(id).run();
      return json(await rideById(env, id));
    }

    if (action === '/rating' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const stars = +body.stars;
      if (ride.status !== 'COMPLETED') return fail('Only a completed ride can be rated', 409);
      if (!(stars >= 1 && stars <= 5)) return fail('stars must be between 1 and 5');
      await env.DB.prepare('UPDATE rides SET rating = ?, rating_comment = ? WHERE id = ?')
        .bind(stars, body.comment || '', id)
        .run();
      return json(await rideById(env, id));
    }

    return fail('Not found', 404);
  }

  // ---- drivers
  if (path === '/api/drivers' && method === 'POST') {
    const body = await request.json();
    const name = (body.name || '').trim();
    if (!name) return fail('name is required');
    let row = await env.DB.prepare('SELECT * FROM drivers WHERE name = ? COLLATE NOCASE')
      .bind(name)
      .first();
    if (row) {
      await env.DB.prepare('UPDATE drivers SET car_model = ?, updated_at = ? WHERE id = ?')
        .bind(body.carModel || row.car_model, now(), row.id)
        .run();
    } else {
      const id = crypto.randomUUID();
      await env.DB.prepare(
        'INSERT INTO drivers (id, name, car_model, lat, lng, is_online, updated_at) VALUES (?,?,?,?,?,0,?)',
      )
        .bind(id, name, body.carModel || '', 0, 0, now())
        .run();
    }
    row = await env.DB.prepare('SELECT * FROM drivers WHERE name = ? COLLATE NOCASE').bind(name).first();
    return json(toDriver(row), 201);
  }

  if (path === '/api/drivers/nearby' && method === 'GET') {
    const lat = +q.get('lat');
    const lng = +q.get('lng');
    const limit = Math.max(1, +q.get('limit') || 5);
    const { results } = await env.DB.prepare('SELECT * FROM drivers WHERE is_online = 1').all();
    const nearby = results
      .map((row) => ({ driver: toDriver(row), distanceKm: haversineKm(lat, lng, row.lat, row.lng) }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);
    return json(nearby);
  }

  const driverMatch = path.match(/^\/api\/drivers\/([^/]+)\/location$/);
  if (driverMatch && method === 'PATCH') {
    const id = driverMatch[1];
    const body = await request.json();
    const driver = await env.DB.prepare('SELECT * FROM drivers WHERE id = ?').bind(id).first();
    if (!driver) return fail('Driver not found', 404);
    await env.DB.prepare(
      'UPDATE drivers SET lat = ?, lng = ?, is_online = ?, updated_at = ? WHERE id = ?',
    )
      .bind(+body.lat, +body.lng, body.online ? 1 : 0, now(), id)
      .run();

    // Keep the driver's position on their active ride so the rider can follow it.
    await env.DB.prepare(
      "UPDATE rides SET driver_lat = ?, driver_lng = ? WHERE driver_name = ? COLLATE NOCASE AND status IN ('ACCEPTED','ONGOING')",
    )
      .bind(+body.lat, +body.lng, driver.name)
      .run();

    const updated = await env.DB.prepare('SELECT * FROM drivers WHERE id = ?').bind(id).first();
    return json(toDriver(updated));
  }

  return fail('Not found', 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (!url.pathname.startsWith('/api')) {
      return new Response('Mashwar API. See /api/health', { headers: CORS });
    }
    try {
      return await handle(request, env, url);
    } catch (error) {
      return fail(`Server error: ${error.message}`, 500);
    }
  },
};
