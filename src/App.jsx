import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const STATUS_NAMES = ['PENDING', 'IN_PROGRESS', 'WAITING', 'SUCCESS', 'FAILURE', 'TERMINAL']
const STATUS_COLORS = {
  PENDING: '#8795a7',
  IN_PROGRESS: '#4777c8',
  WAITING: '#c17a1c',
  SUCCESS: '#159b7c',
  FAILURE: '#bd6554',
  TERMINAL: '#c34b55',
  ACTIVE: '#159b7c',
  PARKED: '#c17a1c',
  EXECUTED: '#159b7c',
  FAILED: '#c34b55',
  UNKNOWN: '#805989',
}
const NAV = [
  { name: 'Dashboard', icon: 'dashboard' },
  { name: 'Executions', icon: 'bolt' },
  { name: 'Active Schedules', icon: 'clock' },
  { name: 'Schedules', icon: 'calendar' },
  { name: 'Catalog', icon: 'layers' },
  { name: 'Create', icon: 'plus' },
]
const AVATAR_COLORS = ['#159b7c', '#4777c8', '#397293', '#805989', '#c17a1c', '#bd6554']

function errorText(body, status) {
  const detail = body?.detail
  if (Array.isArray(detail)) {
    return detail.map((item) => `${(item.loc || []).filter((part) => part !== 'body').join('.')}: ${String(item.msg).replace(/^Value error, /, '')}`).join('; ')
  }
  return detail || `Request failed (${status})`
}

