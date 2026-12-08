'use client'

import { useEffect, useState } from 'react'
import { MidasLogo } from '@/components/MidasLogo'
import { Login, Management, type SocData, requestSOC } from '@/components/SocManagement'
import { Moon, Sun } from 'lucide-react'
import { Icon, Modal } from '@/components/SocUI'
import {
  DEFAULT_CRITICAL_THRESHOLD,
  DashboardView,
  StatusBadge,
  WARNING_THRESHOLD,
  severityLabel,
} from '@/components/dashboard/DashboardView'
import { EventsView } from '@/components/events/EventsView'
import { DetectionsView } from '@/components/detections/DetectionsView'
import { BlocksView } from '@/components/blocks/BlocksView'

export interface TelemetryEvent {
  id: number
  recordId: string
  system: string
  timestamp?: string
  time: string
  host?: string
  ip: string
  method: string
  endpoint: string
  code: number
  bytes?: number
  requestTime?: number
  userAgent?: string
  referer?: string
  ruleHits?: string[]
  mlScore?: number
  finalScore?: number
  severity?: 'normal' | 'alerta' | 'critico'
  score: number
  vector: string
  description: string
  explanation?: string
}

type Event = TelemetryEvent

type NotificationConfig = {
  email: string
  emailActive: boolean
  slack: string
  slackActive: boolean
}

