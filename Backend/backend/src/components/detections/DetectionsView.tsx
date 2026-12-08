'use client'

import { useState } from 'react'
import { Icon } from '@/components/SocUI'
import { StatusBadge } from '@/components/dashboard/DashboardView'
import { requestSOC } from '@/components/SocManagement'
import type { TelemetryEvent } from '@/App'
import type { Detection, Block } from '@/payload-types'

export function DetectionsView({
  detections,
  events,
  blocks,
  activeSystemId,
  threshold = 0.85,
  readOnly,
  detailNode,
  onReload,
  notify,
}: {
  detections: Detection[]
  events: TelemetryEvent[]
  blocks: Block[]
  activeSystemId: string
  threshold?: number
  readOnly: boolean
  detailNode: React.ReactNode
  onReload: () => Promise<void>
  notify: (msg: string) => void
}) {
  const [busyId, setBusyId] = useState('')
  const [errorBanner, setErrorBanner] = useState('')

  const systemDetections = detections.filter((d) =>
    typeof d.system === 'string' ? d.system === activeSystemId : d.system?.id === activeSystemId,
  )

  async function updateStatus(detectionId: string, status: string) {
    if (readOnly || busyId) return
    setBusyId(detectionId)
    setErrorBanner('')
    try {
      await requestSOC('detections', { detectionId, status })
      await onReload()
      notify(`Detección actualizada a: ${status.replace('_', ' ')}`)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Error al actualizar la detección.')
    } finally {
      setBusyId('')
    }
  }

  const isActive = (d: Detection) => d.status === 'abierta' || d.status === 'reconocida'
  const activeDetections = systemDetections.filter(isActive)
  const closedDetections = systemDetections.filter((d) => !isActive(d))
  const openCount = activeDetections.length

  async function closeAll() {
    if (readOnly || busyId || openCount === 0) return
    if (!window.confirm(`¿Cerrar ${openCount} incidente(s) abiertos de este sistema?`)) return
    setBusyId('all')
    setErrorBanner('')
    try {
      await requestSOC('detections', { operation: 'close_all', system: activeSystemId })
      await onReload()
      notify(`${openCount} incidente(s) cerrados.`)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'No se pudieron cerrar los incidentes.')
    } finally {
      setBusyId('')
    }
  }

  async function proposeBlockFromDetection(det: Detection) {
    if (readOnly || busyId) return
    setBusyId(det.id)
    setErrorBanner('')
    try {
      await requestSOC('blocks', {
        operation: 'propose',
        ip: det.ip,
        system: activeSystemId,
        detection: det.id,
        reason: det.explanation,
        ttlMinutes: 60,
      })
      await onReload()
      notify(`Propuesta de bloqueo creada para IP ${det.ip} (TTL 60 min).`)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'No se pudo proponer el bloqueo.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-6">
      <section className="card p-6">
        <div className="section-title">
          <div>
            <h2>Incidentes</h2>
            <p>Intentos detectados por reglas y modelo, agrupados por IP</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="small-pill">{openCount} activos</span>
            <button
              type="button"
              className="button"
              disabled={readOnly || busyId !== '' || openCount === 0}
              onClick={closeAll}
            >
              Cerrar todos ({openCount})
            </button>
          </div>
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="mb-4 rounded-xl border-2 border-[#E11D48] bg-(--danger-soft) p-3.5 text-xs font-semibold text-(--danger-ink)"
          >
            {errorBanner}
          </div>
        )}

        {activeDetections.length > 0 ? (
          <div className="space-y-4">
            {activeDetections.map((det) => {
              const rules = Array.isArray(det.ruleIds) ? (det.ruleIds as string[]) : []
              const existingBlock = blocks.find(
                (b) => b.ip === det.ip && ['propuesto', 'aprobado', 'aplicado'].includes(b.status),
              )
              const relatedEvents = events.filter((e) => e.ip === det.ip).slice(0, 3)

              return (
                <div
                  key={det.id}
                  className="rounded-2xl border-2 border-black bg-(--panel) p-5 shadow-[3px_3px_0_#000]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--line) pb-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge score={det.finalScore} threshold={threshold} />
                      <strong className="font-mono text-sm">{det.ip}</strong>
                      <span className="small-pill uppercase">
                        Fuente: {det.source === 'both' ? 'Reglas + ML' : det.source.toUpperCase()}
                      </span>
                      {rules.map((r) => (
                        <span
                          key={r}
                          className="rounded-md border border-black bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-950"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-(--muted)">
                      <span>
                        Eventos: <strong>{det.eventCount}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        Estado:{' '}
                        <strong className="uppercase">{det.status.replace('_', ' ')}</strong>
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed font-medium text-(--ink)">
                    {det.explanation}
                  </p>

                  {relatedEvents.length > 0 && (
                    <div className="mt-3 rounded-xl bg-(--soft) p-3 text-[11px]">
                      <span className="font-bold text-(--muted)">Eventos:</span>
                      <div className="mt-1.5 space-y-1 font-mono">
                        {relatedEvents.map((ev) => (
                          <div key={ev.recordId} className="flex items-center justify-between">
                            <span>
                              {ev.time} · {ev.method} {ev.endpoint.slice(0, 65)}
                            </span>
                            <span>HTTP {ev.code}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!readOnly && (
                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        className="button primary px-3.5! py-2! text-[11px]!"
                        disabled={busyId === det.id || det.status === 'reconocida'}
                        onClick={() => updateStatus(det.id, 'reconocida')}
                      >
                        <Icon name="check" size={14} /> Reconocer
                      </button>
                      <button
                        type="button"
                        className="button px-3.5! py-2! text-[11px]!"
                        disabled={busyId === det.id || det.status === 'falso_positivo'}
                        onClick={() => updateStatus(det.id, 'falso_positivo')}
                      >
                        Falso positivo
                      </button>
                      <button
                        type="button"
                        className="button px-3.5! py-2! text-[11px]!"
                        disabled={busyId === det.id || det.status === 'cerrada'}
                        onClick={() => updateStatus(det.id, 'cerrada')}
                      >
                        Cerrar
                      </button>
                      <button
                        type="button"
                        className="button danger px-3.5! py-2! text-[11px]!"
                        disabled={busyId === det.id || Boolean(existingBlock)}
                        onClick={() => proposeBlockFromDetection(det)}
                      >
                        <Icon name="block" size={14} />
                        {existingBlock
                          ? `Bloqueo ${existingBlock.status} (${det.ip})`
                          : 'Proponer bloqueo (60 min)'}
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="empty">Sin incidentes activos.</div>
        )}

        {closedDetections.length > 0 && (
          <details className="mt-5 rounded-xl border-2 border-black bg-(--soft) p-3">
            <summary className="cursor-pointer text-xs font-bold">
              Historial ({closedDetections.length})
            </summary>
            <div className="mt-2 space-y-1 font-mono text-[11px]">
              {closedDetections.map((det) => (
                <div
                  key={det.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-(--line) py-1.5"
                >
                  <span>
                    {String(det.windowEnd).slice(0, 16).replace('T', ' ')} · {det.ip} ·{' '}
                    {(Array.isArray(det.ruleIds) ? (det.ruleIds as string[]) : []).join(', ') ||
                      'ML'}
                  </span>
                  <span className="uppercase text-(--muted)">{det.status.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="card incident-page">
        <div className="section-title">
          <div>
            <h2>Detalle del evento</h2>
          </div>
          <span className="small-pill">{readOnly ? 'Modo Lectura (Auditor)' : 'Analista SOC'}</span>
        </div>
        {detailNode}
      </section>
    </div>
  )
}