async function api(path, body) {
  const response = await fetch(`/api${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(errorText(data, response.status))
  }
  return response.json()
}

function useApi(path, refreshKey) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  useEffect(() => {
    let cancelled = false
    api(path)
      .then((data) => !cancelled && setState({ data, error: null, loading: false }))
      .catch((error) => !cancelled && setState((prev) => ({ ...prev, error: error.message, loading: false })))
    return () => {
      cancelled = true
    }
  }, [path, refreshKey])
  return state
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '-'

function Icon({ name, size = 20 }) {
  const paths = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
    layers: <path d="m12 3 9 5-9 5-9-5 9-5zM3 13l9 5 9-5" />,
    hourglass: <path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    refresh: <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" />,
    plus: <path d="M12 5v14M5 12h14" />,
    close: <path d="m18 6-12 12M6 6l12 12" />,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

function Badge({ name }) {
  const label = name || 'UNKNOWN'
  const color = STATUS_COLORS[label.toUpperCase().replace(/ /g, '_')] || STATUS_COLORS.UNKNOWN
  return <span className="badge" style={{ '--c': color }}>{label.replace('_', ' ')}</span>
}

function YesNo({ value }) {
  return <span className={`badge ${value ? 'yes' : 'no'}`}>{value ? 'Yes' : 'No'}</span>
}

function Avatar({ text }) {
  const label = String(text || '?')
  const color = AVATAR_COLORS[[...label].reduce((sum, char) => sum + char.charCodeAt(0), 0) % AVATAR_COLORS.length]
  const initials = label.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
  return <span className="avatar" style={{ '--c': color }}>{initials}</span>
}

function Table({ columns, rows, query = '', onRowClick, empty = 'No records found' }) {
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(needle)))
  }, [rows, query])

  const cell = (column, row) => (column.render ? column.render(row) : row[column.key] ?? '-')

  return filtered.length ? (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>{columns.map((column) => <th key={column.label} scope="col">{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {filtered.map((row, index) => (
            <tr
              key={index}
              className={onRowClick ? 'clickable' : ''}
              onClick={() => onRowClick?.(row)}
              onKeyDown={(event) => {
                if (onRowClick && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault()
                  onRowClick(row)
                }
              }}
              tabIndex={onRowClick ? 0 : undefined}
            >
              {columns.map((column, columnIndex) => (
                <td key={column.label} data-label={column.label} className={columnIndex === 0 ? 'primary-cell' : ''}>
                  {cell(column, row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty">{empty}</div>
  )
}

function Card({ title, action, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="card-head">
          <h3>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

function Section({ state, children }) {
  if (state.error) return <div className="error">{state.error}</div>
  if (state.loading && !state.data) return <div className="loading"><span className="spinner" /> Loading...</div>
  return children(state.data)
}

function StatCard({ label, value, hint, icon, featured }) {
  return (
    <div className={`stat ${featured ? 'featured' : ''}`}>
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon"><Icon name={icon} size={18} /></span>
      </div>
      <div className="stat-value">{value ?? 0}</div>
      <div className="stat-hint">{hint}</div>
    </div>
  )
}

function ActivityChart({ executions }) {
  const days = useMemo(() => {
    const list = Array.from({ length: 7 }, (_, index) => {
      const day = new Date()
      day.setHours(0, 0, 0, 0)
      day.setDate(day.getDate() - (6 - index))
      return { day, label: day.toLocaleDateString([], { weekday: 'short' }), count: 0 }
    })
    executions.forEach((item) => {
      const when = new Date(item.regdate)
      when.setHours(0, 0, 0, 0)
      const slot = list.find((entry) => entry.day.getTime() === when.getTime())
      if (slot) slot.count += 1
    })
    return list
  }, [executions])

  const width = 640, height = 250, left = 40, right = 16, top = 14, bottom = 30
  const maxValue = Math.max(4, Math.ceil(Math.max(...days.map((d) => d.count)) / 4) * 4)
  const x = (index) => left + (index * (width - left - right)) / (days.length - 1)
  const y = (value) => top + (1 - value / maxValue) * (height - top - bottom)
  const points = days.map((d, index) => [x(index), y(d.count)])
  const line = points.reduce((path, [px, py], index) => {
    if (index === 0) return `M${px},${py}`
    const [prevX, prevY] = points[index - 1]
    const mid = (px - prevX) / 2
    return `${path} C${prevX + mid},${prevY} ${px - mid},${py} ${px},${py}`
  }, '')
  const area = `${line} L${points.at(-1)[0]},${height - bottom} L${points[0][0]},${height - bottom} Z`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="chart">
      <defs>
        <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#159b7c" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#159b7c" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((tick) => {
        const value = (maxValue / 4) * tick
        return (
          <g key={tick}>
            <line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className="grid-line" />
            <text x={left - 10} y={y(value) + 4} textAnchor="end" className="axis">{value}</text>
          </g>
        )
      })}
      <path d={area} fill="url(#area)" />
      <path d={line} fill="none" stroke="#159b7c" strokeWidth="2.5" strokeLinecap="round" />
      {points.map(([px, py], index) => (
        <g key={index}>
          <circle cx={px} cy={py} r="4" className="dot"><title>{days[index].count} executions</title></circle>
          <text x={px} y={height - 8} textAnchor="middle" className="axis">{days[index].label}</text>
        </g>
      ))}
    </svg>
  )
}

function Donut({ counts }) {
  const entries = Object.entries(counts)
  const total = entries.reduce((sum, [, count]) => sum + count, 0)
  const radius = 72
  const circumference = 2 * Math.PI * radius
  let offset = 0
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 200 200" className="donut">
        <circle cx="100" cy="100" r={radius} fill="none" stroke="#e6ebf0" strokeWidth="22" />
        {total > 0 && entries.map(([name, count]) => {
          const length = (count / total) * circumference
          const segment = (
            <circle
              key={name} cx="100" cy="100" r={radius} fill="none"
              stroke={STATUS_COLORS[name] || STATUS_COLORS.UNKNOWN} strokeWidth="22"
              strokeDasharray={`${Math.max(length - 3, 0)} ${circumference - Math.max(length - 3, 0)}`}
              strokeDashoffset={-offset} transform="rotate(-90 100 100)"
            />
          )
          offset += length
          return segment
        })}
        <text x="100" y="94" textAnchor="middle" className="donut-caption">Total executions</text>
        <text x="100" y="122" textAnchor="middle" className="donut-total">{total}</text>
      </svg>
      <ul className="legend">
        {entries.map(([name, count]) => (
          <li key={name}>
            <span><i style={{ background: STATUS_COLORS[name] || STATUS_COLORS.UNKNOWN }} />{name.replace('_', ' ')}</span>
            <strong>{count}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

const EXECUTION_COLUMNS = [
  { label: 'Execution', render: (row) => <strong>#{row.execution_id}</strong> },
  { label: 'Catalog', render: (row) => row.catalog_name || row.catalog_id },
  { label: 'Schedule', key: 'schedule_id' },
  { label: 'Registered', render: (row) => formatDate(row.regdate) },
  { label: 'Updates', render: (row) => <span className="count">{row.history_count}</span> },
  { label: 'Status', render: (row) => <Badge name={row.status_name} /> },
]

function Dashboard({ refreshKey, query, onOpenExecution }) {
  const summary = useApi('/summary', refreshKey)
  const executions = useApi('/executions?limit=1000', refreshKey)
  const today = useApi('/active-schedules?today=true&limit=8', refreshKey)
  return (
    <div className="dashboard">
      <Section state={summary}>
        {(data) => (
          <>
            <section className="overview-hero">
              <div className="hero-copy">
                <span className="hero-kicker"><i /> OPERATIONS OVERVIEW</span>
                <h2>Every workflow.<br /><span>In motion.</span></h2>
                <p>A live view of scheduled workloads, execution activity, and service health.</p>
                <div className="hero-meta">
                  <span><i className="hero-meta-dot" /> Monitoring active</span>
                  <span className="hero-divider" />
                  <span>{new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</span>
                </div>
              </div>
              <div className="hero-stats">
                <div className="hero-total-label">ALL-TIME EXECUTIONS</div>
                <div className="hero-total">{data.executions ?? 0}</div>
                <div className="hero-total-foot"><Icon name="bolt" size={14} /> Across every workflow</div>
                <div className="hero-stat-row">
                  <div><span>Scheduled today</span><strong>{data.active_today ?? 0}</strong></div>
                  <div><span>Awaiting run</span><strong>{data.pending_today ?? 0}</strong></div>
                </div>
              </div>
              <div className="hero-orbit hero-orbit-one" />
              <div className="hero-orbit hero-orbit-two" />
            </section>
            <div className="stats">
              <StatCard label="Active today" value={data.active_today} hint="workloads scheduled today" icon="clock" />
              <StatCard label="Pending today" value={data.pending_today} hint="waiting to execute" icon="hourglass" />
              <StatCard label="Schedules" value={data.schedules} hint="configured workflows" icon="calendar" />
              <StatCard label="Catalog services" value={data.catalogs} hint="available integrations" icon="layers" />
            </div>
          </>
        )}
      </Section>
      <div className="dashboard-grid">
        <div className="dashboard-main">
          <Card title="Execution activity" action={<span className="tag"><span className="tag-dot" /> LAST 7 DAYS</span>} className="activity-card">
            <Section state={executions}>{(rows) => <ActivityChart executions={rows} />}</Section>
          </Card>
          <Card
            title="Recent executions"
            action={<span className="card-caption">Latest workflow runs</span>}
            className="recent-card"
          >
            <Section state={executions}>
              {(rows) => <Table rows={rows.slice(0, 8)} query={query} onRowClick={(row) => onOpenExecution(row.execution_id)} columns={EXECUTION_COLUMNS} />}
            </Section>
          </Card>
        </div>
        <aside className="dashboard-aside">
          <Card title="Execution health" action={<span className="card-caption">By status</span>}>
            <Section state={summary}>{(data) => <Donut counts={data.executions_by_status} />}</Section>
          </Card>
          <Card title="Today's schedule" action={<span className="today-count">TODAY</span>}>
            <Section state={today}>
              {(rows) =>
                rows.length ? (
                  <ul className="feed">
                    {rows.map((row) => (
                      <li key={row.active_schedule_id}>
                        <Avatar text={row.catalog_name || `C${row.catalog_id}`} />
                        <div className="feed-text">
                          <strong>{row.catalog_name || `Catalog ${row.catalog_id}`}</strong>
                          <span>{formatDate(row.scheduled_send_time)}</span>
                        </div>
                        <YesNo value={row.executed_flag} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="empty">Nothing scheduled today</div>
                )
              }
            </Section>
          </Card>
        </aside>
      </div>
    </div>
  )
}

function Executions({ refreshKey, query, onOpenExecution }) {
  const [status, setStatus] = useState('')
  const state = useApi(`/executions${status ? `?status=${status}` : ''}`, refreshKey)
  return (
    <>
      <div className="chips">
        <button className={!status ? 'chip active' : 'chip'} onClick={() => setStatus('')}>All</button>
        {STATUS_NAMES.map((name, index) => (
          <button
            key={name}
            className={status === String(index + 1) ? 'chip active' : 'chip'}
            style={{ '--c': STATUS_COLORS[name] }}
            onClick={() => setStatus(String(index + 1))}
          >
            {name.replace('_', ' ')}
          </button>
        ))}
      </div>
      <Card>
        <Section state={state}>
          {(rows) => <Table rows={rows} query={query} onRowClick={(row) => onOpenExecution(row.execution_id)} columns={EXECUTION_COLUMNS} />}
        </Section>
      </Card>
    </>
  )
}

function ExecutionDrawer({ executionId, refreshKey, onClose }) {
  const detail = useApi(`/executions/${executionId}`, refreshKey)
  const history = useApi(`/executions/${executionId}/history`, refreshKey)
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside className="drawer">
        <div className="drawer-head">
          <div>
            <small>EXECUTION</small>
            <h2>#{executionId}</h2>
          </div>
          <button className="close" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button>
        </div>
        <Section state={detail}>
          {(data) => (
            <div className="detail">
              <Badge name={data.status_name} />
              <div className="muted">{data.catalog_name || `Catalog ${data.catalog_id}`}</div>
              <div className="muted">Registered {formatDate(data.regdate)}</div>
            </div>
          )}
        </Section>
        <h4>Status history</h4>
        <Section state={history}>
          {(rows) =>
            rows.length ? (
              <ol className="timeline">
                {rows.map((row) => (
                  <li key={row.status_history_id} style={{ '--c': STATUS_COLORS[row.status_category] || STATUS_COLORS.UNKNOWN }}>
                    <div className="tl-head">
                      <strong>{row.status_code}</strong>
                      <Badge name={row.status_category} />
                    </div>
                    <div className="tl-msg">{row.status_message || '-'}</div>
                    <small className="muted">{formatDate(row.occurred_at)}</small>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="empty">No status updates recorded yet</div>
            )
          }
        </Section>
      </aside>
    </>
  )
}

function describeSchedule(row) {
  const time = row.scheduled_date ? new Date(row.scheduled_date).toLocaleTimeString([], { timeStyle: 'short' }) : ''
  if (row.schedule_type === 1) return formatDate(row.scheduled_date)
  const day = row.scheduled_day_name ? ` (${row.frequency === 3 ? `day ${row.scheduled_day_name}` : row.scheduled_day_name})` : ''
  return `${row.frequency_name || 'Recurring'}${day} at ${time}`
}

function ActiveSchedules({ refreshKey, query }) {
  const [today, setToday] = useState(true)
  const state = useApi(`/active-schedules?today=${today}`, refreshKey)
  return (
    <>
      <div className="chips">
        <button className={today ? 'chip active' : 'chip'} onClick={() => setToday(true)}>Today</button>
        <button className={!today ? 'chip active' : 'chip'} onClick={() => setToday(false)}>All days</button>
      </div>
      <Card>
        <Section state={state}>
          {(rows) => (
            <Table
              rows={rows}
              query={query}
              columns={[
                { label: 'Active ID', render: (row) => <strong>#{row.active_schedule_id}</strong> },
                { label: 'Schedule', key: 'schedule_id' },
                { label: 'Catalog', render: (row) => row.catalog_name || row.catalog_id },
                { label: 'Type', render: (row) => `${row.schedule_type_name}${row.frequency_name ? ` - ${row.frequency_name}` : ''}` },
                { label: 'Scheduled send time', render: (row) => formatDate(row.scheduled_send_time) },
                { label: 'Executed on', render: (row) => formatDate(row.executed_on) },
                { label: 'Executed', render: (row) => <YesNo value={row.executed_flag} /> },
                { label: 'Status', render: (row) => <Badge name={row.status_name} /> },
              ]}
            />
          )}
        </Section>
      </Card>
    </>
  )
}

function PayloadDrawer({ scheduleId, onClose }) {
  const state = useApi(`/schedules/${scheduleId}`, 0)
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside className="drawer wide">
        <div className="drawer-head">
          <div>
            <small>SCHEDULE</small>
            <h2>#{scheduleId}</h2>
          </div>
          <button className="close" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button>
        </div>
        <Section state={state}>
          {(data) => (
            <>
              <div className="detail">
                <Badge name={data.status_name} />
                <div className="muted">{data.catalog_name} - routed to {data.catalog_route || '-'}</div>
                <div className="muted">{data.schedule_type_name} - {describeSchedule(data)}</div>
              </div>
              <h4>Payload</h4>
              <pre className="code">{typeof data.payload === 'string' ? data.payload : JSON.stringify(data.payload, null, 2)}</pre>
            </>
          )}
        </Section>
      </aside>
    </>
  )
}

function Schedules({ refreshKey, query }) {
  const state = useApi('/schedules', refreshKey)
  const [selected, setSelected] = useState(null)
  return (
    <Card>
      <Section state={state}>
        {(rows) => (
          <Table
            rows={rows}
            query={query}
            onRowClick={(row) => setSelected(row.schedule_id)}
            columns={[
              { label: 'Schedule', render: (row) => <strong>#{row.schedule_id}</strong> },
              { label: 'Catalog', render: (row) => row.catalog_name || row.catalog_id },
              { label: 'Type', key: 'schedule_type_name' },
              { label: 'Runs', render: describeSchedule },
              { label: 'Registered', render: (row) => formatDate(row.regdate) },
              { label: 'Status', render: (row) => <Badge name={row.status_name} /> },
            ]}
          />
        )}
      </Section>
      {selected && <PayloadDrawer scheduleId={selected} onClose={() => setSelected(null)} />}
    </Card>
  )
}

function Catalog({ refreshKey, query }) {
  const state = useApi('/catalog', refreshKey)
  return (
    <Card>
      <Section state={state}>
        {(rows) => (
          <Table
            rows={rows}
            query={query}
            columns={[
              { label: 'ID', render: (row) => <strong>#{row.catalog_id}</strong> },
              { label: 'Name', key: 'name' },
              { label: 'Version', key: 'version' },
              { label: 'Description', key: 'short_desc' },
              { label: 'AI', render: (row) => <YesNo value={row.ai_flag} /> },
              { label: 'Scheduled', render: (row) => <YesNo value={row.schedule_flag} /> },
              { label: 'Ad hoc', render: (row) => <YesNo value={row.adhoc_flag} /> },
              { label: 'Endpoint', key: 'endpoint' },
            ]}
          />
        )}
      </Section>
    </Card>
  )
}

const FREQUENCIES = [
  [1, 'Daily'], [2, 'Weekly'], [3, 'Monthly'], [4, 'Weekdays (Mon-Fri)'], [5, 'Weekends (Sat-Sun)'],
]
const WEEKDAY_OPTIONS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function parsePayload(text) {
  if (!text.trim()) return { error: 'Payload is required' }
  try {
    const value = JSON.parse(text)
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return { error: 'Payload must be a JSON object' }
    return { value }
  } catch (error) {
    return { error: error.message }
  }
}

function localInputValue(date) {
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function useSubmit(path, onSuccess) {
  const [state, setState] = useState({ busy: false, error: null, result: null })
  const submit = async (body) => {
    setState({ busy: true, error: null, result: null })
    try {
      const result = await api(path, body)
      setState({ busy: false, error: null, result })
      onSuccess?.(result)
      return true
    } catch (error) {
      setState({ busy: false, error: error.message, result: null })
      return false
    }
  }
  return [state, submit]
}

function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

function PayloadEditor({ text, onChange }) {
  const parsed = parsePayload(text)
  const loadFile = async (event) => {
    const file = event.target.files?.[0]
    if (file) onChange(await file.text())
    event.target.value = ''
  }
  return (
    <div className="field">
      <span>Payload (JSON)</span>
      <textarea
        className="code-input" rows={12} spellCheck={false} value={text}
        placeholder='{"connectors": {"git": {"url": "https://..."}}}'
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="payload-bar">
        <span className={parsed.error ? 'bad' : 'good'}>{text.trim() ? (parsed.error ? parsed.error : 'Valid JSON object') : 'Paste or upload the JSON'}</span>
        <div>
          <button type="button" className="btn ghost" disabled={!parsed.value} onClick={() => onChange(JSON.stringify(parsed.value, null, 2))}>Format</button>
          <label className="btn ghost">
            Upload .json
            <input type="file" accept=".json,application/json" hidden onChange={loadFile} />
          </label>
        </div>
      </div>
    </div>
  )
}

function Feedback({ state, success }) {
  if (state.error) return <div className="error">{state.error}</div>
  if (state.result) return <div className="notice">{success(state.result)}</div>
  return null
}

function ScheduleForm({ refreshKey, onChanged }) {
  const catalogs = useApi('/catalog', refreshKey)
  const [catalogId, setCatalogId] = useState('')
  const [type, setType] = useState('one_time')
  const [scheduledAt, setScheduledAt] = useState('')
  const [sendTime, setSendTime] = useState('09:00')
  const [frequency, setFrequency] = useState(1)
  const [day, setDay] = useState('1')
  const [payloadText, setPayloadText] = useState('')
  const [minDate] = useState(() => localInputValue(new Date()))
  const [state, submit] = useSubmit('/schedules', onChanged)

  const options = catalogs.data || []
  const selectedCatalog = catalogId || String(options[0]?.catalog_id || '')
  const parsed = parsePayload(payloadText)
  const needsDay = type === 'recurring' && (Number(frequency) === 2 || Number(frequency) === 3)
  const ready = selectedCatalog && !parsed.error && (type === 'one_time' ? scheduledAt : sendTime)

  const onSubmit = (event) => {
    event.preventDefault()
    const body = { catalog_id: Number(selectedCatalog), schedule_type: type, payload: parsed.value }
    if (type === 'one_time') {
      body.scheduled_at = scheduledAt
    } else {
      body.send_time = sendTime
      body.frequency = Number(frequency)
      if (needsDay) body.scheduled_day = Number(day)
    }
    submit(body)
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <Section state={catalogs}>
        {() => (
          <Field label="Catalog" hint="The catalog's name is sent as the agent id and its route as the RabbitMQ routing key.">
            <select value={selectedCatalog} onChange={(event) => setCatalogId(event.target.value)}>
              {options.map((item) => <option key={item.catalog_id} value={item.catalog_id}>{item.name} (#{item.catalog_id})</option>)}
            </select>
          </Field>
        )}
      </Section>
      <div className="segmented">
        <button type="button" className={type === 'one_time' ? 'active' : ''} onClick={() => setType('one_time')}>One-time</button>
        <button type="button" className={type === 'recurring' ? 'active' : ''} onClick={() => setType('recurring')}>Recurring</button>
      </div>
      {type === 'one_time' ? (
        <Field label="Run at" hint="Runs once, on this date, at this time.">
          <input type="datetime-local" value={scheduledAt} min={minDate} onChange={(event) => setScheduledAt(event.target.value)} />
        </Field>
      ) : (
        <div className="row">
          <Field label="Frequency">
            <select value={frequency} onChange={(event) => setFrequency(event.target.value)}>
              {FREQUENCIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          {needsDay && (
            Number(frequency) === 2 ? (
              <Field label="Day of week">
                <select value={day} onChange={(event) => setDay(event.target.value)}>
                  {WEEKDAY_OPTIONS.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
                </select>
              </Field>
            ) : (
              <Field label="Day of month" hint="Months without this day are skipped.">
                <input type="number" min="1" max="31" value={day} onChange={(event) => setDay(event.target.value)} />
              </Field>
            )
          )}
          <Field label="Time of day">
            <input type="time" value={sendTime} onChange={(event) => setSendTime(event.target.value)} />
          </Field>
        </div>
      )}
      <PayloadEditor text={payloadText} onChange={setPayloadText} />
      <Feedback state={state} success={(result) => `Schedule #${result.schedule_id} created. The scheduler picks it up at its next daily load.`} />
      <button className="btn primary" disabled={!ready || state.busy}>{state.busy ? 'Creating...' : 'Create schedule'}</button>
    </form>
  )
}

