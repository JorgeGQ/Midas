'use client'

import { Icon } from '@/components/SocUI'
import { StatusBadge } from '@/components/dashboard/DashboardView'
import { ipOriginBadge } from '@/lib/geo'
import type { TelemetryEvent } from '@/App'

export function EventsView({
  events,
  filtered,
  threshold = 0.85,
  query,
  setQuery,
  filter,
  setFilter,
  vector,
  setVector,
  page,
  setPage,
  onExportCSV,
  onInspect,
}: {
  events: TelemetryEvent[]
  filtered: TelemetryEvent[]
  threshold?: number
  query: string
  setQuery: (q: string) => void
  filter: string
  setFilter: (f: string) => void
  vector: string
  setVector: (v: string) => void
  page: number
  setPage: (p: number) => void
  onExportCSV: () => void
  onInspect: (ev: TelemetryEvent) => void
}) {
  return (
    <section className="card audit">
      <div className="section-title">
        <div>
          <h2>Registro forense de eventos HTTP</h2>
          <p>Tráfico real ingerido desde Nginx y evaluado por reglas R01–R08 e Isolation Forest</p>
        </div>
        <div className="actions">
          <button className="button" onClick={onExportCSV}>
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
            placeholder="Buscar IP, ruta o vector…"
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
              {f === 'Normal' ? 'Logs' : f}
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
                'SCORE FINAL',
                'ESTADO',
                '',
              ].map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice((page - 1) * 10, page * 10).map((e) => (
              <tr key={e.recordId || e.id}>
                <td>{e.time}</td>
                <td className="mono">
                  {e.ip}{' '}
                  <span className="ml-1 rounded border border-black/20 px-1 py-0.5 text-[9px] font-bold text-(--muted)">
                    {ipOriginBadge(e.ip)}
                  </span>
                </td>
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
                  {e.score >= 0.65 ? (
                    <StatusBadge score={e.score} threshold={threshold} />
                  ) : (
                    <span className="text-[10px] font-bold tracking-wide text-(--muted)">LOG</span>
                  )}
                </td>
                <td>
                  <button
                    className="inspect-button"
                    aria-label={`Inspeccionar evento ${e.id}`}
                    onClick={() => onInspect(e)}
                  >
                    <Icon name="arrow" size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <div className="empty">No hay eventos que coincidan con los filtros seleccionados.</div>
        )}
      </div>

      <div className="pagination">
        <span>
          Mostrando {filtered.length ? (page - 1) * 10 + 1 : 0}–
          {Math.min(page * 10, filtered.length)} de {filtered.length} eventos filtrados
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
  )
}