function AdminSettings({
  config,
  threshold,
  onSave,
  onClose,
}: {
  config: NotificationConfig
  threshold: number
  onSave: (value: NotificationConfig) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(config)
  return (
    <Modal label="Configuración de Notificaciones al Administrador" onClose={onClose}>
      <form
        className="admin-settings"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(draft)
        }}
      >
        <div className="settings-intro">
          <span className="icon-box red">
            <Icon name="bell" />
          </span>
          <div>
            <h2>Alertas Admin</h2>
          </div>
        </div>
        <section className="channel-card">
          <div className="channel-heading">
            <h3>
              <Icon name="mail" size={18} /> Canal Email{' '}
              <span>({draft.emailActive ? 'Activo' : 'Inactivo'})</span>
            </h3>
            <button
              className="channel-toggle"
              type="button"
              role="switch"
              aria-label="Activar canal Email"
              aria-checked={draft.emailActive}
              onClick={() => setDraft({ ...draft, emailActive: !draft.emailActive })}
            >
              <span />
            </button>
          </div>
          <label htmlFor="admin-email">Email del administrador</label>
          <input
            id="admin-email"
            type="email"
            required
            value={draft.email}
            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
          />
          <p>Proveedor: Nodemailer SMTP Externo (deduplicado cada 15 min)</p>
        </section>
        <section className="channel-card">
          <div className="channel-heading">
            <h3>
              <Icon name="slack" size={18} /> Canal Slack Webhook{' '}
              <span>({draft.slackActive ? 'Activo' : 'Inactivo'})</span>
            </h3>
            <button
              className="channel-toggle"
              type="button"
              role="switch"
              aria-label="Activar canal Slack"
              aria-checked={draft.slackActive}
              onClick={() => setDraft({ ...draft, slackActive: !draft.slackActive })}
            >
              <span />
            </button>
          </div>
          <label htmlFor="admin-slack">URL del webhook</label>
          <input
            id="admin-slack"
            type="url"
            pattern="https://hooks\.slack\.com/services/.+"
            title="Usa una URL HTTPS de hooks.slack.com/services/"
            required
            value={draft.slack}
            onChange={(e) => setDraft({ ...draft, slack: e.target.value })}
          />
          <p>Canal: #soc-alertas-midas</p>
        </section>
        <div className="trigger-rule">
          <span className="eyebrow">REGLA DE DISPARO</span>
          <p>
            Enviar alerta automática cuando Score combinado (Reglas + Isolation Forest) &gt;={' '}
            {threshold.toFixed(2)}
          </p>
        </div>
        <div className="actions">
          <button className="button primary" type="submit">
            <Icon name="check" size={16} />
            Guardar configuración
          </button>
          <button className="button" type="button" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false)
  const [themeReady, setThemeReady] = useState(false)
  useEffect(() => {
    try {
      const stored = localStorage.getItem('midas-theme')
      setDarkMode(stored === 'dark')
    } catch {}
    setThemeReady(true)
  }, [])
  useEffect(() => {
    if (!themeReady) return
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    try {
      localStorage.setItem('midas-theme', darkMode ? 'dark' : 'light')
    } catch {}
  }, [darkMode, themeReady])

  const [data, setData] = useState<SocData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState('')
  const activeSystem = data?.systems.find((system) => system.id === activeId) ?? data?.systems[0]
  const activeThreshold = Math.max(
    DEFAULT_CRITICAL_THRESHOLD,
    activeSystem?.threshold ?? DEFAULT_CRITICAL_THRESHOLD,
  )
  const systemSeverity = (score: number) => severityLabel(score, activeThreshold)
  const events = (data?.events ?? []).filter((event) => event.system === activeSystem?.id)
  const detections = data?.detections ?? []
  const blocks = data?.blocks ?? []
  const allowlist = data?.allowlist ?? []
  const mlModels = data?.mlModels ?? []
  const notifications = data?.notifications ?? []

  const readOnly = data?.user.role === 'AUDITOR'
  const [pendingAction, setPendingAction] = useState(false)
  const [tab, setTab] = useState('dashboard')
  const [now, setNow] = useState(new Date())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('Todos')
  const [vector, setVector] = useState('Todos los vectores')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Event | null>(null)
  const [modal, setModal] = useState(false)
  const [note, setNote] = useState('')

  const eventActions = (data?.actions ?? []).filter(
    (action) => action.event === selected?.recordId,
  )
  const incident =
    eventActions
      .filter((action) => ['Reconocido', 'Falso positivo', 'Cerrado'].includes(action.action))
      .at(-1)?.action || 'Pendiente de revisión'
  const notes = eventActions
    .filter((action) => action.action === 'Nota')
    .map((action) => `${action.createdAt.slice(11, 19)} UTC — ${action.message}`)

  const blockedIPs = blocks
    .filter((b) => ['propuesto', 'aprobado', 'aplicado'].includes(b.status))
    .map((b) => b.ip)

  const [resentByEvent, setResentByEvent] = useState<Record<number, string>>({})
  const [adminOpen, setAdminOpen] = useState(false)
  const [notificationConfig, setNotificationConfig] = useState<NotificationConfig>({
    email: 'xicode2025@gmail.com',
    emailActive: true,
    slack: 'https://hooks.slack.com/services/T000/B000/X000',
    slackActive: false,
  })
  const [toast, setToast] = useState('')
  const [range, setRange] = useState('Últimos 60 min')

  async function reloadData() {
    const result: SocData = await requestSOC('data')
    setData(result)
    setActiveId((current) =>
      result.systems.some((system) => system.id === current)
        ? current
        : result.user.activeSystem || result.systems[0]?.id || '',
    )
  }

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const result: SocData = await requestSOC('data')
        if (alive) {
          setData(result)
          setActiveId(result.user.activeSystem || result.systems[0]?.id || '')
        }
      } catch {
        // Usuario sin sesión activa: mostrará Login
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  // Streaming en tiempo real con SSE (/soc-api/stream) + reconexión automática (Iteración 3)
  useEffect(() => {
    if (!data) return
    let es: EventSource | null = null
    let debounceTimer: ReturnType<typeof setTimeout> | null = null

    let lastReload = 0
    const triggerReload = () => {
      if (document.visibilityState !== 'visible' || debounceTimer) return
      const wait = Math.max(250, 3_000 - (Date.now() - lastReload))
      debounceTimer = setTimeout(() => {
        debounceTimer = null
        lastReload = Date.now()
        reloadData().catch(() => {})
      }, wait)
    }

    try {
      es = new EventSource('/soc-api/stream')
      es.addEventListener('soc-update', triggerReload)
    } catch {
      // Fallback si el navegador bloquea EventSource
    }

    const fallbackTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        reloadData().catch(() => {})
      }
    }, 20_000)

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer)
      if (es) es.close()
      window.clearInterval(fallbackTimer)
    }
  }, [Boolean(data)])

  useEffect(() => {
    setSelected(
      (current) =>
        events.find((event) => event.recordId === current?.recordId) ?? events[0] ?? null,
    )
  }, [activeSystem?.id, data?.events])

  useEffect(() => {
    setQuery('')
    setFilter('Todos')
    setVector('Todos los vectores')
    setPage(1)
    setNote('')
  }, [activeSystem?.id])

  async function selectActive(id: string) {
    await requestSOC('systems', { operation: 'select', id })
    setActiveId(id)
    setToast('Aplicativo activo actualizado')
  }

  async function recordAction(action: string, message: string) {
    if (!selected || readOnly || pendingAction) return false
    setPendingAction(true)
    try {
      const result = await requestSOC('actions', { event: selected.recordId, action, message })
      setData((current) =>
        current ? { ...current, actions: [result.action, ...current.actions] } : null,
      )
      return true
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo registrar la acción.')
      return false
    } finally {
      setPendingAction(false)
    }
  }

  const setIncident = (value: string) =>
    recordAction(value, `Incidente ${value.toLowerCase()} por ${data?.user.name}`)

  async function logout() {
    try {
      await requestSOC('session', { operation: 'logout' })
      setData(null)
      setSelected(null)
      setTab('dashboard')
      setModal(false)
      setAdminOpen(false)
      setToast('')
      setActiveId('')
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo cerrar sesión.')
    }
  }

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(''), 4000)
      return () => clearTimeout(id)
    }
  }, [toast])

  const filtered = events.filter(
    (e) =>
      (e.ip.includes(query) ||
        e.endpoint.toLowerCase().includes(query.toLowerCase()) ||
        e.vector.toLowerCase().includes(query.toLowerCase())) &&
      (filter === 'Todos' || systemSeverity(e.score) === filter) &&
      (vector === 'Todos los vectores' || e.vector === vector),
  )

  const inspect = (e?: Event) => {
    if (!e) return
    setSelected(e)
    setModal(true)
    setNote('')
  }

  const resendAlert = async () => {
    if (!selected) return
    const channels = [
      notificationConfig.emailActive ? notificationConfig.email : '',
      notificationConfig.slackActive ? 'Slack #soc-alertas-midas' : '',
    ].filter(Boolean)
    const message = `Alerta despachada a ${channels.join(' y ')}`
    if (!(await recordAction('Reenvío solicitado', message))) return
    setResentByEvent((current) => ({ ...current, [selected.id]: message }))
    setToast(message)
  }

  const exportCSV = () => {
    const text = [
      'UTC,Host,IP,Endpoint,Metodo,Respuesta,Score,Estado,Vector',
      ...filtered.map(
        (e) =>
          `${e.time},${e.host ?? activeSystem?.host ?? ''},${e.ip},"${e.endpoint.replace(/"/g, '""')}",${e.method},${e.code},${e.score},${systemSeverity(e.score)},"${e.vector}"`,
      ),
    ].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8;' }))
    a.download = `midas-eventos-${activeSystem?.host ?? 'soc'}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    setToast('CSV exportado con los filtros actuales')
  }

  const selectedIpEventsCount = selected ? events.filter((e) => e.ip === selected.ip).length : 0
  const selectedNotifications = selected
    ? notifications.filter((n) => n.ip === selected.ip)
    : []

  const detail = selected ? (
    <div className="detail-content">
      <div className={`incident-banner ${systemSeverity(selected.score).toLowerCase()}`}>
        <span className="icon-box">
          <Icon
            name={
              systemSeverity(selected.score) === 'Crítico'
                ? 'alert'
                : selected.score >= WARNING_THRESHOLD
                  ? 'pulse'
                  : 'check'
            }
            size={25}
          />
        </span>
        <div>
          <span className="eyebrow">EVENTO FORENSE · #{selected.id}</span>
          <h2>
            {selected.score >= WARNING_THRESHOLD ? systemSeverity(selected.score) : 'Log'} ·{' '}
            {selected.vector}
          </h2>
        </div>
        {selected.score >= WARNING_THRESHOLD && (
          <StatusBadge score={selected.score} threshold={activeThreshold} />
        )}
      </div>
      <div className="detail-grid">
        {[
          ['IP de origen', selected.ip],
          ['Endpoint solicitado', `${selected.method} ${selected.endpoint}`],
          ['Eventos recientes de IP', `${selectedIpEventsCount} evento(s) en ventana`],
          ['Score combinado', selected.score.toFixed(2)],
          ['Marca temporal UTC', selected.time],
          ['Estado del incidente', incident],
        ].map(([label, val]) => (
          <div className="detail-field" key={label}>
            <span>{label}</span>
            <strong>{val}</strong>
          </div>
        ))}
      </div>
      <section className="ai-analysis">
        <div className="block-heading">
          <span className="icon-box red">
            <Icon name="brain" />
          </span>
          <div>
            <h3>Explicación del motor (Reglas + Isolation Forest)</h3>
          </div>
        </div>
        <p>{selected.explanation || selected.description}</p>
        {selected.userAgent && selected.userAgent !== '-' && (
          <p className="mt-2 font-mono text-[11px] text-(--muted)">
            User-Agent: {selected.userAgent}
          </p>
        )}
      </section>
      <section className="notification-evidence">
        <h3>
          {selectedNotifications.length > 0 || resentByEvent[selected.id]
            ? 'Registro de notificaciones'
            : 'Notificación'}
        </h3>
        {selectedNotifications.length > 0 || resentByEvent[selected.id] ? (
          <div className="mt-3 space-y-1.5 text-xs">
            {selectedNotifications.slice(0, 3).map((n) => (
              <p key={n.id}>
                {n.channel.toUpperCase()} → {n.recipient} ({n.status.toUpperCase()} ·{' '}
                {String(n.sentAt).slice(11, 19)} UTC)
              </p>
            ))}
            {resentByEvent[selected.id] && <p>{resentByEvent[selected.id]}</p>}
          </div>
        ) : (
          <p className="mt-3 text-xs text-(--muted)">Sin envío automático registrado para esta IP</p>
        )}
      </section>
      <fieldset disabled={readOnly || pendingAction} className="operator">
        <h3>Acciones del operador</h3>
        <div className="actions">
          <button
            className="button primary"
            onClick={() => {
              setIncident('Reconocido')
              setToast('Incidente reconocido en la bitácora')
            }}
          >
            <Icon name="check" />
            Reconocer incidente
          </button>
          <button
            className="button"
            onClick={() => {
              setIncident('Falso positivo')
              setToast('Clasificación de falso positivo guardada')
            }}
          >
            Falso positivo
          </button>
          <button
            className="button"
            onClick={() => {
              setIncident('Cerrado')
              setToast('Incidente cerrado')
            }}
          >
            Cerrar alerta
          </button>
          <button
            className="button danger"
            disabled={blockedIPs.includes(selected.ip)}
            onClick={async () => {
              setPendingAction(true)
              try {
                await requestSOC('blocks', {
                  operation: 'propose',
                  ip: selected.ip,
                  system: activeSystem?.id,
                  reason: selected.explanation || selected.description,
                  ttlMinutes: 60,
                })
                await reloadData()
                setToast(`Propuesta de bloqueo creada para ${selected.ip}`)
              } catch (err) {
                setToast(err instanceof Error ? err.message : 'No se pudo proponer el bloqueo.')
              } finally {
                setPendingAction(false)
              }
            }}
          >
            <Icon name={blockedIPs.includes(selected.ip) ? 'check' : 'block'} size={17} />
            {blockedIPs.includes(selected.ip)
              ? `IP en cola de bloqueo (${selected.ip})`
              : 'Proponer bloqueo de IP'}
          </button>
          <button
            className="button"
            disabled={!notificationConfig.emailActive && !notificationConfig.slackActive}
            onClick={resendAlert}
          >
            <Icon name="send" size={17} />
            {resentByEvent[selected.id] ? 'Reenviar de nuevo' : 'Reenviar alerta'}
          </button>
        </div>
      </fieldset>
      <fieldset disabled={readOnly || pendingAction} className="notes">
        <h3>Notas de auditoría</h3>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Añade contexto, hallazgos o acciones realizadas…"
        />
        <button
          className="button"
          disabled={!note.trim()}
          onClick={async () => {
            if (await recordAction('Nota', note.trim())) {
              setNote('')
              setToast('Nota guardada en la bitácora de auditoría')
            }
          }}
        >
          Guardar nota <Icon name="arrow" size={16} />
        </button>
        {notes.map((n, i) => (
          <p className="saved-note" key={i}>
            {n}
          </p>
        ))}
      </fieldset>
      {readOnly && <p className="mt-4 text-xs text-(--muted)">AUDITOR · Acceso de solo lectura</p>}
    </div>
  ) : (
    <div className="empty">No hay eventos registrados para este sistema.</div>
  )

  if (loading)
    return (
      <div className="grid min-h-screen place-items-center bg-(--canvas) text-(--ink)">
        <div className="flex items-center gap-3 rounded-2xl border-2 border-black bg-(--panel) p-7 shadow-[4px_4px_0_#000]">
          <Icon name="shield" size={28} />
          <span className="text-sm font-bold">MIDAS SIEM · Verificando sesión…</span>
        </div>
      </div>
    )

  if (!data)
    return (
      <Login
        darkMode={darkMode}
        toggleTheme={() => setDarkMode((value) => !value)}
        onLogin={async () => {
          setTab('dashboard')
          await reloadData()
        }}
      />
    )

  const criticalCount = events.filter((event) => event.score >= activeThreshold).length
  const pendingBlocksCount = blocks.filter((b) => b.status === 'propuesto').length

  return (
    <div className="app">
      <header className="header">
        <a className="brand" href="#" onClick={() => setTab('dashboard')}>
          <MidasLogo />
          <span>
            MIDAS
            <span className="brand-sub">
              SIEM <i>v1.0</i>
            </span>
          </span>
        </a>
        <div className="header-right">
          <button
            className="button theme-toggle"
            type="button"
            aria-label="Modo oscuro"
            aria-pressed={darkMode}
            title={darkMode ? 'Cambiar a modo normal' : 'Cambiar a modo oscuro'}
            onClick={() => setDarkMode((value) => !value)}
          >
            {darkMode ? (
              <Sun size={17} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Moon size={17} strokeWidth={2.5} aria-hidden="true" />
            )}
            <span>{darkMode ? 'Modo normal' : 'Modo oscuro'}</span>
          </button>
          <a
            className="button official-link"
            href={`https://${activeSystem?.host || 'elclubdelatrivia.xicode.site'}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir app monitoreada <Icon name="external" size={15} />
          </a>
          <button className="button admin-alerts" onClick={() => setAdminOpen(true)}>
            <Icon name="bell" size={17} />
            Alertas Admin
          </button>
          <span className="clock">
            <Icon name="clock" size={16} />
            {now.toISOString().slice(11, 19)} <small>UTC</small>
          </span>
          <span className="header-divider" />
          <div className="avatar">
            {data.user.role === 'ADMIN' ? 'AD' : data.user.role === 'AUDITOR' ? 'AU' : 'AS'}
          </div>
          <div className="user">
            <strong>
              {data.user.role === 'ADMIN'
                ? 'Admin SOC'
                : data.user.role === 'AUDITOR'
                  ? 'Auditor'
                  : 'Analista SOC'}
            </strong>
            <span>{data.user.name}</span>
          </div>
          <button
            className="button"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            onClick={logout}
          >
            <Icon name="logout" size={17} />
          </button>
        </div>
      </header>
      <main>
        <div className="nav-row">
          <nav aria-label="Navegación principal">
            {[
              ['dashboard', 'grid', 'Resumen'],
              ['logs', 'list', 'Eventos'],
              ['incidents', 'shield', 'Detecciones'],
              ['blocks', 'block', 'Bloqueos'],
              ['systems', 'server', 'Sistemas'],
              ['users', 'users', 'Usuarios'],
            ].map(([id, icon, label]) => (
              <button
                key={id}
                aria-current={tab === id ? 'page' : undefined}
                className={[
                  tab === id ? 'active' : '',
                  id === 'incidents' ? 'incident-tab' : '',
                ].join(' ')}
                onClick={() => {
                  setTab(id)
                  setPage(1)
                }}
              >
                <Icon name={icon} size={17} />
                {label}
                {id === 'incidents' && <span className="nav-count">{criticalCount}</span>}
                {id === 'blocks' && pendingBlocksCount > 0 && (
                  <span className="nav-count">{pendingBlocksCount}</span>
                )}
              </button>
            ))}
          </nav>
          <label className="workspace active-app">
            <Icon name="globe" size={16} />
            <span className="sr-only">App activa</span>
            <select
              aria-label="App activa"
              value={activeSystem?.id ?? ''}
              onChange={(event) =>
                selectActive(event.target.value).catch((error) => setToast(error.message))
              }
            >
              {data.systems.map((system) => (
                <option key={system.id} value={system.id}>
                  App activa: {system.host} ({system.status === 'online' ? 'Online' : 'En espera'})
                </option>
              ))}
            </select>
            <span
              className={`live-dot ${activeSystem?.status === 'online' ? '' : 'bg-amber-500!'}`}
            />
          </label>
        </div>
        {tab !== 'systems' && tab !== 'users' && (
          <div className="page-heading">
            <div>
              <h1>
                {tab === 'dashboard'
                  ? (activeSystem?.name ?? 'Sin sistema activo')
                  : tab === 'logs'
                    ? 'Eventos de telemetría'
                    : tab === 'blocks'
                      ? 'Gestión de bloqueos y Allowlist'
                      : 'Detecciones e incidentes'}
              </h1>
              {tab === 'dashboard' && <p>{activeSystem?.host}</p>}
            </div>
            <div className="heading-actions">
              <span className="live-label">
                <span className="live-dot" />
                Tiempo real (SSE)
              </span>
              <button className="button" onClick={exportCSV}>
                <Icon name="down" size={17} />
                Exportar CSV
              </button>
            </div>
          </div>
        )}
        <div
          className={`feedback-slot${toast ? ' has-feedback' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast && (
            <>
              <Icon name="check" size={16} />
              <span>{toast}</span>
            </>
          )}
        </div>
        {tab === 'systems' || tab === 'users' ? (
          <Management
            key={tab}
            tab={tab}
            data={data}
            activeId={activeSystem?.id ?? ''}
            selectActive={selectActive}
            onChanged={reloadData}
            notify={setToast}
          />
        ) : tab === 'dashboard' ? (
          <DashboardView
            activeSystem={activeSystem}
            events={events}
            detections={detections}
            blocks={blocks}
            mlModels={mlModels}
            minuteSeries={data.minuteSeries ?? []}
            userRole={data.user.role}
            range={range}
            setRange={setRange}
            onInspect={inspect}
            onOpenLogs={() => setTab('logs')}
            onOpenDetections={() => setTab('incidents')}
            onOpenBlocks={() => setTab('blocks')}
            onReload={reloadData}
            notify={setToast}
          />
        ) : tab === 'logs' ? (
          <EventsView
            events={events}
            filtered={filtered}
            threshold={activeThreshold}
            query={query}
            setQuery={setQuery}
            filter={filter}
            setFilter={setFilter}
            vector={vector}
            setVector={setVector}
            page={page}
            setPage={setPage}
            onExportCSV={exportCSV}
            onInspect={inspect}
          />
        ) : tab === 'blocks' ? (
          <BlocksView
            blocks={blocks}
            allowlist={allowlist}
            activeSystem={activeSystem}
            userRole={data.user.role}
            onReload={reloadData}
            notify={setToast}
          />
        ) : (
          <DetectionsView
            detections={detections}
            events={events}
            blocks={blocks}
            activeSystemId={activeSystem?.id ?? ''}
            threshold={activeThreshold}
            readOnly={Boolean(readOnly)}
            detailNode={detail}
            onReload={reloadData}
            notify={setToast}
          />
        )}
        <footer className="soc-footer">MIDAS SIEM v1.0</footer>
      </main>
      {modal && (
        <Modal label="Inspección forense" onClose={() => setModal(false)}>
          {detail}
          {toast && (
            <p className="inline-feedback" role="status">
              {toast}
            </p>
          )}
        </Modal>
      )}
      {adminOpen && (
        <AdminSettings
          config={notificationConfig}
          threshold={activeThreshold}
          onClose={() => setAdminOpen(false)}
          onSave={(value) => {
            setNotificationConfig(value)
            setAdminOpen(false)
            setToast('Configuración de notificaciones guardada para esta sesión')
          }}
        />
      )}
    </div>
  )
}