const EMPTY_CATALOG = { name: '', version: 1, short_desc: '', long_desc: '', route: '', endpoint: '', display_order: 1, ai_flag: false, schedule_flag: true, adhoc_flag: false }

function CatalogForm({ onChanged }) {
  const [form, setForm] = useState(EMPTY_CATALOG)
  const [state, submit] = useSubmit('/catalog', onChanged)
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }))
  const ready = form.name.trim() && form.short_desc.trim() && form.route.trim() && form.endpoint.trim()

  const onSubmit = async (event) => {
    event.preventDefault()
    const body = { ...form, version: Number(form.version), display_order: Number(form.display_order), long_desc: form.long_desc.trim() || null }
    if (await submit(body)) setForm(EMPTY_CATALOG)
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <div className="row">
        <Field label="Name (agent id)" hint="Up to 35 characters. Sent as the agentId of the execution.">
          <input maxLength={35} value={form.name} onChange={set('name')} placeholder="vulnerability-remediation-agent" />
        </Field>
        <Field label="Version">
          <input type="number" min="1" max="9999" value={form.version} onChange={set('version')} />
        </Field>
      </div>
      <Field label="Short description">
        <input maxLength={135} value={form.short_desc} onChange={set('short_desc')} />
      </Field>
      <Field label="Long description (optional)">
        <textarea rows={3} maxLength={500} value={form.long_desc} onChange={set('long_desc')} />
      </Field>
      <div className="row">
        <Field label="Route" hint="RabbitMQ routing key the execution is published to.">
          <input value={form.route} onChange={set('route')} placeholder="agent.vulnerability.execute" />
        </Field>
        <Field label="Endpoint">
          <input value={form.endpoint} onChange={set('endpoint')} placeholder="/api/workflows" />
        </Field>
        <Field label="Display order">
          <input type="number" min="0" max="99999" value={form.display_order} onChange={set('display_order')} />
        </Field>
      </div>
      <div className="checks">
        <label><input type="checkbox" checked={form.ai_flag} onChange={set('ai_flag')} /> AI agent</label>
        <label><input type="checkbox" checked={form.schedule_flag} onChange={set('schedule_flag')} /> Can be scheduled</label>
        <label><input type="checkbox" checked={form.adhoc_flag} onChange={set('adhoc_flag')} /> Ad hoc runs</label>
      </div>
      <Feedback state={state} success={(result) => `Catalog #${result.catalog_id} (${result.name}) created.`} />
      <button className="btn primary" disabled={!ready || state.busy}>{state.busy ? 'Creating...' : 'Create catalog'}</button>
    </form>
  )
}

