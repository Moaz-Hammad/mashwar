import { useEffect, useState } from 'react'
import { API_BASE } from './api.js'
import RiderMode from './RiderMode.jsx'
import DriverMode from './DriverMode.jsx'
import History from './History.jsx'

export default function App() {
  const [tab, setTab] = useState('rider')
  const [tick, setTick] = useState(0)
  const [live, setLive] = useState(false)

  // Live updates by polling: every 2 seconds the screens that depend on `tick`
  // refetch. Polling works the same against the Spring Boot API and the
  // Cloudflare Worker (which has no long-lived SSE connections).
  useEffect(() => {
    let alive = true
    const ping = async () => {
      try {
        const response = await fetch(`${API_BASE}/health`)
        if (alive) setLive(response.ok)
      } catch {
        if (alive) setLive(false)
      }
      if (alive) setTick((value) => value + 1)
    }
    ping()
    const id = setInterval(ping, 2000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <span className="brand">مشوار</span>
          <span className="tag">رحلات في المدينة</span>
        </div>
        <span className={`live ${live ? 'on' : ''}`}>{live ? 'متصل' : 'غير متصل'}</span>
      </header>

      <main>
        <section hidden={tab !== 'rider'}>
          <RiderMode tick={tick} />
        </section>
        <section hidden={tab !== 'driver'}>
          <DriverMode tick={tick} />
        </section>
        <section hidden={tab !== 'history'}>
          <History tick={tick} active={tab === 'history'} />
        </section>
      </main>

      <nav className="tabs">
        <button type="button" className={tab === 'rider' ? 'on' : ''} onClick={() => setTab('rider')}>
          راكب
        </button>
        <button type="button" className={tab === 'driver' ? 'on' : ''} onClick={() => setTab('driver')}>
          سواق
        </button>
        <button type="button" className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
          رحلاتي
        </button>
      </nav>
    </div>
  )
}
