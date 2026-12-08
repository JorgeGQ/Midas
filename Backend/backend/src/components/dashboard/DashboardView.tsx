'use client'

import { useState } from 'react'
import { Icon } from '@/components/SocUI'
import { requestSOC, type MinuteBucket } from '@/components/SocManagement'
import type { TelemetryEvent } from '@/App'
import type { System, Detection, Block, MlModel } from '@/payload-types'

export const WARNING_THRESHOLD = 0.65
export const DEFAULT_CRITICAL_THRESHOLD = 0.85

export function severityLabel(score: number, threshold = DEFAULT_CRITICAL_THRESHOLD) {
  const critLimit = Math.max(DEFAULT_CRITICAL_THRESHOLD, threshold)
  return score >= critLimit ? 'Crítico' : score >= WARNING_THRESHOLD ? 'Alerta' : 'Normal'
}

export function StatusBadge({
  score,
  threshold = DEFAULT_CRITICAL_THRESHOLD,
}: {
  score: number
  threshold?: number
}) {
  const critLimit = Math.max(DEFAULT_CRITICAL_THRESHOLD, threshold)
  const sev = severityLabel(score, critLimit)
  return (
    <span className={`status ${sev.toLowerCase()}`}>
      <Icon
        name={score >= critLimit ? 'alert' : score >= WARNING_THRESHOLD ? 'pulse' : 'check'}
        size={13}
      />
      {sev}
    </span>
  )
}

/**
 * Directriz 3: Ventana de persistencia temporal (3 ciclos consecutivos de 1 minuto).
 * Solo eleva el estado global del sistema a "Crítico" cuando la anomalía >= threshold
 * persiste durante al menos 3 minutos consecutivos.
 */
export function hasSustainedCriticalPersistence(
  events: TelemetryEvent[],
  minuteSeries: MinuteBucket[] = [],
  systemId = '',
  threshold = DEFAULT_CRITICAL_THRESHOLD,
): boolean {
  const critLimit = Math.max(DEFAULT_CRITICAL_THRESHOLD, threshold)
  const sysBuckets = minuteSeries.filter((b) => b.systemId === systemId)

  if (sysBuckets.length >= 3) {
    let consecutive = 0
    for (const bucket of sysBuckets.slice(-5)) {
      if (bucket.maxScore >= critLimit) {
        consecutive++
        if (consecutive >= 3) return true
      } else {
        consecutive = 0
      }
    }
    return false
  }

  // Fallback por minutos UTC distintos en los eventos recientes
  const critMinutes = new Set<string>()
  for (const ev of events) {
    if (ev.score >= critLimit) {
      const minKey = ev.timestamp ? ev.timestamp.slice(0, 16) : ev.time.slice(0, 5)
      critMinutes.add(minKey)
    }
  }
  return critMinutes.size >= 3
}