function Create({ refreshKey, onChanged }) {
  const [mode, setMode] = useState('schedule')
  return (
    <>
      <div className="chips">
        <button className={mode === 'schedule' ? 'chip active' : 'chip'} onClick={() => setMode('schedule')}>New schedule</button>
        <button className={mode === 'catalog' ? 'chip active' : 'chip'} onClick={() => setMode('catalog')}>New catalog</button>
      </div>
      <Card title={mode === 'schedule' ? 'Create a schedule' : 'Create a catalog'} className="form-card">
        {mode === 'schedule'
          ? <ScheduleForm refreshKey={refreshKey} onChanged={onChanged} />
          : <CatalogForm onChanged={onChanged} />}
      </Card>
    </>
  )
}

const VIEWS = { Dashboard, Executions, 'Active Schedules': ActiveSchedules, Schedules, Catalog, Create }

export default function App() {
  const [tab, setTab] = useState(NAV[0].name)
  const [auto, setAuto] = useState(true)
  const [query, setQuery] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [openExecution, setOpenExecution] = useState(null)
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), [])

  useEffect(() => {
    if (!auto) return undefined
    const timer = setInterval(refresh, 15000)
    return () => clearInterval(timer)
  }, [auto, refresh])

  const View = VIEWS[tab]
  const descriptions = {
    Dashboard: 'A real-time view of your scheduled workloads and execution health.',
    Executions: 'Track run history, status changes, and execution outcomes.',
    'Active Schedules': 'Monitor scheduled workloads and their delivery status.',
    Schedules: 'Manage configured one-time and recurring schedules.',
    Catalog: 'Browse the services and agents available to your workflows.',
    Create: 'Configure a new schedule or add a catalog integration.',
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo"><Icon name="bolt" size={19} /></span>
          <div className="brand-copy">
            <strong>SDLC<span> / </span>MONITOR</strong>
            <small>OPERATIONS PLATFORM</small>
          </div>
        </div>
        <div className="workspace-indicator">
          <span className="workspace-glyph">O</span>
          <div><small>WORKSPACE</small><strong>Orchestration</strong></div>
          <span className="workspace-chevron">⌄</span>
        </div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Primary navigation">
          {NAV.map((item) => (
            <button
              key={item.name}
              className={item.name === tab ? 'active' : ''}
              aria-current={item.name === tab ? 'page' : undefined}
              onClick={() => setTab(item.name)}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.name}</span>
              {item.name === 'Executions' && <span className="nav-live-dot" aria-label="Live updates" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="system-card">
            <span className="system-mark"><i /></span>
            <div><strong>All systems normal</strong><small>Workflow engine operational</small></div>
          </div>
          <div className="sidebar-user">
            <span className="header-avatar">S</span>
            <div><strong>SDLC Monitor</strong><small>Operations workspace</small></div>
            <span className="workspace-chevron">···</span>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-context">
            <span>Workspace</span><b>/</b><strong>{tab}</strong>
          </div>
          <div className="header-actions">
            <label className="search">
              <Icon name="search" size={16} />
              <input aria-label="Search records" placeholder="Search records..." value={query} onChange={(event) => setQuery(event.target.value)} />
              <kbd>/</kbd>
            </label>
            <span className={`live-indicator ${auto ? 'is-live' : ''}`}>
              <i />{auto ? 'LIVE' : 'PAUSED'}
            </span>
            <label className="auto-control" title="Toggle automatic refresh">
              <span>Auto-refresh</span>
              <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} />
              <i />
            </label>
            <button className="icon-btn" onClick={refresh} aria-label="Refresh data" title="Refresh data"><Icon name="refresh" size={17} /></button>
          </div>
        </header>
        <main className="app-main">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span>OPERATIONS</span><b>/</b>{tab.toUpperCase()}</div>
              <h1>{tab === 'Dashboard' ? 'Operations overview' : tab}</h1>
              <p>{descriptions[tab]}</p>
            </div>
            {tab !== 'Create' && (
              <button className="create-shortcut" onClick={() => setTab('Create')}>
                <Icon name="plus" size={17} /> New workflow
              </button>
            )}
          </div>
          <div className={`page-content ${tab === 'Dashboard' ? 'dashboard-content' : ''}`}>
            <View refreshKey={refreshKey} query={query} onOpenExecution={setOpenExecution} onChanged={refresh} />
          </div>
          <footer className="app-footer">
            <span>SDLC MONITOR <i>•</i> WORKFLOW OPERATIONS</span>
            <span>Refresh interval <strong>15 sec</strong></span>
          </footer>
        </main>
      </div>
      {openExecution && (
        <ExecutionDrawer executionId={openExecution} refreshKey={refreshKey} onClose={() => setOpenExecution(null)} />
      )}
    </div>
  )
}
