import { useCallback, useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import CityScene, { type Beam } from './City'
import {
  supabase, STRIPE_LINK, MOCK_CITY, MOCK_LEAK, MOCK_VISITORS, MOCK_DISTRICTS,
  fallbackExplain, fallbackFixSql,
  type City, type Visitor, type District, type Explain,
} from './data'

type Ev = { id: number; text: string; kind: 'join' | 'leak' | 'fix' | 'gold' | 'info' }
type Probe = { table: string; rows: Record<string, unknown>[]; error?: string }
const EMOJIS = ['🦄', '🐧', '🚀', '👾', '🔥', '🌈', '🦊', '🐙', '⚡', '🍕']
const LS = 'schema-cathedral-visitor'

const clone = (c: City): City => JSON.parse(JSON.stringify(c))
let evId = 0

function usePhone() {
  const get = () => window.innerWidth < 700 || location.hash === '#join'
  const [p, setP] = useState(get)
  useEffect(() => {
    const f = () => setP(get())
    window.addEventListener('resize', f)
    window.addEventListener('hashchange', f)
    return () => {
      window.removeEventListener('resize', f)
      window.removeEventListener('hashchange', f)
    }
  }, [])
  return p
}

// Presenter controls (Apply fix / Reset) only show on the host screen: open the site with ?host once.
const IS_HOST = (() => {
  try {
    if (new URLSearchParams(location.search).has('host')) localStorage.setItem('sc_host', '1')
    return localStorage.getItem('sc_host') === '1' || !import.meta.env.VITE_SUPABASE_URL
  } catch { return true }
})()

export default function App() {
  const [city, setCity] = useState<City>(() => clone(MOCK_CITY))
  const [mock, setMock] = useState(!supabase)
  const [ready, setReady] = useState(false)
  const [visitors, setVisitors] = useState<Visitor[]>([])
  const [districts, setDistricts] = useState<District[]>([])
  const [selected, setSelected] = useState<string | null>('invoices')
  const [events, setEvents] = useState<Ev[]>([])
  const [beams, setBeams] = useState<Beam[]>([])
  const [viewers, setViewers] = useState(1)
  const [probe, setProbe] = useState<Probe | null>(null)
  const [explain, setExplain] = useState<Explain | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [intro, setIntro] = useState<'play' | 'fade' | 'done'>('play')
  const chan = useRef<RealtimeChannel | null>(null)
  const mockRef = useRef(mock)
  mockRef.current = mock
  const phone = usePhone()

  const push = useCallback((text: string, kind: Ev['kind'] = 'info') => {
    setEvents((e) => [...e.slice(-14), { id: ++evId, text, kind }])
  }, [])
  const beam = useCallback(() => {
    const b = { id: 'b' + Math.random(), t: Date.now() }
    setBeams((x) => [...x.filter((y) => Date.now() - y.t < 3000), b])
  }, [])
  const addVisitor = useCallback((v: Visitor) => {
    setVisitors((vs) => (vs.some((x) => x.id === v.id) ? vs : [...vs, v]))
    beam()
    push(`${v.emoji} ${v.name} entered the city`, 'join')
  }, [beam, push])
  const addDistrict = useCallback((d: District) => {
    setDistricts((ds) => (ds.some((x) => x.id === d.id) ? ds : [...ds, d]))
    push(`★ ${d.sponsor_name} built a gold district`, 'gold')
  }, [push])

  const send = (event: string, payload: Record<string, unknown>) => {
    chan.current?.send({ type: 'broadcast', event, payload })
  }

  const goMock = useCallback(() => {
    setMock(true)
    setCity(clone(MOCK_CITY))
    setVisitors(MOCK_VISITORS)
    setDistricts(MOCK_DISTRICTS)
  }, [])

  const refetch = useCallback(async () => {
    if (!supabase || mockRef.current) return
    const { data, error } = await supabase.rpc('get_city')
    if (!error && data && Array.isArray((data as City).tables)) setCity(data as City)
  }, [])

  // boot
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!supabase) {
        goMock()
        setReady(true)
        return
      }
      try {
        const { data, error } = await supabase.rpc('get_city')
        if (error || !data || !Array.isArray((data as City).tables)) throw error || new Error('bad city')
        if (cancelled) return
        setCity(data as City)
        setMock(false)
        const [v, d] = await Promise.all([
          supabase.from('visitors').select('*').order('created_at'),
          supabase.from('districts').select('*').order('created_at'),
        ])
        if (v.data) setVisitors(v.data as Visitor[])
        if (d.data) setDistricts(d.data as District[])
        if (cancelled) return
        const ch = supabase
          .channel('city', { config: { presence: { key: Math.random().toString(36).slice(2) } } })
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'visitors' }, (p) => addVisitor(p.new as Visitor))
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'districts' }, (p) => addDistrict(p.new as District))
          .on('broadcast', { event: 'fix' }, ({ payload }) => {
            push(`🛡 Shield raised on ${payload?.table}`, 'fix')
            refetch()
          })
          .on('broadcast', { event: 'reset' }, () => {
            push('↺ Demo reset', 'info')
            refetch()
          })
          .on('broadcast', { event: 'probe' }, ({ payload }) => {
            const n = Number(payload?.leaked ?? 0)
            push(n > 0 ? `⚠ ${payload?.by} read ${n} rows from ${payload?.table}` : `✓ ${payload?.by} was blocked on ${payload?.table}`, n > 0 ? 'leak' : 'fix')
          })
          .on('presence', { event: 'sync' }, () => setViewers(Math.max(1, Object.keys(ch.presenceState()).length)))
          .subscribe((s) => {
            if (s === 'SUBSCRIBED') ch.track({ at: Date.now() })
          })
        chan.current = ch
      } catch {
        if (!cancelled) goMock()
      }
      if (!cancelled) setReady(true)
    })()
    return () => {
      cancelled = true
      chan.current?.unsubscribe()
      chan.current = null
    }
  }, [goMock, addVisitor, addDistrict, push, refetch])

  // mock liveliness: simulated visitors trickle in
  useEffect(() => {
    if (!mock) return
    const names = ['Turing', 'Hopper', 'Knuth', 'Lovelace', 'Ritchie', 'Hamilton', 'Torvalds', 'Liskov']
    let i = 0
    const id = setInterval(() => {
      if (i >= names.length) return
      addVisitor({ id: 'sim' + i, name: names[i], emoji: EMOJIS[i % EMOJIS.length], created_at: new Date().toISOString() })
      i++
    }, 9000)
    return () => clearInterval(id)
  }, [mock, addVisitor])

  useEffect(() => {
    setProbe(null)
    setExplain(null)
  }, [selected])

  const doProbe = async (table: string, by = 'anonymous'): Promise<Probe> => {
    let res: Probe
    if (mockRef.current || !supabase) {
      const t = city.tables.find((x) => x.name === table)
      res = { table, rows: t && !t.rls ? (table === 'invoices' ? MOCK_LEAK : [{ id: '1', note: 'exposed row' }]) : [] }
    } else {
      const { data, error } = await supabase.from(table).select('*').limit(5)
      res = { table, rows: (data as Record<string, unknown>[]) || [], error: error?.message }
    }
    const n = res.rows.length
    push(n > 0 ? `⚠ ${by} read ${n} rows from ${table}` : `✓ ${by} was blocked on ${table}`, n > 0 ? 'leak' : 'fix')
    send('probe', { table, leaked: n, by })
    return res
  }

  const run = async (k: string, f: () => Promise<void>) => {
    setBusy(k)
    try {
      await f()
    } finally {
      setBusy(null)
    }
  }

  const onProbe = () => selected && run('probe', async () => setProbe(await doProbe(selected)))

  // ---- Whole-database audit: score + outside-in scan of every table ----
  const exposedTables = city.tables.filter((t) => !t.rls)
  const totalTables = city.tables.length
  const score = totalTables ? Math.round(((totalTables - exposedTables.length) / totalTables) * 100) : 100
  const rowsAtRisk = exposedTables.reduce((n, t) => n + t.rows, 0)
  const policyCount = city.tables.reduce((n, t) => n + t.policies.length, 0)
  const [scan, setScan] = useState<{ exposed: string[]; open: string[]; blocked: number; total: number; sig: number } | null>(null)
  const [scanning, setScanning] = useState(false)
  const onScan = async () => {
    if (scanning) return
    setScanning(true)
    try {
      const results = await Promise.all(
        city.tables.map(async (t) => {
          if (mockRef.current || !supabase) return { t, rows: t.rls ? 0 : 1 }
          const { data } = await supabase.from(t.name).select('*').limit(1)
          return { t, rows: (data || []).length }
        }),
      )
      const readable = results.filter((r) => r.rows > 0)
      // Readable on purpose = RLS is on and a policy explicitly allows everyone (using true).
      const byPolicy = readable.filter((r) => r.t.rls && r.t.policies.some((pl) => (pl.using || '').trim() === 'true')).map((r) => r.t.name)
      const exposed = readable.map((r) => r.t.name).filter((n) => !byPolicy.includes(n))
      setScan({ exposed, open: byPolicy, blocked: results.length - readable.length, total: results.length, sig: exposedTables.length })
      push(exposed.length ? `⚠ scan: ${exposed.length} of ${results.length} tables readable by anyone (${exposed.join(', ')})` : `✓ scan: ${results.length} tables probed, none exposed`, exposed.length ? 'leak' : 'fix')
    } finally {
      setScanning(false)
    }
  }

  const onExplain = () =>
    selected &&
    run('ai', async () => {
      if (mockRef.current || !supabase) return setExplain(fallbackExplain(selected, city?.tables.find((x) => x.name === selected)))
      try {
        const { data, error } = await supabase.functions.invoke('ai-explain', { body: { table: selected, city } })
        if (error || !data?.explanation) throw error
        setExplain(data as Explain)
      } catch {
        setExplain(fallbackExplain(selected, city?.tables.find((x) => x.name === selected)))
      }
    })

  const onFix = () =>
    selected &&
    run('fix', async () => {
      const table = selected
      if (mockRef.current || !supabase) {
        setCity((c) => ({
          ...c,
          tables: c.tables.map((t) => (t.name === table ? { ...t, rls: true, policies: [...t.policies, { name: `${table}_owner_read`, cmd: 'SELECT', roles: ['authenticated'], using: '(auth.uid() = owner_id)' }] } : t)),
        }))
      } else {
        const { error } = await supabase.rpc('apply_fix', { p_table: table })
        if (error) push(`fix failed: ${error.message}`, 'leak')
        await refetch()
        send('fix', { table })
      }
      setProbe(null)
      push(`🛡 Shield raised on ${table} — ${fallbackFixSql(table)}`, 'fix')
    })

  const onReset = () =>
    run('reset', async () => {
      if (mockRef.current || !supabase) setCity(clone(MOCK_CITY))
      else {
        await supabase.rpc('reset_demo')
        await refetch()
        send('reset', {})
      }
      setProbe(null)
      setExplain(null)
      push('↺ Demo reset', 'info')
    })

  const table = city.tables.find((t) => t.name === selected)
  const joinUrl = location.origin + location.pathname + '#join'

  return (
    <div className="app">
      <div className="canvas">
        <CityScene city={city} visitors={visitors} districts={districts} selected={selected} onSelect={setSelected} beams={beams} />
      </div>

      <header className="brand glass">
        <h1>Schema Cathedral</h1>
        <p>Your database, as a city at night.</p>
        <div className="stats">
          <span><i className="dot live" /> {viewers} watching</span>
          <span>🪟 {visitors.length} windows lit</span>
          {mock && <span className="badge">demo data</span>}
          {!ready && <span className="badge">connecting…</span>}
        </div>
        <div className="score">
          <div className={'ring ' + (exposedTables.length ? 'warn' : 'good')}><div><b>{score}</b><small>/100</small></div></div>
          <div className="scoretxt">
            <strong>{exposedTables.length ? `${exposedTables.length} table${exposedTables.length > 1 ? 's' : ''} exposed` : 'Every table shielded'}</strong>
            <span>{totalTables} tables · {city.fks.length} foreign keys · {policyCount} policies{rowsAtRisk ? ` · ${rowsAtRisk.toLocaleString()} rows at risk` : ''}</span>
          </div>
        </div>
        <button className="scan" onClick={onScan} disabled={scanning}>{scanning ? 'Scanning every table…' : 'Scan all tables as anonymous'}</button>
        {scan && scan.sig === exposedTables.length && (
          <div className="scanres">
            <div><b className="bad">{scan.exposed.length}</b> exposed{scan.exposed.length ? `: ${scan.exposed.join(', ')}` : ''}</div>
            <div><b className="ok">{scan.blocked}</b> blocked by RLS</div>
            {scan.open.length > 0 && <div><b>{scan.open.length}</b> public by policy: {scan.open.join(', ')}</div>}
          </div>
        )}
      </header>

      {!phone && (
        <div className="qr glass">
          <QRCodeSVG value={joinUrl} size={132} bgColor="transparent" fgColor="#e8fbff" />
          <div>Scan to enter the city</div>
        </div>
      )}

      {!phone && table && (
        <aside className="panel glass">
          <div className="ptitle">
            <h2>{table.name}</h2>
            <button className="x" onClick={() => setSelected(null)}>×</button>
          </div>
          <div className="meta">
            <span>{table.rows.toLocaleString()} rows</span>
            <span className={table.rls ? 'ok' : 'bad'}>{table.rls ? '🛡 RLS ON' : '⚠ RLS OFF'}</span>
          </div>
          <h3>Columns</h3>
          <div className="cols">
            {table.columns.map((c) => (
              <span key={c.name}>
                {c.name} <em>{c.type}</em>
              </span>
            ))}
          </div>
          <h3>Policies</h3>
          {table.policies.length === 0 ? (
            <div className="bad small">No policies. {table.rls ? 'All access denied.' : 'Anyone with the anon key can read everything.'}</div>
          ) : (
            <ul className="pols">
              {table.policies.map((p) => (
                <li key={p.name}>
                  <b>{p.name}</b> <em>{p.cmd}</em> → {p.roles.join(', ')}
                  {p.using && <code>{p.using}</code>}
                </li>
              ))}
            </ul>
          )}
          <div className="btns">
            <button onClick={onProbe} disabled={!!busy}>{busy === 'probe' ? 'Probing…' : 'Probe as anonymous'}</button>
            <button onClick={onExplain} disabled={!!busy}>{busy === 'ai' ? 'Thinking…' : 'Explain why'}</button>
            {IS_HOST && <button className="primary" onClick={onFix} disabled={!!busy || table.rls}>{busy === 'fix' ? 'Applying…' : table.rls ? 'Shielded' : 'Apply fix'}</button>}
            {IS_HOST && <button className="ghost" onClick={onReset} disabled={!!busy}>{busy === 'reset' ? 'Resetting…' : 'Reset demo'}</button>}
          </div>
          {probe && probe.table === table.name && <ProbeView p={probe} />}
          {explain && (
            <div className="explain">
              <div className="src">{explain.source === 'openai' ? 'OpenAI auditor' : 'Built-in auditor'}</div>
              <p>{explain.explanation}</p>
              <pre>{explain.sql}</pre>
            </div>
          )}
        </aside>
      )}

      <div className="ticker">
        {events.slice(-6).map((e) => (
          <span key={e.id} className={'ev ' + e.kind}>{e.text}</span>
        ))}
        {events.length === 0 && <span className="ev">Waiting for the city to wake up…</span>}
      </div>

      {phone && <JoinSheet visitors={visitors} mock={mock} onJoined={addVisitor} doProbe={doProbe} />}

      {intro !== 'done' && (
        <div className={'intro' + (intro === 'fade' ? ' fade' : '')} onTransitionEnd={() => setIntro('done')}>
          <video
            src="./intro.mp4"
            autoPlay
            muted
            playsInline
            onEnded={() => setIntro('fade')}
            onError={() => setIntro('done')}
          />
          <button className="skip" onClick={() => setIntro('fade')}>Skip ›</button>
        </div>
      )}
    </div>
  )
}

