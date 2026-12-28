import { useEffect, useState } from 'react'
import RiderMode from './RiderMode.jsx'
import DriverMode from './DriverMode.jsx'
import History from './History.jsx'

export default function App() {
  const [tab, setTab] = useState('rider')
  const [tick, setTick] = useState(0)
  const [live, setLive] = useState(false)

  // One SSE connection for the whole app: every ride change bumps `tick` and the
  // screens that depend on it refetch. That is what makes the tracking live.
  useEffect(() => {
    const source = new EventSource('/api/stream')
    source.onopen = () => setLive(true)
    source.onerror = () => setLive(false)
    source.addEventListener('ride', () => setTick((value) => value + 1))
    return () => source.close()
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
