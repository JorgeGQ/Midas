'use client'

import { useState, type FormEvent } from 'react'
import { Icon } from '@/components/SocUI'
import { requestSOC } from '@/components/SocManagement'
import type { Block, Allowlist, System } from '@/payload-types'

export function BlocksView({
  blocks,
  allowlist,
  activeSystem,
  userRole,
  onReload,
  notify,
}: {
  blocks: Block[]
  allowlist: Allowlist[]
  activeSystem?: System
  userRole: 'ADMIN' | 'ANALISTA_SOC' | 'AUDITOR'
  onReload: () => Promise<void>
  notify: (msg: string) => void
}) {
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pendientes' | 'activos' | 'historial'>(
    'todos',
  )
  const [ip, setIp] = useState('')
  const [reason, setReason] = useState('')
  const [ttlMinutes, setTtlMinutes] = useState(60)
  const [allowIp, setAllowIp] = useState('')
  const [allowReason, setAllowReason] = useState('')
  const [pending, setPending] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const readOnly = userRole === 'AUDITOR'
  const isAdmin = userRole === 'ADMIN'

  const pendingBlocks = blocks.filter((b) => b.status === 'propuesto')
  const activeBlocks = blocks.filter((b) => b.status === 'aprobado' || b.status === 'aplicado')
  const historyBlocks = blocks.filter((b) =>
    ['expirado', 'revertido', 'rechazado', 'error'].includes(b.status),
  )

  const filteredBlocks =
    statusFilter === 'pendientes'
      ? pendingBlocks
      : statusFilter === 'activos'
        ? activeBlocks
        : statusFilter === 'historial'
          ? historyBlocks
          : blocks

  async function handlePropose(e: FormEvent) {
    e.preventDefault()
    if (readOnly || pending) return
    setPending(true)
    setErrorMsg('')
    try {
      await requestSOC('blocks', {
        operation: 'propose',
        ip: ip.trim(),
        reason: reason.trim(),
        ttlMinutes,
        system: activeSystem?.id,
      })
      setIp('')
      setReason('')
      await onReload()
      notify(`Bloqueo propuesto para ${ip.trim()}`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No fue posible registrar el bloqueo.')
    } finally {
      setPending(false)
    }
  }

  async function handleBlockAction(id: string, operation: 'approve' | 'reject' | 'revert') {
    if (!isAdmin || pending) return
    setPending(true)
    setErrorMsg('')
    try {
      await requestSOC('blocks', { operation, id })
      await onReload()
      notify(
        operation === 'approve'
          ? 'Bloqueo aprobado.'
          : operation === 'reject'
            ? 'Propuesta de bloqueo rechazada.'
            : 'Bloqueo revertido.',
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Operación no permitida.')
    } finally {
      setPending(false)
    }
  }

  async function handleAddAllowlist(e: FormEvent) {
    e.preventDefault()
    if (!isAdmin || pending) return
    setPending(true)
    setErrorMsg('')
    try {
      await requestSOC('blocks', {
        operation: 'allowlist_add',
        ip: allowIp.trim(),
        reason: allowReason.trim(),
      })
      setAllowIp('')
      setAllowReason('')
      await onReload()
      notify(`IP/CIDR ${allowIp.trim()} añadida a la lista blanca.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo añadir a la allowlist.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Resumen de contención */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <span className="eyebrow">PENDIENTES DE APROBACIÓN</span>
          <div className="mt-2 text-3xl font-extrabold">{pendingBlocks.length}</div>
          <p className="mt-1 text-xs text-(--muted)">Propuestas esperando revisión de ADMIN</p>
        </div>
        <div className="card p-5">
          <span className="eyebrow">BLOQUEOS ACTIVOS (APROBADOS)</span>
          <div className="mt-2 text-3xl font-extrabold text-[#E11D48]">{activeBlocks.length}</div>
          <p className="mt-1 text-xs text-(--muted)">Direcciones IP con regla de corte vigente</p>
        </div>
        <div className="card p-5">
          <span className="eyebrow">IPS EN LISTA BLANCA (ALLOWLIST)</span>
          <div className="mt-2 text-3xl font-extrabold text-emerald-700">{allowlist.length}</div>
          <p className="mt-1 text-xs text-(--muted)">Nodos propios y proxies nunca bloqueables</p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#E11D48] bg-(--danger-soft) p-4 text-xs font-bold text-(--danger-ink)"
        >
          {errorMsg}
        </div>
      )}

      {/* Formulario de propuesta de bloqueo (oculto para AUDITOR) */}
      {!readOnly && (
        <section className="card p-6">
          <div className="section-title">
            <div>
              <h2>Proponer bloqueo de dirección IP / CIDR</h2>
              <p>
                Las propuestas de analistas quedan en estado «propuesto» hasta que un ADMIN las
                apruebe. Las IPs en allowlist son rechazadas automáticamente.
              </p>
            </div>
          </div>
          <form className="grid gap-4 sm:grid-cols-12" onSubmit={handlePropose}>
            <div className="sm:col-span-3">
              <label className="mb-1.5 block text-[11px] font-bold text-(--muted)" htmlFor="blk-ip">
                IP o CIDR (/24 a /32)
              </label>
              <input
                id="blk-ip"
                className="w-full rounded-xl border-2 border-black bg-(--input) px-3 py-2.5 font-mono text-xs"
                placeholder="203.0.113.45"
                required
                value={ip}
                onChange={(e) => setIp(e.target.value)}
              />
            </div>
            <div className="sm:col-span-5">
              <label
                className="mb-1.5 block text-[11px] font-bold text-(--muted)"
                htmlFor="blk-reason"
              >
                Motivo justificado
              </label>
              <input
                id="blk-reason"
                className="w-full rounded-xl border-2 border-black bg-(--input) px-3 py-2.5 text-xs"
                placeholder="Ej. Fuerza bruta R01 contra endpoint de sesión"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label
                className="mb-1.5 block text-[11px] font-bold text-(--muted)"
                htmlFor="blk-ttl"
              >
                TTL (minutos)
              </label>
              <input
                id="blk-ttl"
                type="number"
                min={5}
                max={1440}
                className="w-full rounded-xl border-2 border-black bg-(--input) px-3 py-2.5 text-xs"
                value={ttlMinutes}
                onChange={(e) => setTtlMinutes(Number(e.target.value))}
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={pending}
                className="button danger w-full py-2.5! text-xs!"
              >
                <Icon name="block" size={15} />
                Proponer
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tabla de Bloqueos */}
      <section className="card audit">
        <div className="section-title">
          <div>
            <h2>Bitácora y cola de bloqueos</h2>
          </div>
          <div className="filter-pills">
            {(
              [
                ['todos', 'Todos'],
                ['pendientes', `Pendientes (${pendingBlocks.length})`],
                ['activos', `Activos (${activeBlocks.length})`],
                ['historial', `Historial (${historyBlocks.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={statusFilter === key ? 'selected' : ''}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>DIRECCIÓN IP</th>
                <th>ESTADO</th>
                <th>ORIGEN</th>
                <th>MOTIVO</th>
                <th>TTL / EXPIRA</th>
                <th>SOLICITADO POR</th>
                <th>ACCIONES (ADMIN)</th>
              </tr>
            </thead>
            <tbody>
              {filteredBlocks.map((b) => (
                <tr key={b.id}>
                  <td className="mono font-bold">{b.ip}</td>
                  <td>
                    <span
                      className={`status ${
                        b.status === 'aprobado' || b.status === 'aplicado'
                          ? 'crítico'
                          : b.status === 'propuesto'
                            ? 'alerta'
                            : 'normal'
                      }`}
                    >
                      {b.status.toUpperCase()}
                    </span>
                  </td>
                  <td>{b.auto ? 'Auto (R01/R05/R06)' : 'Manual'}</td>
                  <td className="max-w-xs truncate" title={b.reason}>
                    {b.reason}
                  </td>
                  <td>
                    {b.ttlMinutes} min
                    {b.expiresAt ? ` · ${String(b.expiresAt).slice(11, 19)} UTC` : ''}
                  </td>
                  <td>{b.requestedBy}</td>
                  <td>
                    {isAdmin ? (
                      <div className="flex items-center gap-1.5">
                        {b.status === 'propuesto' && (
                          <>
                            <button
                              type="button"
                              className="button primary px-2.5! py-1! text-[10px]!"
                              disabled={pending}
                              onClick={() => handleBlockAction(b.id, 'approve')}
                            >
                              Aprobar
                            </button>
                            <button
                              type="button"
                              className="button px-2.5! py-1! text-[10px]!"
                              disabled={pending}
                              onClick={() => handleBlockAction(b.id, 'reject')}
                            >
                              Rechazar
                            </button>
                          </>
                        )}
                        {(b.status === 'aprobado' || b.status === 'aplicado') && (
                          <button
                            type="button"
                            className="button px-2.5! py-1! text-[10px]!"
                            disabled={pending}
                            onClick={() => handleBlockAction(b.id, 'revert')}
                          >
                            Revertir
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[10px] text-(--muted)">Solo ADMIN</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filteredBlocks.length && (
            <div className="empty">No hay registros de bloqueo en esta categoría.</div>
          )}
        </div>
      </section>

      {/* Lista Blanca (Allowlist) */}
      <section className="card p-6">
        <div className="section-title">
          <div>
            <h2>Lista blanca global (Allowlist)</h2>
            <p>
              Las direcciones IP y rangos CIDR en esta lista se evalúan en telemetría pero jamás
              pueden ser propuestas ni aprobadas para bloqueo.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {allowlist.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border-2 border-black bg-(--soft) p-3.5 text-xs"
            >
              <div className="font-mono font-bold">{entry.ip}</div>
              <p className="mt-1 text-[11px] text-(--muted)">{entry.reason}</p>
            </div>
          ))}
        </div>

        {isAdmin && (
          <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={handleAddAllowlist}>
            <div>
              <label
                className="mb-1 block text-[10px] font-bold text-(--muted)"
                htmlFor="allow-ip"
              >
                Nueva IP / CIDR protegido
              </label>
              <input
                id="allow-ip"
                className="rounded-xl border-2 border-black bg-(--input) px-3 py-2 font-mono text-xs"
                placeholder="198.51.100.10"
                required
                value={allowIp}
                onChange={(e) => setAllowIp(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <label
                className="mb-1 block text-[10px] font-bold text-(--muted)"
                htmlFor="allow-reason"
              >
                Motivo de exclusión
              </label>
              <input
                id="allow-reason"
                className="w-full rounded-xl border-2 border-black bg-(--input) px-3 py-2 text-xs"
                placeholder="IP fija de oficina / pasarela externa"
                required
                value={allowReason}
                onChange={(e) => setAllowReason(e.target.value)}
              />
            </div>
            <button type="submit" disabled={pending} className="button primary py-2! text-xs!">
              Añadir a Allowlist
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