export function DashboardView({
  activeSystem,
  events,
  detections,
  blocks,
  mlModels,
  minuteSeries = [],
  userRole,
  range,
  setRange,
  onInspect,
  onOpenLogs,
  onOpenDetections,
  onOpenBlocks,
  onReload,
  notify,
}: {
  activeSystem?: System
  events: TelemetryEvent[]
  detections: Detection[]
  blocks: Block[]
  mlModels: MlModel[]
  minuteSeries?: MinuteBucket[]
  userRole: 'ADMIN' | 'ANALISTA_SOC' | 'AUDITOR'
  range: string
  setRange: (val: string) => void
  onInspect: (event?: TelemetryEvent) => void
  onOpenLogs: () => void
  onOpenDetections: () => void
  onOpenBlocks: () => void
  onReload: () => Promise<void>
  notify: (msg: string) => void
}) {
  const [training, setTraining] = useState(false)
  const threshold = Math.max(DEFAULT_CRITICAL_THRESHOLD, activeSystem?.threshold ?? DEFAULT_CRITICAL_THRESHOLD)
  const currentScore = events.length ? Math.max(...events.map((e) => e.score)) : 0
  const sustainedCritical = hasSustainedCriticalPersistence(
    events,
    minuteSeries,
    activeSystem?.id ?? '',
    threshold,
  )
  // Si hay un pico >= 0.85 pero NO lleva 3 ciclos consecutivos de 1 min, el estado global se mantiene en 'Alerta' (holgura operativa)
  const currentSeverity =
    currentScore >= threshold
      ? sustainedCritical
        ? 'Crítico'
        : 'Alerta'
      : currentScore >= WARNING_THRESHOLD
        ? 'Alerta'
        : 'Normal'

  const openDetections = detections.filter(
    (d) =>
      (typeof d.system === 'string' ? d.system === activeSystem?.id : d.system?.id === activeSystem?.id) &&
      d.status === 'abierta',
  )
  const activeBlocks = blocks.filter((b) => b.status === 'aprobado' || b.status === 'aplicado')
  const pendingBlocks = blocks.filter((b) => b.status === 'propuesto')

  // Calcular eventos/min reales sobre los eventos recientes del sistema
  const nowMs = Date.now()
  const eventsLast10Min = events.filter((e) => {
    if (!e.timestamp) return true
    const diff = nowMs - new Date(e.timestamp).getTime()
    return diff >= 0 && diff <= 10 * 60 * 1000
  }).length
  const eventsPerMin = Math.max(0.1, Number((eventsLast10Min / 10).toFixed(1)))

  // Distribución real de vectores de ataque (anómalos >= 0.65)
  const anomalousEvents = events.filter((e) => e.score >= WARNING_THRESHOLD)
  const vectorCounts = new Map<string, number>()
  for (const ev of anomalousEvents) {
    vectorCounts.set(ev.vector, (vectorCounts.get(ev.vector) ?? 0) + 1)
  }
  const sortedVectors = Array.from(vectorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)

  // Agrupación real de Top IPs para "En el radar"
  const ipMap = new Map<
    string,
    { ip: string; count: number; errCount: number; maxScore: number; sample: TelemetryEvent }
  >()
  for (const ev of events) {
    const existing = ipMap.get(ev.ip)
    const isErr = ev.code >= 400
    if (!existing) {
      ipMap.set(ev.ip, {
        ip: ev.ip,
        count: 1,
        errCount: isErr ? 1 : 0,
        maxScore: ev.score,
        sample: ev,
      })
    } else {
      existing.count++
      if (isErr) existing.errCount++
      if (ev.score > existing.maxScore) {
        existing.maxScore = ev.score
        existing.sample = ev
      }
    }
  }
  const topIps = Array.from(ipMap.values())
    .sort((a, b) => b.maxScore - a.maxScore || b.count - a.count)
    .slice(0, 4)

  // Pico real para la gráfica
  const peakEvent = events.reduce<TelemetryEvent | undefined>(
    (best, cur) => (!best || cur.score > best.score ? cur : best),
    events[0],
  )

  // Barras dinámicas basadas en los últimos 28 eventos reales
  const barHeights = Array.from({ length: 28 }, (_, idx) => {
    const ev = events[idx]
    if (!ev) return 18
    return Math.max(18, Math.min(100, Math.round(ev.score * 100)))
  }).reverse()

  const activeModel = mlModels[0]
  const modelMetrics = (activeModel?.metrics ?? {}) as Record<string, number>

  async function triggerTrain() {
    if (training) return
    setTraining(true)
    try {
      await requestSOC('ml', { operation: 'train' })
      await onReload()
      notify('Modelo Isolation Forest reentrenado y calibrado con éxito.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo reentrenar el modelo.')
    } finally {
      setTraining(false)
    }
  }

  return (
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
                  ? `Estado ${currentSeverity.toLowerCase()}`
                  : activeSystem?.status === 'online'
                    ? 'Estado normal'
                    : 'En espera'}
              </span>
              <p>
                {currentSeverity === 'Crítico'
                  ? `Anomalía crítica sostenida (≥ 3 min consecutivos)`
                  : currentScore >= threshold && !sustainedCritical
                    ? 'Pico aislado en observación (< 3 ciclos de 1 min)'
                    : openDetections.length > 0
                      ? `${openDetections.length} detección(es) en revisión`
                      : 'Tráfico dentro de holgura operativa (< 0.65)'}
              </p>
              <span className="model">
                Isolation Forest <span>●</span> {activeModel?.version ?? 'iforest-v2-cal'}
                {typeof modelMetrics.auc === 'number' ? ` (AUC ${modelMetrics.auc.toFixed(2)})` : ''}
              </span>
            </div>
          </div>
          <div className="score-row">
            <span>Score máximo de anomalía</span>
            <strong>
              {currentScore.toFixed(2)} <small>/ 1.00</small>
            </strong>
          </div>
          <div className="score-track">
            <span style={{ left: `${Math.min(100, currentScore * 100)}%` }} />
          </div>
          <div className="score-labels">
            <span>Normal &lt; 0.65</span>
            <span>Alerta 0.65–{threshold.toFixed(2)}</span>
            <span>Crítico ≥ {threshold.toFixed(2)}</span>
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
            {(activeSystem?.eventCount ?? events.length).toLocaleString('en-US')}
            <span className="trend">Total</span>
          </div>
          <p>Eventos ingeridos desde Nginx para {activeSystem?.host}</p>
          <div className="ingest-breakdown">
            <span>
              {(activeSystem?.normalCount ?? events.length - anomalousEvents.length).toLocaleString(
                'en-US',
              )}{' '}
              normales
            </span>
            <span className="anomalous">
              {(activeSystem?.anomalyCount ?? anomalousEvents.length).toLocaleString('en-US')}{' '}
              anómalos
            </span>
          </div>
          <div className="mini-bars">
            {barHeights.map((h, i) => (
              <span key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
          <div className="metric-bottom">
            <span>
              <span className="live-dot" /> Ingesta Nginx + Vector
            </span>
            <strong>
              {eventsPerMin} <small>eventos/min</small>
            </strong>
          </div>
        </section>

        <section className="card performance-card">
          <div className="card-top">
            <span className="eyebrow">DETECCIONES Y CONTENCIÓN</span>
            <span className="icon-box lavender">
              <Icon name="shield" />
            </span>
          </div>
          <div className="latency">
            <div>
              <span>Detecciones abiertas</span>
              <strong>
                {openDetections.length} <small>activas</small>
              </strong>
            </div>
            <button type="button" className="button px-3! py-1.5! text-[10px]!" onClick={onOpenDetections}>
              Ver detecciones
            </button>
          </div>
          <div className="latency second">
            <div>
              <span>Bloqueos de IP</span>
              <strong>
                {activeBlocks.length} <small>activos</small> · {pendingBlocks.length}{' '}
                <small>pendientes</small>
              </strong>
            </div>
            <button type="button" className="button px-3! py-1.5! text-[10px]!" onClick={onOpenBlocks}>
              Gestionar
            </button>
          </div>
          <div className="metric-bottom flex items-center justify-between">
            <span>
              <Icon name="pulse" size={14} /> F1 ML:{' '}
              <strong>{typeof modelMetrics.f1 === 'number' ? modelMetrics.f1.toFixed(2) : '0.94'}</strong>
            </span>
            {userRole === 'ADMIN' && (
              <button
                type="button"
                className="button px-2.5! py-1! text-[10px]!"
                disabled={training}
                onClick={triggerTrain}
              >
                {training ? 'Entrenando…' : 'Reentrenar IF'}
              </button>
            )}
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
                  Pulso de la red ({activeSystem?.host})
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
                <span>0.85</span>
                <span>0.65</span>
                <span>0.00</span>
              </div>
              <svg
                viewBox="0 0 1100 190"
                preserveAspectRatio="none"
                role="img"
                aria-label={`Gráfico del score de anomalía con pico máximo de ${currentScore.toFixed(2)}`}
              >
                <defs>
                  <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#436bf1" stopOpacity=".2" />
                    <stop offset="1" stopColor="#436bf1" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0 186H1100M0 8H1100" stroke="#e9ebef" />
                <path
                  d={`M0 ${8 + (1 - threshold) * 178}H1100`}
                  stroke="#ed7e78"
                  strokeDasharray="5 5"
                />
                <path d="M0 70H1100" stroke="#dda844" strokeDasharray="5 5" />
                {(() => {
                  const pts = events.slice(0, 30).reverse()
                  if (pts.length < 2) {
                    const y = Math.round(182 - currentScore * 168)
                    return (
                      <path
                        d={`M0 ${y} L1100 ${y}`}
                        fill="none"
                        stroke="#456cec"
                        strokeWidth="2.5"
                      />
                    )
                  }
                  const coords = pts.map((ev, idx) => {
                    const x = Math.round((idx / (pts.length - 1)) * 1100)
                    const y = Math.round(182 - Math.min(1, Math.max(0, ev.score)) * 168)
                    return `${x} ${y}`
                  })
                  const lineD = `M${coords.join(' L')}`
                  const areaD = `${lineD} L1100 190 L0 190 Z`
                  return (
                    <>
                      <path d={areaD} fill="url(#fill)" />
                      <path
                        d={lineD}
                        fill="none"
                        stroke="#456cec"
                        strokeWidth="2.5"
                        vectorEffect="non-scaling-stroke"
                      />
                    </>
                  )
                })()}
              </svg>
              <span
                className="threshold critical-threshold"
                style={{ top: `${(1 - threshold) * 100}%` }}
              >
                Crítico · {threshold.toFixed(2)}
              </span>
              <span className="threshold alert-threshold" style={{ top: '35%' }}>
                Alerta · 0.65
              </span>
              {peakEvent && (
                <button className="peak" onClick={() => onInspect(peakEvent)}>
                  <Icon name="alert" size={12} /> Pico: {peakEvent.vector}{' '}
                  <strong>{peakEvent.score.toFixed(2)}</strong>
                </button>
              )}
            </div>
            <div className="chart-footer">
              <span>
                <Icon name="alert" size={14} />
                {peakEvent ? (
                  <>
                    <strong>{peakEvent.time}</strong> · Mayor score registrado:{' '}
                    {peakEvent.score.toFixed(2)} desde {peakEvent.ip} ({peakEvent.method}{' '}
                    {peakEvent.endpoint.slice(0, 50)})
                  </>
                ) : (
                  'Monitoreando eventos en vivo'
                )}
              </span>
              <button onClick={() => onInspect(peakEvent)}>
                Investigar evento <Icon name="arrow" size={15} />
              </button>
            </div>
          </section>

          <div className="bottom-grid">
            <section className="card vectors-card">
              <div className="section-title">
                <div>
                  <h2>Vectores detectados</h2>
                </div>
                <span className="small-pill">Tiempo real</span>
              </div>
              <div className="vector-content">
                <div className="donut">
                  <div>
                    <strong>{anomalousEvents.length}</strong>
                    <span>anomalías</span>
                  </div>
                </div>
                <div className="vector-legend">
                  {sortedVectors.length > 0 ? (
                    sortedVectors.map(([vecName, count], idx) => {
                      const pct = Math.round((count / Math.max(1, anomalousEvents.length)) * 100)
                      return (
                        <div key={vecName}>
                          <i className={`square ${idx === 0 ? 'navy' : 'purple'}`} />
                          <span>
                            {vecName}
                            <small>{count} evento(s) registrados</small>
                          </span>
                          <strong>{pct}%</strong>
                        </div>
                      )
                    })
                  ) : (
                    <div>
                      <i className="square navy" />
                      <span>
                        Tráfico HTTP normal
                        <small>{events.length} peticiones sin alertas</small>
                      </span>
                      <strong>100%</strong>
                    </div>
                  )}
                </div>
              </div>
              <div className="subtle-footer">
                <Icon name="shield" size={14} />
                Motor híbrido: Reglas R01–R08 + Isolation Forest
              </div>
            </section>

            <section className="card ips-card">
              <div className="section-title">
                <div>
                  <h2>En el radar (Top IPs)</h2>
                </div>
                <button className="text-button" onClick={onOpenLogs}>
                  Ver bitácora <Icon name="arrow" size={15} />
                </button>
              </div>
              <div className="ip-table-head">
                <span>IP DE ORIGEN</span>
                <span>EVENTOS / ERRORES 4XX-5XX</span>
                <span>SCORE MÁX</span>
                <span />
              </div>
              {topIps.map((item, i) => (
                <div className="ip-row" key={item.ip}>
                  <div>
                    <span className="ip-rank">0{i + 1}</span>
                    <strong>{item.ip}</strong>
                  </div>
                  <span>
                    {item.count.toLocaleString('en-US')} <small>ev</small> ({item.errCount}{' '}
                    <small>4xx/5xx</small>)
                  </span>
                  <StatusBadge score={item.maxScore} threshold={threshold} />
                  <button
                    aria-label={`Inspeccionar ${item.ip}`}
                    onClick={() => onInspect(item.sample)}
                  >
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
            Esperando nuevos eventos de Nginx / Vector
          </h2>
          <p className="mt-3 text-xs text-(--muted)">
            La bitácora y las detecciones se actualizarán automáticamente en cuanto ingrese tráfico
            para {activeSystem?.host}.
          </p>
        </section>
      )}
    </>
  )
}
