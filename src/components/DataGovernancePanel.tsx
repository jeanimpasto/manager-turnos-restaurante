import { useMemo, useState } from 'react'
import { useRestaurant } from '../context/useRestaurant'

const formatTimestamp = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const DataGovernancePanel = () => {
  const {
    auditLog,
    exportDataSnapshot,
    importDataSnapshot,
    resetAllData,
    clearAuditLog,
  } = useRestaurant()

  const [importPayload, setImportPayload] = useState('')
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; message: string } | null>(null)

  const recentLog = useMemo(() => auditLog.slice(0, 8), [auditLog])

  const handleExport = () => {
    const content = exportDataSnapshot()
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `manager-turnos-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setFeedback({ type: 'ok', message: 'Respaldo exportado correctamente.' })
  }

  const handleImport = () => {
    const result = importDataSnapshot(importPayload)
    setFeedback({ type: result.ok ? 'ok' : 'error', message: result.message })
    if (result.ok) {
      setImportPayload('')
    }
  }

  const handleReset = () => {
    const confirmed = window.confirm('Se restablecerán todos los datos locales. ¿Deseas continuar?')
    if (!confirmed) return
    resetAllData()
    setFeedback({ type: 'ok', message: 'Datos restablecidos con éxito.' })
  }

  const handleClearAudit = () => {
    const confirmed = window.confirm('Se limpiará el historial de auditoría local. ¿Deseas continuar?')
    if (!confirmed) return
    clearAuditLog()
    setFeedback({ type: 'ok', message: 'Auditoría local limpiada.' })
  }

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white/95 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Gobierno de datos</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Exporta/importa respaldos, restablece datos y revisa trazabilidad operativa reciente.
      </p>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Respaldo y recuperación</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={handleExport} className="btn-modern px-4 py-2 text-sm">
              Exportar respaldo
            </button>
            <button type="button" onClick={handleImport} className="btn-modern-soft px-4 py-2 text-sm" disabled={!importPayload.trim()}>
              Importar respaldo
            </button>
            <button type="button" onClick={handleReset} className="btn-danger-soft rounded-xl px-4 py-2 text-sm">
              Restablecer todo
            </button>
          </div>

          <label className="mt-3 block text-sm">
            <span className="font-medium text-slate-600 dark:text-slate-300">Pegar JSON de respaldo</span>
            <textarea
              value={importPayload}
              onChange={(event) => setImportPayload(event.target.value)}
              rows={8}
              placeholder="Pega aquí el contenido del backup JSON"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
            />
          </label>

          {feedback ? (
            <p className={`mt-3 rounded-xl border px-3 py-2 text-sm ${feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200'}`}>
              {feedback.message}
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Auditoría reciente</h3>
            <button type="button" onClick={handleClearAudit} className="btn-danger-soft rounded-lg px-3 py-1.5 text-xs">
              Limpiar auditoría
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {recentLog.length > 0 ? recentLog.map((entry) => (
              <div key={entry.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">{entry.action}</p>
                  <p className="text-slate-500 dark:text-slate-400">{formatTimestamp(entry.timestamp)}</p>
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{entry.detail}</p>
              </div>
            )) : (
              <div className="rounded-xl border border-dashed border-slate-300 px-3 py-5 text-center text-sm text-slate-400 dark:border-slate-700 dark:text-slate-500">
                No hay eventos registrados todavía.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
