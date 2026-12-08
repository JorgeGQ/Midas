'use client'

import { useState, type FormEvent } from 'react'
import { MidasLogo } from '@/components/MidasLogo'
import {
  Copy,
  RefreshCw,
  Plus,
  KeyRound,
  SlidersHorizontal,
  LockKeyhole,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  Server,
  Users,
  Check,
  Circle,
  Bell,
  Mail,
  LogOut,
} from 'lucide-react'
import { Icon, Modal } from '@/components/SocUI'
import type { TelemetryEvent } from '@/App'
import type {
  System,
  SocAction,
  Detection,
  Block,
  Allowlist,
  MlModel,
  Notification,
} from '@/payload-types'

export interface Operator {
  id: string
  name: string
  email: string
  role: 'ADMIN' | 'ANALISTA_SOC' | 'AUDITOR'
  status: string
  emailAlerts: boolean
  slackAlerts: boolean
  lastAccessLabel: string
  activeSystem: string | null
}
export interface MinuteBucket {
  systemId: string
  minute: string
  reqCount: number
  maxScore: number
  anomalyCount: number
}

export interface SocData {
  user: Operator
  systems: System[]
  users: Operator[]
  events: TelemetryEvent[]
  actions: SocAction[]
  detections?: Detection[]
  blocks?: Block[]
  allowlist?: Allowlist[]
  mlModels?: MlModel[]
  notifications?: Notification[]
  minuteSeries?: MinuteBucket[]
}

