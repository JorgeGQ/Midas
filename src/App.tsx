'use client'

import { useEffect, useState } from 'react'
import { MidasLogo } from '@/components/MidasLogo'
import { Login, Management, type SocData, requestSOC } from '@/components/SocManagement'
import { Moon, Sun } from 'lucide-react'
import { Icon, Modal } from '@/components/SocUI'

export interface TelemetryEvent {
  id: number
  recordId: string
  system: string
  time: string
  ip: string
  method: string
  endpoint: string
  code: number
  score: number
  vector: string
  description: string
}
type Event = TelemetryEvent
const severity = (score: number, threshold = 0.75) =>
  score >= threshold ? 'Crítico' : score >= 0.45 ? 'Alerta' : 'Normal'
function Badge({ score, threshold = 0.75 }: { score: number; threshold?: number }) {
  return (
    <span className={`status ${severity(score, threshold).toLowerCase()}`}>
      <Icon name={score >= threshold ? 'alert' : score >= 0.45 ? 'pulse' : 'check'} size={13} />
      {severity(score, threshold)}
    </span>
  )
}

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
          <p>Proveedor: Resend SMTP</p>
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
          <p>Enviar alerta automática cuando Score Isolation Forest &gt;= {threshold.toFixed(2)}</p>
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
      setDarkMode(localStorage.getItem('midas-theme') === 'dark')
    } catch {}
    setThemeReady(true)
  }, [])
  useEffect(() => {
    if (!themeReady) return
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    try {
      localStorage.setItem('midas-theme', darkMode ? 'dark' : 'light')
    } catch {
      /* Theme still works when browser storage is unavailable. */
    }
  }, [darkMode, themeReady])
  const [data, setData] = useState<SocData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeId, setActiveId] = useState('')
  const activeSystem = data?.systems.find((system) => system.id === activeId) ?? data?.systems[0]
  const systemSeverity = (score: number) => severity(score, activeSystem?.threshold ?? 0.75)
  const events = (data?.events ?? []).filter((event) => event.system === activeSystem?.id)
  const currentScore = Math.max(0, ...events.map((event) => event.score))
  const currentSeverity = systemSeverity(currentScore)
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
  const eventActions = (data?.actions ?? []).filter((action) => action.event === selected?.recordId)
  const incident =
    eventActions
      .filter((action) => ['Reconocido', 'Falso positivo', 'Cerrado'].includes(action.action))
      .at(-1)?.action || 'Pendiente de revisión'
  const notes = eventActions
    .filter((action) => action.action === 'Nota')
    .map((action) => `${action.createdAt.slice(11, 19)} UTC — ${action.message}`)
  const blockedIPs = (data?.actions ?? [])
    .filter((action) => action.action === 'Bloqueo solicitado')
    .map((action) => data?.events.find((event) => event.recordId === action.event)?.ip)
    .filter(Boolean)
  const [resentByEvent, setResentByEvent] = useState<Record<number, string>>({})
  const [adminOpen, setAdminOpen] = useState(false)
  const [notificationConfig, setNotificationConfig] = useState<NotificationConfig>({
    email: 'admin@xicode.site',
    emailActive: true,
    slack: 'https://hooks.slack.com/services/T000/B000/X000',
    slackActive: true,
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
    setLoadError('')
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
      } catch (error) {
        if (alive) setLoadError(error instanceof Error ? error.message : 'Error al verificar sesión')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    setSelected(
      (current) =>
        events.find((event) => event.recordId === current?.recordId) ?? events[0] ?? null,
    )
    setQuery('')
    setFilter('Todos')
    setVector('Todos los vectores')
    setPage(1)
    setNote('')
  }, [activeSystem?.id, data?.events])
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
        current ? { ...current, actions: [...current.actions, result.action] } : null,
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
      const id = setTimeout(() => setToast(''), 3500)
      return () => clearTimeout(id)
    }
  }, [toast])
  const filtered = events.filter(
    (e) =>
      (e.ip.includes(query) || e.endpoint.includes(query)) &&
      (filter === 'Todos' || systemSeverity(e.score) === filter) &&
      (vector === 'Todos los vectores' || e.vector === vector),
  )
  const inspect = (e?: Event) => {
    if (!e) return
    setSelected(e)
    setModal(true)
    setNote('')
  }
  const openIncidents = () => {
    setSelected(events[0] ?? null)
    setNote('')
    setTab('incidents')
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
      'UTC,IP,Endpoint,Metodo,Respuesta,Score,Estado',
      ...filtered.map(
        (e) =>
          `${e.time},${e.ip},${e.endpoint},${e.method},${e.code},${e.score},${systemSeverity(e.score)}`,
      ),
    ].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8;' }))
    a.download = 'midas-eventos.csv'
    a.click()
    URL.revokeObjectURL(a.href)
    setToast('CSV exportado con los filtros actuales')
  }
  const detail = selected ? (
    <div className="detail-content">
      <div className={`incident-banner ${systemSeverity(selected.score).toLowerCase()}`}>
        <span className="icon-box">
          <Icon
            name={
              systemSeverity(selected.score) === 'Crítico'
                ? 'alert'
                : selected.score >= 0.45
                  ? 'pulse'
                  : 'check'
            }
            size={25}
          />
        </span>
        <div>
          <span className="eyebrow">DETECCIÓN · IF-2024-0842</span>
          <h2>
            {systemSeverity(selected.score)} · {selected.vector}
          </h2>
        </div>
        <Badge score={selected.score} threshold={activeSystem?.threshold} />
      </div>
      <div className="detail-grid">
        {[
          ['IP de origen', selected.ip],
          [
            'Endpoint solicitado',
            selected.id === 1
              ? 'POST /auth/v1/token & WS game:*:inbox'
              : `${selected.method} ${selected.endpoint}`,
          ],
          [
            'Frecuencia de peticiones',
            selected.id === 1 ? '284 solicitudes / min' : 'Sin agregado disponible',
          ],
          ['Score de anomalía', selected.score.toFixed(2)],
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
            <h3>Motivo de detección</h3>
          </div>
        </div>
        <p>
          {selected.id === 1
            ? '284 req/min desde 185.220.101.47 (HTTP 401 en Auth y barrido de PINs en /game_rooms).'
            : `${selected.ip} · HTTP ${selected.code} · ${selected.vector}.`}
        </p>
      </section>
      <section className="notification-evidence">
        <h3>
          {selected.id === 1 || resentByEvent[selected.id] ? 'Alerta enviada' : 'Notificación'}
        </h3>
        {selected.id === 1 || resentByEvent[selected.id] ? (
          <div className="mt-4 space-y-2 text-xs">
            <p>
              Email:{' '}
              {selected.id === 1
                ? 'admin@xicode.site'
                : notificationConfig.emailActive
                  ? notificationConfig.email
                  : 'Desactivado'}
            </p>
            <p>
              Slack:{' '}
              {selected.id === 1 || notificationConfig.slackActive
                ? '#soc-alertas-midas'
                : 'Desactivado'}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-xs text-(--muted)">Sin envío registrado</p>
        )}
        {resentByEvent[selected.id] && (
          <p className="inline-feedback" role="status">
            <Icon name="check" size={17} />
            {resentByEvent[selected.id]}
          </p>
        )}
      </section>
      <fieldset disabled={readOnly || pendingAction} className="operator">
        <h3>Acciones del operador</h3>

        <div className="actions">
          <button
            className="button primary"
            onClick={() => {
              setIncident('Reconocido')
              setToast('Incidente reconocido · La amenaza permanece activa')
            }}
          >
            <Icon name="check" />
            Reconocer incidente
          </button>
          <button
            className="button"
            onClick={() => {
              setIncident('Falso positivo')
              setToast('Clasificación registrada en la bitácora de auditoría')
            }}
          >
            Falso positivo <span className="small-pill">&lt; 5%</span>
          </button>
          <button
            className="button"
            onClick={() => {
              setIncident('Cerrado')
              setToast('Alerta cerrada')
            }}
          >
            Cerrar alerta
          </button>
          <button
            className="button danger"
            disabled={blockedIPs.includes(selected.ip)}
            onClick={async () => {
              const message = `Regla DROP aplicada a ${selected.ip} en el nodo activo.`
              if (await recordAction('Bloqueo solicitado', message)) setToast(message)
            }}
          >
            <Icon name={blockedIPs.includes(selected.ip) ? 'check' : 'block'} size={17} />
            {blockedIPs.includes(selected.ip)
              ? 'IP bloqueada en Firewall (iptables/WAF)'
              : 'Bloquear IP en Firewall'}
          </button>
          <button
            className="button"
            disabled={!notificationConfig.emailActive && !notificationConfig.slackActive}
            onClick={resendAlert}
          >
            <Icon name="send" size={17} />
            {resentByEvent[selected.id] ? 'Reenviar de nuevo al Admin' : 'Reenviar alerta al Admin'}
          </button>
        </div>
        {blockedIPs.includes(selected.ip) && (
          <p className="inline-feedback" role="status">
            <Icon name="block" size={17} />
            Regla DROP aplicada a {selected.ip} en el nodo activo.
          </p>
        )}
        {!notificationConfig.emailActive && !notificationConfig.slackActive && (
          <p className="channel-warning">
            Reenvío no disponible: activa al menos un canal en Alertas Admin.
          </p>
        )}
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
    <div className="empty">No hay incidentes registrados para este sistema.</div>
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
      <>
        <Login
          darkMode={darkMode}
          toggleTheme={() => setDarkMode((value) => !value)}
          onLogin={async () => {
            setTab('dashboard')
            await reloadData()
          }}
        />
        {loadError && (
          <p
            className="fixed right-6 bottom-6 max-w-sm rounded-xl border-2 border-[#E11D48] bg-(--panel) p-4 text-xs text-(--danger-ink)"
            role="alert"
          >
            {loadError}
          </p>
        )}
      </>
    )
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
        <button
          className="header-center"
          type="button"
          onClick={openIncidents}
          title="Ver incidente crítico"
        >
          <Icon
            name={
              events.some((event) => event.score >= (activeSystem?.threshold ?? 0.75))
                ? 'alert'
                : 'shield'
            }
            size={17}
          />{' '}
          {events.some((event) => event.score >= (activeSystem?.threshold ?? 0.75))
            ? 'AMENAZA DETECTADA (Fuerza Bruta)'
            : 'SIN AMENAZAS ACTIVAS'}
          <Icon name="arrow" size={15} />
        </button>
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
            href="https://midas.xicode.site"
            target="_blank"
            rel="noopener noreferrer"
          >
            Sitio oficial <Icon name="external" size={15} />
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
            {data.user.role === 'ADMIN' ? 'JG' : data.user.role === 'AUDITOR' ? 'AE' : 'AS'}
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
              ['dashboard', 'grid', 'Dashboard'],
              ['logs', 'list', 'Bitácora forense'],
              ['incidents', 'shield', 'Incidentes'],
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
                {id === 'incidents' && (
                  <span className="nav-count">
                    {
                      events.filter((event) => event.score >= (activeSystem?.threshold ?? 0.75))
                        .length
                    }
                  </span>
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
                    ? 'Bitácora forense'
                    : 'Incidentes'}
              </h1>
              {tab === 'dashboard' && <p>{activeSystem?.host}</p>}
            </div>
            <div className="heading-actions">
              <span className="live-label">
                <span className="live-dot" />
                Actualización en vivo
              </span>
              <button className="button" onClick={exportCSV}>
                <Icon name="down" size={17} />
                Exportar reporte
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
          <>
            <div className="metrics">
              <section
                className={`card global-card ${currentSeverity === 'Crítico' ? '' : currentSeverity === 'Alerta' ? 'warning' : 'no-threat'}`}
              >
                <div className="card-top">
                  <span className="eyebrow">ESTADO GLOBAL DEL SISTEMA</span>
                  <span className="tiny-tag">EN VIVO</span>
                </div>
                <div className="global-body">
                  <div className="traffic-light">
                    <span className="lamp green" />
                    <span className="lamp amber" />
                    <span
                      className={`lamp ${currentSeverity === 'Crítico' ? 'red' : currentSeverity === 'Alerta' ? 'amber' : 'green'} active`}
                    >
                      <Icon
                        name={
                          currentSeverity === 'Crítico'
                            ? 'alert'
                            : currentSeverity === 'Alerta'
                              ? 'pulse'
                              : 'check'
                        }
                        size={22}
                      />
                    </span>
                  </div>
                  <div>
                    <span className="critical-label">
                      {events.length
                        ? `Estado ${systemSeverity(Math.max(...events.map((event) => event.score))).toLowerCase()}`
                        : activeSystem?.status === 'online'
                          ? 'Estado normal'
                          : 'En espera'}
                    </span>
                    <p>
                      {events.length
                        ? 'Actividad anómala detectada'
                        : 'Sin actividad anómala registrada'}
                    </p>
                    <span className="model">
                      Isolation Forest <span>●</span> Modelo activo
                    </span>
                  </div>
                </div>
                <div className="score-row">
                  <span>Score de anomalía</span>
                  <strong>
                    {events.length
                      ? Math.max(...events.map((event) => event.score)).toFixed(2)
                      : '0.00'}{' '}
                    <small>/ 1.00</small>
                  </strong>
                </div>
                <div className="score-track">
                  <span style={{ left: `${currentScore * 100}%` }} />
                </div>
                <div className="score-labels">
                  <span>Normal &lt; 0.45</span>
                  <span>Alerta 0.45–{(activeSystem?.threshold ?? 0.75).toFixed(2)}</span>
                  <span>Crítico ≥ {(activeSystem?.threshold ?? 0.75).toFixed(2)}</span>
                </div>
              </section>
              <section className="card ingest-card">
                <div className="card-top">
                  <span className="eyebrow">REGISTROS PROCESADOS</span>
                  <span className="icon-box blue">
                    <Icon name="list" />
                  </span>
                </div>
                <div className="big-number">
                  {(activeSystem?.eventCount ?? 0).toLocaleString('en-US')}
                  <span className="trend">24 h</span>
                </div>
                <p>Eventos analizados en las últimas 24 horas</p>
                <div className="ingest-breakdown">
                  <span>{(activeSystem?.normalCount ?? 0).toLocaleString('en-US')} normales</span>
                  <span className="anomalous">
                    {(activeSystem?.anomalyCount ?? 0).toLocaleString('en-US')} anómalos
                  </span>
                </div>
                <div className="mini-bars">
                  {[
                    25, 35, 27, 43, 39, 45, 36, 52, 40, 58, 48, 57, 64, 55, 72, 65, 78, 69, 80, 75,
                    89, 78, 92, 83, 97, 88, 100, 92,
                  ].map((h, i) => (
                    <span key={i} style={{ height: `${h}%` }} />
                  ))}
                </div>
                <div className="metric-bottom">
                  <span>
                    <span className="live-dot" /> Ingesta operativa
                  </span>
                  <strong>
                    34.7 <small>eventos/min</small>
                  </strong>
                </div>
              </section>
              <section className="card performance-card">
                <div className="card-top">
                  <span className="eyebrow">RENDIMIENTO</span>
                  <span className="icon-box lavender">
                    <Icon name="bolt" />
                  </span>
                </div>
                <div className="latency">
                  <div>
                    <span>
                      {activeSystem?.code === 'SYS-01' ? 'PostgREST / DB p95' : 'Base de datos p95'}
                    </span>
                    <strong>
                      {activeSystem?.dbLatency ?? '—'} <small>ms</small>
                    </strong>
                  </div>
                  <span className="status normal">
                    <Icon name="check" size={12} />
                    Óptimo
                  </span>
                </div>
                <div className="latency second">
                  <div>
                    <span>
                      {activeSystem?.code === 'SYS-01'
                        ? 'Latencia Realtime WS'
                        : 'Latencia de servicio'}
                    </span>
                    <strong>
                      {activeSystem?.wsLatency || '—'} <small>ms</small>
                    </strong>
                  </div>
                  <span className="status normal">
                    <Icon name="check" size={12} />
                    Óptimo
                  </span>
                </div>
                <div className="metric-bottom">
                  <Icon name="pulse" size={15} />
                  <span>
                    Dentro del SLA <strong> &lt; 50 ms / &lt; 150 ms</strong>
                  </span>
                </div>
              </section>
            </div>
            {events.length ? (
              <>
                <section className="card chart-card">
                  <div className="section-title">
                    <div>
                      <h2>
                        <Icon name="pulse" />
                        Pulso de la red
                      </h2>
                    </div>
                    <div className="chart-controls">
                      <span>
                        <i className="legend-line" />
                        Score de anomalía
                      </span>
                      <select
                        aria-label="Ventana temporal"
                        value={range}
                        onChange={(e) => setRange(e.target.value)}
                      >
                        <option>Últimos 60 min</option>
                        <option>Últimas 24 horas</option>
                      </select>
                    </div>
                  </div>
                  <div className="chart">
                    <div className="chart-y">
                      <span>1.00</span>
                      <span>0.75</span>
                      <span>0.45</span>
                      <span>0.00</span>
                    </div>
                    <svg
                      viewBox="0 0 1100 190"
                      preserveAspectRatio="none"
                      role="img"
                      aria-label="Gráfico del score de anomalía con un pico crítico de 0.92 a las 14:24"
                    >
                      <defs>
                        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#436bf1" stopOpacity=".2" />
                          <stop offset="1" stopColor="#436bf1" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="critical-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#EF4444" stopOpacity=".65" />
                          <stop offset="1" stopColor="#EF4444" stopOpacity=".06" />
                        </linearGradient>
                        <clipPath id="critical-window">
                          <rect x="620" y="0" width="70" height="190" />
                        </clipPath>
                      </defs>
                      <path d="M0 186H1100M0 8H1100" stroke="#e9ebef" />
                      <path
                        d={`M0 ${8 + (1 - (activeSystem?.threshold ?? 0.75)) * 178}H1100`}
                        stroke="#ed7e78"
                        strokeDasharray="5 5"
                      />
                      <path d="M0 106H1100" stroke="#dda844" strokeDasharray="5 5" />
                      <path
                        d="M0 160 15 158 30 164 45 156 60 161 75 154 90 162 105 155 120 163 135 157 150 160 165 151 180 156 195 148 210 156 225 160 240 153 255 158 270 148 285 159 300 153 315 157 330 145 345 154 360 149 375 158 390 150 405 155 420 144 435 149 450 136 465 147 480 130 495 140 510 119 525 128 540 100 555 110 570 80 585 96 600 52 615 69 630 25 645 15 660 42 675 30 690 70 705 84 720 115 735 107 750 138 765 129 780 147 795 140 810 154 825 145 840 156 855 146 870 157 885 148 900 154 915 144 930 153 945 147 960 157 975 148 990 155 1005 146 1020 151 1035 143 1050 153 1065 147 1080 153 1100 145V190H0Z"
                        fill="url(#fill)"
                      />
                      <path
                        d="M0 160 15 158 30 164 45 156 60 161 75 154 90 162 105 155 120 163 135 157 150 160 165 151 180 156 195 148 210 156 225 160 240 153 255 158 270 148 285 159 300 153 315 157 330 145 345 154 360 149 375 158 390 150 405 155 420 144 435 149 450 136 465 147 480 130 495 140 510 119 525 128 540 100 555 110 570 80 585 96 600 52 615 69 630 25 645 15 660 42 675 30 690 70 705 84 720 115 735 107 750 138 765 129 780 147 795 140 810 154 825 145 840 156 855 146 870 157 885 148 900 154 915 144 930 153 945 147 960 157 975 148 990 155 1005 146 1020 151 1035 143 1050 153 1065 147 1080 153 1100 145V190H0Z"
                        fill={currentSeverity === 'Crítico' ? 'url(#critical-fill)' : 'none'}
                        clipPath="url(#critical-window)"
                      />
                      <path
                        d="M621 53 630 25 645 15 660 42 675 30 684 53"
                        fill="none"
                        stroke={currentSeverity === 'Crítico' ? '#EF4444' : 'none'}
                        strokeWidth="3"
                        vectorEffect="non-scaling-stroke"
                      />
                      <path
                        d="M0 160 15 158 30 164 45 156 60 161 75 154 90 162 105 155 120 163 135 157 150 160 165 151 180 156 195 148 210 156 225 160 240 153 255 158 270 148 285 159 300 153 315 157 330 145 345 154 360 149 375 158 390 150 405 155 420 144 435 149 450 136 465 147 480 130 495 140 510 119 525 128 540 100 555 110 570 80 585 96 600 52 615 69 630 25 645 15 660 42 675 30 690 70 705 84 720 115 735 107 750 138 765 129 780 147 795 140 810 154 825 145 840 156 855 146 870 157 885 148 900 154 915 144 930 153 945 147 960 157 975 148 990 155 1005 146 1020 151 1035 143 1050 153 1065 147 1080 153 1100 145"
                        fill="none"
                        stroke="#456cec"
                        strokeWidth="2.5"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle cx="645" cy="15" r="5" fill="#ef4444" stroke="#fff" strokeWidth="2" />
                    </svg>
                    <span
                      className="threshold critical-threshold"
                      style={{ top: `${(1 - (activeSystem?.threshold ?? 0.75)) * 100}%` }}
                    >
                      Crítico · {(activeSystem?.threshold ?? 0.75).toFixed(2)}
                    </span>
                    <span className="threshold alert-threshold">Alerta · 0.45</span>
                    <button className="peak" onClick={() => inspect(events[0])}>
                      <Icon name="alert" size={12} /> Ráfaga anómala <strong>0.92</strong>
                    </button>
                  </div>
                  <div className="chart-x">
                    {(range === 'Últimos 60 min'
                      ? ['13:35', '13:45', '13:55', '14:05', '14:15', '14:25', '14:35']
                      : ['14:35', '18:35', '22:35', '02:35', '06:35', '10:35', '14:35']
                    ).map((t, i) => (
                      <span key={i}>{t}</span>
                    ))}
                    <small>UTC</small>
                  </div>
                  <div className="chart-footer">
                    <span>
                      <Icon name="alert" size={14} />
                      <strong>14:24 UTC</strong> · Pico de actividad: 284 peticiones/min desde
                      185.220.101.47
                    </span>
                    <button onClick={() => inspect(events[0])}>
                      Investigar evento <Icon name="arrow" size={15} />
                    </button>
                  </div>
                </section>
                <div className="bottom-grid">
                  <section className="card vectors-card">
                    <div className="section-title">
                      <div>
                        <h2>Vectores de ataque</h2>
                      </div>
                      <span className="small-pill">Últimas 24 h</span>
                    </div>
                    <div className="vector-content">
                      <div className="donut">
                        <div>
                          <strong>2,000</strong>
                          <span>anomalías</span>
                        </div>
                      </div>
                      <div className="vector-legend">
                        <div>
                          <i className="square navy" />
                          <span>
                            Fuerza Bruta Rotativa<small>1,280 eventos</small>
                          </span>
                          <strong>64%</strong>
                        </div>
                        <div>
                          <i className="square purple" />
                          <span>
                            Saturación HTTP<small>DoS Capa 7 · 720 eventos</small>
                          </span>
                          <strong>36%</strong>
                        </div>
                      </div>
                    </div>
                    <div className="subtle-footer">
                      <Icon name="shield" size={14} />
                      Detección inteligente con Isolation Forest
                    </div>
                  </section>
                  <section className="card ips-card">
                    <div className="section-title">
                      <div>
                        <h2>En el radar</h2>
                      </div>
                      <button className="text-button" onClick={() => setTab('logs')}>
                        Ver bitácora <Icon name="arrow" size={15} />
                      </button>
                    </div>
                    <div className="ip-table-head">
                      <span>IP DE ORIGEN</span>
                      <span>RESPUESTAS 401 / 403 / 429</span>
                      <span>SCORE</span>
                      <span />
                    </div>
                    {events
                      .filter(
                        (event, index, list) =>
                          list.findIndex((item) => item.ip === event.ip) === index,
                      )
                      .slice(0, 3)
                      .map((e, i) => (
                        <div className="ip-row" key={e.id}>
                          <div>
                            <span className="ip-rank">0{i + 1}</span>
                            <strong>{e.ip}</strong>
                          </div>
                          <span>
                            {[1248, 896, 542][i].toLocaleString('en-US')} <small>eventos</small>
                          </span>
                          <Badge score={e.score} threshold={activeSystem?.threshold} />
                          <button aria-label={`Inspeccionar ${e.ip}`} onClick={() => inspect(e)}>
                            <Icon name="arrow" size={17} />
                          </button>
                        </div>
                      ))}
                  </section>
                </div>
              </>
            ) : (
              <section className="card mt-6 p-10 text-center">
                <Icon name="pulse" size={30} />
                <h2 className="font-display mt-4 text-xl font-bold">
                  Esperando nuevos eventos del agente
                </h2>
                <p className="mt-3 text-xs text-(--muted)">
                  La bitácora y los incidentes se actualizarán cuando haya telemetría disponible
                  para {activeSystem?.host}.
                </p>
              </section>
            )}
          </>
        ) : tab === 'logs' ? (
          <section className="card audit">
            <div className="section-title">
              <div>
                <h2>Registro de eventos</h2>
              </div>
              <div className="actions">
                <button className="button" onClick={exportCSV}>
                  <Icon name="down" size={16} />
                  Descargar CSV
                </button>
                <button className="button" onClick={() => window.print()}>
                  Exportar PDF
                </button>
              </div>
            </div>
            <div className="filters">
              <div className="search">
                <Icon name="search" size={18} />
                <input
                  aria-label="Buscar IP o endpoint"
                  placeholder="Buscar IP o endpoint…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setPage(1)
                  }}
                />
              </div>
              <div className="filter-pills">
                {['Todos', 'Normal', 'Alerta', 'Crítico'].map((f) => (
                  <button
                    className={filter === f ? 'selected' : ''}
                    aria-pressed={filter === f}
                    key={f}
                    onClick={() => {
                      setFilter(f)
                      setPage(1)
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <select
                aria-label="Vector de ataque"
                value={vector}
                onChange={(e) => {
                  setVector(e.target.value)
                  setPage(1)
                }}
              >
                <option>Todos los vectores</option>
                {[...new Set(events.map((e) => e.vector))].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'MARCA UTC',
                      'IP DE ORIGEN',
                      'ENDPOINT',
                      'MÉTODO',
                      'CÓDIGO',
                      'SCORE IF',
                      'ESTADO',
                      '',
                    ].map((h, i) => (
                      <th key={i}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice((page - 1) * 10, page * 10).map((e) => (
                    <tr key={e.id}>
                      <td>{e.time}</td>
                      <td className="mono">{e.ip}</td>
                      <td className="endpoint-cell">
                        <span className="mono">
                          {e.method} {e.endpoint}
                        </span>
                      </td>
                      <td>
                        <span className="method">{e.method}</span>
                      </td>
                      <td>{e.code}</td>
                      <td>
                        <strong>{e.score.toFixed(2)}</strong>
                      </td>
                      <td>
                        <Badge score={e.score} threshold={activeSystem?.threshold} />
                      </td>
                      <td>
                        <button
                          className="inspect-button"
                          aria-label={`Inspeccionar evento ${e.id}`}
                          onClick={() => inspect(e)}
                        >
                          <Icon name="arrow" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filtered.length && (
                <div className="empty">No hay eventos que coincidan con los filtros.</div>
              )}
            </div>
            <div className="pagination">
              <span>
                Mostrando {filtered.length ? (page - 1) * 10 + 1 : 0}–
                {Math.min(page * 10, filtered.length)} de {filtered.length} eventos recientes
              </span>
              <div>
                <button className="button" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  Anterior
                </button>
                <span>
                  {page} / {Math.max(1, Math.ceil(filtered.length / 10))}
                </span>
                <button
                  className="button"
                  disabled={page * 10 >= filtered.length}
                  onClick={() => setPage(page + 1)}
                >
                  Siguiente
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section className="card incident-page">
            <div className="section-title">
              <div>
                <h2>Inspección profunda</h2>
              </div>
              <span className="small-pill">Analista SOC</span>
            </div>
            {detail}
          </section>
        )}
        <footer className="soc-footer">MIDAS v1.0</footer>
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
          threshold={activeSystem?.threshold ?? 0.75}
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