function ProbeView({ p }: { p: Probe }) {
  if (p.rows.length === 0)
    return <div className="probe ok">✓ 0 rows — blocked by RLS{p.error ? ` (${p.error})` : ''}</div>
  const keys = Object.keys(p.rows[0]).slice(0, 5)
  return (
    <div className="probe bad">
      <div>⚠ Leaked {p.rows.length} rows to an anonymous visitor</div>
      <table>
        <thead>
          <tr>{keys.map((k) => <th key={k}>{k}</th>)}</tr>
        </thead>
        <tbody>
          {p.rows.map((r, i) => (
            <tr key={i}>{keys.map((k) => <td key={k}>{String(r[k] ?? '')}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function JoinSheet({ visitors, mock, onJoined, doProbe }: { visitors: Visitor[]; mock: boolean; onJoined: (v: Visitor) => void; doProbe: (t: string, by?: string) => Promise<Probe> }) {
  const [me, setMe] = useState<Visitor | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(LS) || 'null')
    } catch {
      return null
    }
  })
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(EMOJIS[0])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [res, setRes] = useState<Probe | null>(null)
  const [open, setOpen] = useState(true)

  const enter = async () => {
    const n = name.trim() || 'Guest'
    setBusy(true)
    setErr('')
    try {
      let v: Visitor
      if (mock || !supabase) {
        v = { id: 'me' + Date.now(), name: n, emoji, created_at: new Date().toISOString() }
        onJoined(v)
      } else {
        const { data: s } = await supabase.auth.getSession()
        if (!s.session) {
          const { error } = await supabase.auth.signInAnonymously()
          if (error) throw error
        }
        const { data, error } = await supabase.from('visitors').insert({ name: n, emoji }).select().single()
        if (error) throw error
        v = data as Visitor
        onJoined(v)
      }
      localStorage.setItem(LS, JSON.stringify(v))
      setMe(v)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not enter')
    } finally {
      setBusy(false)
    }
  }

  const tryRead = async () => {
    if (!me) return
    setBusy(true)
    try {
      setRes(await doProbe('invoices', `${me.emoji} ${me.name}`))
    } finally {
      setBusy(false)
    }
  }

  const idx = me ? visitors.findIndex((v) => v.id === me.id) : -1
  const n = idx >= 0 ? idx + 1 : visitors.length

  if (!open)
    return (
      <button className="sheet-tab glass" onClick={() => setOpen(true)}>
        {me ? `${me.emoji} Window #${n}` : 'Enter the city'}
      </button>
    )

  return (
    <div className="sheet glass">
      <button className="x" onClick={() => setOpen(false)}>⌄</button>
      {!me ? (
        <>
          <h2>Light up a window</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={20} />
          <div className="emojis">
            {EMOJIS.map((e) => (
              <button key={e} className={e === emoji ? 'on' : ''} onClick={() => setEmoji(e)}>{e}</button>
            ))}
          </div>
          <button className="primary big" onClick={enter} disabled={busy}>{busy ? 'Entering…' : 'Enter the city'}</button>
          {err && <div className="bad small">{err}</div>}
        </>
      ) : (
        <>
          <h2>{me.emoji} You are window #{n}</h2>
          <button className="big danger" onClick={tryRead} disabled={busy}>{busy ? 'Reading…' : 'Try to read invoices'}</button>
          {res && <ProbeView p={res} />}
          {STRIPE_LINK && (
            <a className="big gold" href={`${STRIPE_LINK}?client_reference_id=${encodeURIComponent(me.name)}`} target="_blank" rel="noreferrer">
              Build a gold district — $5 test payment
            </a>
          )}
        </>
      )}
    </div>
  )
}