export async function requestSOC(path: string, body?: unknown) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 8_000)
  let response: Response
  try {
    response = await fetch(`/soc-api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
      ...(body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw new Error('El servidor tardó demasiado. Comprueba la conexión con Supabase.')
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'No fue posible completar la operación.')
  return result
}

const panel = 'rounded-[24px] border-2 border-black bg-(--panel) shadow-[4px_4px_0_#000]'
const field =
  'w-full min-w-0 rounded-xl border-2 border-black bg-(--input) px-3.5 py-3 text-sm text-(--ink) outline-offset-4 focus:outline-rose-500'
const label = 'mb-2 block text-[11px] font-bold text-(--muted)'
const eyebrow = 'text-[9px] font-extrabold tracking-[1.2px] text-(--muted)'
const muted = 'text-(--muted)'

export function SocFooter() {
  return <div className="py-5 text-center text-[10px] text-(--muted)">MIDAS v1.0</div>
}

export function Login({
  darkMode,
  toggleTheme,
  onLogin,
}: {
  darkMode: boolean
  toggleTheme: () => void
  onLogin: () => Promise<void>
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError('')
    try {
      await requestSOC('session', { email, password })
      await onLogin()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No fue posible iniciar sesión.')
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="flex min-h-screen flex-col bg-(--canvas) text-(--ink)">
      <button
        className="button absolute top-5 right-5 z-10"
        aria-label={darkMode ? 'Modo normal' : 'Modo oscuro'}
        onClick={toggleTheme}
      >
        <Icon name={darkMode ? 'sun' : 'moon'} size={17} />
      </button>

      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center p-6 lg:p-12">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Columna Izquierda: Identidad sobria y módulos esenciales */}
          <div className="flex flex-col justify-center lg:col-span-6 xl:col-span-7">
            <div className="mb-4 flex items-center gap-3.5">
              <MidasLogo size="header" />
              <div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl text-(--ink)">
                  MIDAS <span className="text-[#E11D48]">SIEM</span>
                </h2>
                <p className="text-xs font-semibold text-(--muted) tracking-wide">
                  Monitoreo y Detección de Incidentes
                </p>
              </div>
            </div>

            <p className="mb-6 text-sm leading-relaxed text-(--muted)">
              Panel de seguridad para supervisar el tráfico y los eventos de los servicios del servidor.
            </p>

            {/* Módulos concisos */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 rounded-2xl border-2 border-black bg-(--panel) p-3 shadow-[2px_2px_0_#000]">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
                  <Server size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-(--ink)">Logs de Nginx</h3>
                  <p className="text-[11px] text-(--muted)">
                    Ingesta y análisis de peticiones HTTP en tiempo real.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border-2 border-black bg-(--panel) p-3 shadow-[2px_2px_0_#000]">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-(--ink)">Detección de anomalías</h3>
                  <p className="text-[11px] text-(--muted)">
                    Reglas heurísticas y filtrado con Isolation Forest.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border-2 border-black bg-(--panel) p-3 shadow-[2px_2px_0_#000]">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  <LockKeyhole size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-(--ink)">Gestión de bloqueo</h3>
                  <p className="text-[11px] text-(--muted)">
                    Revisión de incidentes y bloqueo supervisado de direcciones IP.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Columna Derecha: Tarjeta de Acceso */}
          <div className="flex w-full justify-center lg:col-span-6 xl:col-span-5">
            <section className={`${panel} w-full max-w-[430px] p-7 sm:p-9`}>
              <div className="mb-5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-(--ink)">
                  Iniciar sesión
                </h1>
                <p className="mt-1 text-xs text-(--muted)">
                  Ingresa tus credenciales para acceder al sistema.
                </p>
              </div>

              <form className="mt-6 space-y-4" onSubmit={submit}>
                <div>
                  <label className={label} htmlFor="login-email">
                    Credenciales
                  </label>
                  <input
                    className={field}
                    id="login-email"
                    autoComplete="username"
                    type="email"
                    required
                    placeholder="usuario@midas.local"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className={label} htmlFor="login-password">
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      className={`${field} pr-12`}
                      id="login-password"
                      autoComplete="current-password"
                      type={visible ? 'text' : 'password'}
                      required
                      minLength={8}
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      className="absolute inset-y-1 right-2 my-auto grid h-8 w-8 place-items-center rounded-lg border-0! bg-transparent! shadow-none!"
                      type="button"
                      aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
                {error && (
                  <p
                    role="alert"
                    className="rounded-xl border-2 border-[#E11D48] bg-(--danger-soft) p-3 text-xs leading-6 text-(--danger-ink)"
                  >
                    {error}
                  </p>
                )}
                <button
                  className="button danger w-full py-3.5! text-sm!"
                  disabled={pending}
                  type="submit"
                >
                  {pending ? 'Entrando…' : 'Entrar'}
                  <ArrowRight size={18} strokeWidth={2.5} />
                </button>
              </form>
            </section>
          </div>
        </div>
      </div>

      <footer className="px-6 py-5 text-center text-xs text-(--muted)">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <span className="font-semibold text-(--ink)">MIDAS SIEM v1.0</span>
          <span>&bull;</span>
          <span>Centro de Operaciones de Seguridad</span>
          <span>&bull;</span>
          <span>Acceso Restringido a Personal Autorizado</span>
        </div>
      </footer>
    </div>
  )
}

type ManagementProps = {
  tab: 'systems' | 'users'
  data: SocData
  activeId: string
  selectActive: (id: string) => Promise<void>
  onChanged: () => Promise<void>
  notify: (message: string) => void
}

export function Management({
  tab,
  data,
  activeId,
  selectActive,
  onChanged,
  notify,
}: ManagementProps) {
  const [systemForm, setSystemForm] = useState<System | 'new' | null>(null)
  const [operatorForm, setOperatorForm] = useState<Operator | 'new' | null>(null)
  const [keySystem, setKeySystem] = useState<System | null>(null)
  const [issuedKeys, setIssuedKeys] = useState<Record<string, string>>({})
  const [rotating, setRotating] = useState(false)
  const [keyError, setKeyError] = useState('')
  const [copied, setCopied] = useState(false)
  const writable = data.user.role !== 'AUDITOR'
  const admin = data.user.role === 'ADMIN'
  async function copy(system: System) {
    if (!issuedKeys[system.id]) {
      setKeySystem(system)
      setKeyError('')
      setCopied(false)
      return
    }
    try {
      await navigator.clipboard.writeText(issuedKeys[system.id])
      notify(`Token de ${system.name} copiado al portapapeles`)
    } catch {
      setKeySystem(system)
      setKeyError('No se pudo acceder al portapapeles. Selecciona y copia la clave.')
    }
  }
  async function rotate() {
    if (!keySystem) return
    setRotating(true)
    setKeyError('')
    setCopied(false)
    try {
      const result = await requestSOC('systems', { operation: 'rotate', id: keySystem.id })
      setIssuedKeys((current) => ({ ...current, [keySystem.id]: result.token }))
      await onChanged()
    } catch (error) {
      setKeyError(error instanceof Error ? error.message : 'No fue posible rotar la clave.')
    } finally {
      setRotating(false)
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{tab === 'systems' ? 'Sistemas' : 'Usuarios'}</h1>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <button
            className="button danger"
            disabled={tab === 'systems' ? !writable : !admin}
            onClick={() => (tab === 'systems' ? setSystemForm('new') : setOperatorForm('new'))}
          >
            <Plus size={17} strokeWidth={2.5} />
            Agregar
          </button>
          {(tab === 'systems' ? !writable : !admin) && (
            <span className="text-[9px] text-(--muted)">
              {tab === 'users' ? 'Requiere rol ADMIN SOC' : 'Rol de solo lectura'}
            </span>
          )}
        </div>
      </div>
      {tab === 'systems' ? (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-[11px] text-(--muted)">
            <span>
              {data.systems.length} sistemas registrados ·{' '}
              {data.systems.filter((s) => s.status === 'online').length} agentes online
            </span>
            <span className="flex items-center gap-2">
              <KeyRound size={14} /> Claves de ingesta
            </span>
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            {data.systems.map((system, i) => (
              <section key={system.id} className={`${panel} flex min-w-0 flex-col overflow-hidden`}>
                <div
                  className={`flex items-center justify-between border-b-2 border-black px-6 py-3 ${activeId === system.id ? 'bg-[#E11D48] text-white' : 'bg-(--soft)'}`}
                >
                  <span className="text-[10px] font-extrabold tracking-widest">{system.code}</span>
                  <span className="flex items-center gap-1.5 text-[9px] font-bold tracking-wider">
                    {activeId === system.id ? (
                      <>
                        <Check size={13} /> APP ACTIVA
                      </>
                    ) : i === 2 ? (
                      'STAGING'
                    ) : (
                      'PRODUCCIÓN'
                    )}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <span className="mb-5 grid h-11 w-11 place-items-center rounded-2xl border-2 border-black bg-(--soft) shadow-[3px_3px_0_#000]">
                    <Server size={23} strokeWidth={2.5} />
                  </span>
                  <h2 className="font-display min-h-14 text-[23px] leading-7 font-bold tracking-[-.6px]">
                    {system.name}
                  </h2>
                  <span
                    className={`status mt-4 w-fit whitespace-normal! px-2.5! py-1.5! text-[9px]! ${system.status === 'online' ? 'normal' : 'alerta'}`}
                  >
                    <Circle size={8} fill={system.status === 'online' ? 'currentColor' : 'none'} />
                    {system.status === 'online'
                      ? `Online (${(system.eventCount ?? 0).toLocaleString('en-US')} eventos / 24h)`
                      : 'En espera de tráfico'}
                  </span>
                  <div className="mt-6 space-y-5">
                    <div>
                      <span className={eyebrow}>HOST / DOMINIO</span>
                      <p className="mt-2 font-mono text-[11px] break-all">{system.host}</p>
                      <p className="mt-1 text-[10px] text-(--muted)">
                        Último evento:{' '}
                        {system.lastSeen
                          ? `${String(system.lastSeen).slice(0, 19).replace('T', ' ')} UTC`
                          : 'Sin actividad reciente'}
                      </p>
                    </div>
                    <div>
                      <span className={eyebrow}>ARQUITECTURA</span>
                      <p className="mt-2 min-h-10 text-xs leading-6">{system.architecture}</p>
                    </div>
                    <div className="rounded-2xl border-2 border-black bg-(--soft) p-4">
                      <span className={`${eyebrow} flex items-center gap-2`}>
                        <KeyRound size={13} /> API KEY DE INGESTA
                      </span>
                      <code className="mt-3 block text-[11px] break-all">{system.tokenHint}</code>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          className="button px-3! py-2! text-[9px]!"
                          onClick={() => copy(system)}
                        >
                          <Copy size={13} />
                          Copiar Token
                        </button>
                        {writable && (
                          <button
                            className="button px-3! py-2! text-[9px]!"
                            onClick={() => {
                              setKeySystem(system)
                              setCopied(false)
                              setKeyError('')
                            }}
                          >
                            <RefreshCw size={13} />
                            Rotar Key
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-(--line) pt-4">
                      <span className="text-[10px] text-(--muted)">Umbral Isolation Forest</span>
                      <strong className="text-[11px]">
                        &gt;= {system.threshold.toFixed(2)} ({system.thresholdLabel || 'Crítico'})
                      </strong>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-3 pt-6">
                    <button
                      className={`button flex-1 ${activeId === system.id ? '' : 'primary'}`}
                      disabled={activeId === system.id}
                      onClick={() =>
                        selectActive(system.id).catch((error) => notify(error.message))
                      }
                    >
                      {activeId === system.id ? <Check size={15} /> : <ArrowRight size={15} />}{' '}
                      {activeId === system.id ? 'Sistema activo' : 'Seleccionar como activo'}
                    </button>
                    <button
                      className="button w-full"
                      disabled={!writable}
                      onClick={() => setSystemForm(system)}
                    >
                      <SlidersHorizontal size={15} />
                      Configurar reglas
                    </button>
                  </div>
                </div>
              </section>
            ))}
          </div>
          {!data.systems.length && (
            <div className={`${panel} p-12 text-center text-sm text-(--muted)`}>
              No hay sistemas registrados. Registra el primer agente para iniciar la ingesta.
            </div>
          )}
          <div className="mt-7 flex items-start gap-3 rounded-2xl border-2 border-black bg-(--soft) p-5 text-[11px] leading-6 text-(--muted)">
            <ShieldCheck className="mt-1 shrink-0" size={18} />
            <p>
              La rotación invalida la clave anterior. El token completo se revela una sola vez y
              debe actualizarse en el agente de ingesta correspondiente.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="mb-7 grid gap-5 sm:grid-cols-3">
            {[
              [Users, 'Total operadores', data.users.length],
              [ShieldCheck, 'Administradores', data.users.filter((u) => u.role === 'ADMIN').length],
              [
                Bell,
                'Suscritos a alertas IA',
                data.users.filter((u) => u.emailAlerts || u.slackAlerts).length,
              ],
            ].map(([Symbol, title, value]) => {
              const Component = Symbol as typeof Users
              return (
                <section
                  key={String(title)}
                  className={`${panel} flex items-center justify-between gap-4 p-6`}
                >
                  <div>
                    <span className={eyebrow}>{String(title)}</span>
                    <strong className="font-display mt-2 block text-4xl font-bold">
                      {String(value)}
                    </strong>
                  </div>
                  <span className="grid h-11 w-11 place-items-center rounded-2xl border-2 border-black bg-(--danger-soft)">
                    <Component size={21} strokeWidth={2.5} />
                  </span>
                </section>
              )
            })}
          </div>
          <section className={`${panel} p-5 sm:p-6`}>
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold">Directorio de operadores</h2>
                <p className="mt-1 text-[11px] text-(--muted)"></p>
              </div>
              <span className="small-pill">RBAC habilitado</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'OPERADOR',
                      'CORREO',
                      'ROL ASIGNADO',
                      'ALERTAS AUTOMÁTICAS',
                      'ÚLTIMO ACCESO (UTC)',
                      'ESTADO',
                      'ACCIONES',
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-black bg-(--soft) text-[9px] font-bold">
                            {user.name
                              .split(' ')
                              .slice(0, 2)
                              .map((w) => w[0])
                              .join('')}
                          </span>
                          <strong className="text-[11px]">{user.name}</strong>
                        </div>
                      </td>
                      <td className="mono">{user.email}</td>
                      <td>
                        <span
                          className={`status px-2.5! py-1.5! ${user.role === 'ADMIN' ? 'crítico' : user.role === 'AUDITOR' ? 'role-auditor' : 'role-analyst'}`}
                        >
                          {user.role === 'ADMIN'
                            ? 'ADMIN SOC'
                            : user.role === 'AUDITOR'
                              ? 'AUDITOR (Solo lectura)'
                              : 'ANALISTA SOC'}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`flex items-center gap-1.5 text-[10px] ${user.emailAlerts || user.slackAlerts ? '' : muted}`}
                        >
                          {user.emailAlerts || user.slackAlerts ? (
                            <Bell size={12} />
                          ) : (
                            <Circle size={9} />
                          )}{' '}
                          {user.emailAlerts && user.slackAlerts
                            ? 'Email + Slack (#soc-alertas-midas)'
                            : user.emailAlerts
                              ? 'Email SMTP'
                              : user.slackAlerts
                                ? 'Slack (#soc-alertas-midas)'
                                : 'Desactivadas'}
                        </span>
                      </td>
                      <td className="text-[10px]!">
                        {user.id === data.user.id ? 'Sesión actual' : user.lastAccessLabel}
                      </td>
                      <td>
                        <span
                          className={`status ${user.status === 'active' ? 'normal' : 'alerta'}`}
                        >
                          <Check size={11} />
                          {user.status === 'active' ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="button px-3! py-1.5!"
                          disabled={!admin}
                          onClick={() => setOperatorForm(user)}
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[10px] text-(--muted)">
              <span>{data.users.length} operadores · Acceso según permisos asignados</span>
              <span className="flex items-center gap-1.5">
                <LockKeyhole size={12} /> Los cambios de rol requieren ADMIN SOC
              </span>
            </div>
          </section>
        </>
      )}
      {systemForm && (
        <SystemForm
          system={systemForm === 'new' ? undefined : systemForm}
          onClose={() => setSystemForm(null)}
          onSaved={async () => {
            await onChanged()
            setSystemForm(null)
            notify('Sistema guardado correctamente')
          }}
        />
      )}
      {operatorForm && (
        <OperatorForm
          operator={operatorForm === 'new' ? undefined : operatorForm}
          onClose={() => setOperatorForm(null)}
          onSaved={async () => {
            await onChanged()
            setOperatorForm(null)
            notify('Operador guardado correctamente')
          }}
        />
      )}
      {keySystem && (
        <Modal label={`API Key de ingesta · ${keySystem.name}`} onClose={() => setKeySystem(null)}>
          <div className="py-6">
            <KeyRound size={28} className="mb-5 text-[#E11D48]" />
            <h2 className="font-display text-2xl font-bold">
              {issuedKeys[keySystem.id] ? 'Clave de ingesta' : 'Rotar clave'}
            </h2>
            <p className="mt-3 text-xs leading-7 text-(--muted)">
              {issuedKeys[keySystem.id]
                ? 'Copia y guarda la clave ahora. No volverá a mostrarse al cerrar la sesión. En el servidor solo se conserva su huella criptográfica.'
                : 'El token completo no se puede recuperar. Emite una nueva clave para copiarla y actualizar tu agente. La clave anterior quedará invalidada.'}
            </p>
            {issuedKeys[keySystem.id] && (
              <code className="mt-5 block rounded-xl border-2 border-black bg-(--soft) p-4 text-xs break-all select-all">
                {issuedKeys[keySystem.id]}
              </code>
            )}
            {keyError && (
              <p className="mt-4 text-xs text-(--danger-ink)" role="alert">
                {keyError}
              </p>
            )}
            <div className="actions mt-6">
              {issuedKeys[keySystem.id] ? (
                <button
                  className="button primary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(issuedKeys[keySystem.id])
                      setCopied(true)
                    } catch {
                      setKeyError('Selecciona la clave y cópiala manualmente.')
                    }
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}{' '}
                  {copied ? 'Token copiado' : 'Copiar Token'}
                </button>
              ) : (
                <button className="button danger" disabled={rotating || !writable} onClick={rotate}>
                  <RefreshCw size={15} />
                  {rotating ? 'Rotando…' : 'Confirmar rotación'}
                </button>
              )}
              <button className="button" onClick={() => setKeySystem(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

function SystemForm({
  system,
  onClose,
  onSaved,
}: {
  system?: System
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setPending(true)
    const values = new FormData(e.currentTarget)
    try {
      await requestSOC('systems', {
        id: system?.id,
        name: values.get('name'),
        host: values.get('host'),
        architecture: values.get('architecture'),
        threshold: Number(values.get('threshold')),
      })
      await onSaved()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar el sistema.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Modal label={system ? 'Configurar reglas del sistema' : 'Registrar sistema'} onClose={onClose}>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold">
            {system ? system.name : 'Agregar sistema'}
          </h2>
        </div>
        <div>
          <label className={label} htmlFor="sys-name">
            Nombre
          </label>
          <input
            className={field}
            id="sys-name"
            name="name"
            required
            maxLength={100}
            defaultValue={system?.name}
            placeholder="Nombre del aplicativo"
          />
        </div>
        <div>
          <label className={label} htmlFor="sys-host">
            Dominio/Host
          </label>
          <input
            className={field}
            id="sys-host"
            name="host"
            required
            maxLength={253}
            defaultValue={system?.host}
            placeholder="app.xicode.site"
          />
          <p className="mt-2 text-[10px] text-(--muted)">Sin https:// ni rutas.</p>
        </div>
        <div>
          <label className={label} htmlFor="sys-architecture">
            Arquitectura
          </label>
          <input
            className={field}
            id="sys-architecture"
            name="architecture"
            required
            maxLength={200}
            defaultValue={system?.architecture}
            placeholder="Docker VPS · Supabase"
          />
        </div>
        <div>
          <label className={label} htmlFor="sys-threshold">
            Umbral de Score
          </label>
          <input
            className={field}
            id="sys-threshold"
            name="threshold"
            type="number"
            min=".01"
            max="1"
            step=".01"
            required
            defaultValue={system?.threshold ?? 0.75}
          />
          <p className="mt-2 text-[10px] text-(--muted)">Isolation Forest · Rango de 0.01 a 1.00</p>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl border-2 border-[#E11D48] bg-(--danger-soft) p-3 text-xs text-(--danger-ink)"
          >
            {error}
          </p>
        )}
        <div className="actions pt-3">
          <button className="button danger" disabled={pending} type="submit">
            {pending ? 'Guardando…' : 'Guardar sistema'}
            <Check size={16} />
          </button>
          <button className="button" type="button" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Modal>
  )
}

function OperatorForm({
  operator,
  onClose,
  onSaved,
}: {
  operator?: Operator
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setPending(true)
    const values = new FormData(e.currentTarget)
    try {
      await requestSOC('operators', {
        id: operator?.id,
        name: values.get('name'),
        email: values.get('email'),
        role: values.get('role'),
        password: values.get('password'),
        emailAlerts: values.get('emailAlerts') === 'on',
        slackAlerts: values.get('slackAlerts') === 'on',
      })
      await onSaved()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No fue posible guardar el operador.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Modal label={operator ? 'Editar operador' : 'Nuevo operador'} onClose={onClose}>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <h2 className="font-display text-2xl font-bold">
          {operator ? 'Editar operador' : 'Agregar operador'}
        </h2>
        <div>
          <label className={label} htmlFor="op-name">
            Nombre
          </label>
          <input
            className={field}
            id="op-name"
            name="name"
            required
            maxLength={100}
            defaultValue={operator?.name}
          />
        </div>
        <div>
          <label className={label} htmlFor="op-email">
            Email
          </label>
          <input
            className={field}
            id="op-email"
            name="email"
            type="email"
            required
            maxLength={254}
            defaultValue={operator?.email}
          />
        </div>
        <div>
          <label className={label} htmlFor="op-role">
            Rol
          </label>
          <select
            className={field}
            id="op-role"
            name="role"
            defaultValue={operator?.role ?? 'ANALISTA_SOC'}
          >
            <option>ADMIN</option>
            <option>ANALISTA_SOC</option>
            <option>AUDITOR</option>
          </select>
        </div>
        {!operator && (
          <div>
            <label className={label} htmlFor="op-password">
              Contraseña inicial
            </label>
            <input
              className={field}
              id="op-password"
              name="password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
            />
            <p className="mt-2 text-[10px] text-(--muted)">
              Mínimo 12 caracteres. Comparte las credenciales por un canal seguro.
            </p>
          </div>
        )}
        <fieldset className="rounded-2xl border-2 border-black bg-(--soft) p-4">
          <legend className="px-1 text-[11px] font-bold">
            Recibir alertas críticas por Email/Slack
          </legend>
          <label className="mb-3 flex items-center gap-3 text-xs">
            <input
              name="emailAlerts"
              type="checkbox"
              defaultChecked={operator?.emailAlerts ?? true}
              className="h-4 w-4 accent-[#E11D48]"
            />
            <Mail size={15} /> Email SMTP
          </label>
          <label className="flex items-center gap-3 text-xs">
            <input
              name="slackAlerts"
              type="checkbox"
              defaultChecked={operator?.slackAlerts ?? true}
              className="h-4 w-4 accent-[#E11D48]"
            />
            <Bell size={15} />
            Slack #soc-alertas-midas
          </label>
        </fieldset>
        {error && (
          <p
            role="alert"
            className="rounded-xl border-2 border-[#E11D48] bg-(--danger-soft) p-3 text-xs text-(--danger-ink)"
          >
            {error}
          </p>
        )}
        <div className="actions pt-3">
          <button className="button danger" disabled={pending} type="submit">
            {pending ? 'Guardando…' : 'Guardar operador'}
            <Check size={16} />
          </button>
          <button className="button" type="button" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Modal>
  )
}
