import { FormEvent, useEffect, useMemo, useState } from 'react'
import { useRestaurant } from '../context/useRestaurant'
import { OcrReceiptImport } from './OcrReceiptImport'
import { OperatorRole, PeriodMode, SalesBreakdown, TurnAdjustments } from '../types/restaurant'
import { metricsFromEntry } from '../utils/calculations'

const salesChannelLabels: Record<keyof SalesBreakdown, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  uber: 'Uber',
  glovo: 'Glovo',
}

const channelFields: Array<keyof SalesBreakdown> = ['efectivo', 'tarjeta', 'uber', 'glovo']

const operatorRoleLabels: Record<OperatorRole, string> = {
  caja: 'Caja',
  sala: 'Sala',
  cocina: 'Cocina',
  encargado: 'Encargado',
  otro: 'Otro',
}

const adjustmentLabels: Record<keyof TurnAdjustments, string> = {
  descuentos: 'Descuentos',
  promociones: 'Promociones',
  devoluciones: 'Devoluciones',
  mermaCosto: 'Merma',
  impuestosNoRecuperables: 'Impuestos no recuperables',
}

export const SalesLogPanel = () => {
  const {
    addSalesEntry,
    config,
    removeSalesEntry,
    salesEntries,
    shiftTemplates,
    selectedHours,
    selectedSalesBreakdown,
    selectedOperators,
    selectedAdjustments,
    selectedCustomers,
    selectedSales,
    setSelectedAdjustmentField,
    setSelectedCustomers,
    setSelectedHours,
    setSelectedSalesBreakdownField,
    addSelectedOperator,
    updateSelectedOperator,
    removeSelectedOperator,
    summary,
  } = useRestaurant()

  const { validationRules } = config

  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10))
  const [modo, setModo] = useState<PeriodMode>('turno')
  const [operadorNombre, setOperadorNombre] = useState('')
  const [selectedShiftId, setSelectedShiftId] = useState(() => shiftTemplates[0]?.id ?? '')
  const [draftHours, setDraftHours] = useState(String(selectedHours))
  const [draftSalesByChannel, setDraftSalesByChannel] = useState<Record<keyof SalesBreakdown, string>>({
    efectivo: String(selectedSalesBreakdown.efectivo),
    tarjeta: String(selectedSalesBreakdown.tarjeta),
    uber: String(selectedSalesBreakdown.uber),
    glovo: String(selectedSalesBreakdown.glovo),
  })
  const [draftCustomers, setDraftCustomers] = useState(String(selectedCustomers))
  const [draftAdjustments, setDraftAdjustments] = useState<Record<keyof TurnAdjustments, string>>({
    descuentos: String(selectedAdjustments.descuentos),
    promociones: String(selectedAdjustments.promociones),
    devoluciones: String(selectedAdjustments.devoluciones),
    mermaCosto: String(selectedAdjustments.mermaCosto),
    impuestosNoRecuperables: String(selectedAdjustments.impuestosNoRecuperables),
  })
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1)

  const selectedShift = shiftTemplates.find((shift) => shift.id === selectedShiftId)
  const currentResultTone =
    summary.resultado === 'ganancia'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
      : summary.resultado === 'perdida'
        ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200'
        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200'
  const currentResultPulse = summary.resultado === 'perdida' ? 'status-pulse' : ''

  const totalOperatorHours = useMemo(
    () => selectedOperators.reduce((acc, operator) => acc + (Number.isFinite(operator.horas) ? operator.horas : 0), 0),
    [selectedOperators],
  )

  const blockingIssues = useMemo(() => {
    const issues: string[] = []

    if (!selectedShift) issues.push('Selecciona un turno válido.')
    if (selectedHours <= 0) issues.push('Las horas operadas deben ser mayores a 0.')
    if (selectedSales <= 0) issues.push('Debes registrar ventas mayores a 0 para cerrar turno.')

    const hasOperatorWithHours = selectedOperators.some((operator) => operator.horas > 0)
    if (!hasOperatorWithHours) {
      issues.push('Debes registrar al menos un operador con horas trabajadas.')
    }

    if (selectedSales >= validationRules.minSalesToRequireCustomers && selectedCustomers <= 0) {
      issues.push('Con el nivel de ventas actual debes registrar clientes atendidos antes de cerrar.')
    }

    if (selectedHours > 0 && totalOperatorHours > 0) {
      const deltaRatio = Math.abs(totalOperatorHours - selectedHours) / selectedHours
      const limit = validationRules.maxOperatorHoursDeltaPct / 100
      if (limit > 0 && deltaRatio > limit) {
        issues.push(
          `El desvío entre horas del turno y horas del equipo supera ${validationRules.maxOperatorHoursDeltaPct.toFixed(0)}%.`,
        )
      }
    }

    const dominantChannel = channelFields.find((field) => {
      const value = selectedSalesBreakdown[field]
      return selectedSales > 0 && value / selectedSales > validationRules.maxDominantChannelPct / 100
    })

    if (dominantChannel && validationRules.maxDominantChannelPct > 0) {
      issues.push(
        `El canal ${salesChannelLabels[dominantChannel]} supera el límite permitido de ${validationRules.maxDominantChannelPct.toFixed(0)}%.`,
      )
    }

    return issues
  }, [
    selectedShift,
    selectedHours,
    selectedSales,
    selectedOperators,
    selectedCustomers,
    totalOperatorHours,
    selectedSalesBreakdown,
    validationRules,
  ])

  const advisoryAlerts = useMemo(() => {
    const alerts: string[] = []

    if (selectedCustomers === 0 && selectedSales > 0) {
      alerts.push('Hay ventas registradas con 0 clientes atendidos.')
    }

    if (selectedCustomers > 0) {
      const avgTicket = selectedSales / selectedCustomers
      if (validationRules.minTicketWarning > 0 && avgTicket < validationRules.minTicketWarning) {
        alerts.push(`El ticket promedio detectado es muy bajo (< €${validationRules.minTicketWarning.toFixed(0)}). Revisa datos.`)
      }
      if (validationRules.maxTicketWarning > 0 && avgTicket > validationRules.maxTicketWarning) {
        alerts.push(`El ticket promedio detectado es muy alto (> €${validationRules.maxTicketWarning.toFixed(0)}). Revisa datos.`)
      }
    }

    if (selectedHours > 0 && totalOperatorHours > 0) {
      const deltaRatio = Math.abs(totalOperatorHours - selectedHours) / selectedHours
      const advisoryDeltaLimit = (validationRules.maxOperatorHoursDeltaPct * 0.7) / 100
      if (advisoryDeltaLimit > 0 && deltaRatio > advisoryDeltaLimit) {
        alerts.push(`Las horas del equipo se están alejando del turno (>${(validationRules.maxOperatorHoursDeltaPct * 0.7).toFixed(0)}%).`)
      }
    }

    const dominantChannel = channelFields.find((field) => {
      const value = selectedSalesBreakdown[field]
      const advisoryDominance = (validationRules.maxDominantChannelPct * 0.85) / 100
      return advisoryDominance > 0 && selectedSales > 0 && value / selectedSales > advisoryDominance
    })
    if (dominantChannel) {
      alerts.push(`El canal ${salesChannelLabels[dominantChannel]} concentra casi todo el turno. Revisa distribución.`)
    }

    return alerts
  }, [selectedCustomers, selectedSales, selectedHours, totalOperatorHours, selectedSalesBreakdown, validationRules])

  useEffect(() => {
    setDraftHours(String(selectedHours))
  }, [selectedHours])

  useEffect(() => {
    setDraftSalesByChannel({
      efectivo: String(selectedSalesBreakdown.efectivo),
      tarjeta: String(selectedSalesBreakdown.tarjeta),
      uber: String(selectedSalesBreakdown.uber),
      glovo: String(selectedSalesBreakdown.glovo),
    })
  }, [selectedSalesBreakdown])

  useEffect(() => {
    setDraftCustomers(String(selectedCustomers))
  }, [selectedCustomers])

  useEffect(() => {
    setDraftAdjustments({
      descuentos: String(selectedAdjustments.descuentos),
      promociones: String(selectedAdjustments.promociones),
      devoluciones: String(selectedAdjustments.devoluciones),
      mermaCosto: String(selectedAdjustments.mermaCosto),
      impuestosNoRecuperables: String(selectedAdjustments.impuestosNoRecuperables),
    })
  }, [selectedAdjustments])

  const handleHoursChange = (rawValue: string) => {
    setDraftHours(rawValue)

    if (rawValue === '' || rawValue === '-' || rawValue === '.') {
      return
    }

    const parsed = Number(rawValue)
    if (Number.isFinite(parsed)) {
      setSelectedHours(parsed)
    }
  }

  const handleSalesByChannelChange = (field: keyof SalesBreakdown, rawValue: string) => {
    setDraftSalesByChannel((prev) => ({ ...prev, [field]: rawValue }))

    if (rawValue === '' || rawValue === '-' || rawValue === '.') {
      return
    }

    const parsed = Number(rawValue)
    if (Number.isFinite(parsed)) {
      setSelectedSalesBreakdownField(field, parsed)
    }
  }

  const handleAdjustmentChange = (field: keyof TurnAdjustments, rawValue: string) => {
    setDraftAdjustments((prev) => ({ ...prev, [field]: rawValue }))

    if (rawValue === '' || rawValue === '-' || rawValue === '.') {
      return
    }

    const parsed = Number(rawValue)
    if (Number.isFinite(parsed)) {
      setSelectedAdjustmentField(field, parsed)
    }
  }

  const handleCustomersChange = (rawValue: string) => {
    setDraftCustomers(rawValue)

    if (rawValue === '' || rawValue === '-' || rawValue === '.') {
      return
    }

    const parsed = Number(rawValue)
    if (Number.isFinite(parsed)) {
      setSelectedCustomers(parsed)
    }
  }

  const restoreIfEmpty = (value: string, setter: (num: number) => void, draftSetter: (next: string) => void) => {
    if (value === '' || value === '-' || value === '.') {
      setter(0)
      draftSetter('0')
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!selectedShift || blockingIssues.length > 0) return

    addSalesEntry({
      fecha,
      modo,
      operadorNombre: operadorNombre || selectedOperators[0]?.nombre || 'Sin operador',
      turnoId: selectedShift.id,
      turnoNombre: selectedShift.nombre,
      horasOperadas: selectedHours,
      ventasTurno: selectedSalesBreakdown,
      ventaReal: selectedSales,
      operators: selectedOperators,
      adjustments: selectedAdjustments,
      clientesAtendidos: selectedCustomers,
    })

    setCurrentStep(1)
  }

  const applyOcrData = (data: {
    fecha?: string
    ventasTurno: Partial<SalesBreakdown>
    ventaTotal?: number
  }) => {
    if (data.fecha) {
      setFecha(data.fecha)
    }

    channelFields.forEach((field) => {
      const value = data.ventasTurno[field]
      if (typeof value === 'number' && Number.isFinite(value)) {
        setSelectedSalesBreakdownField(field, value)
      }
    })
  }

  return (
    <section className="micro-lift rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Resultado por turno</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Registra operador, horas y ventas del turno para calcular ganancia o pérdida del turno.</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="text-sm text-slate-600 dark:text-slate-300">
          <span className="font-medium text-slate-800 dark:text-slate-100">Resumen en vivo:</span> ingreso neto € {summary.ingresoNetoPeriodo.toFixed(2)} · utilidad estimada € {summary.utilidadPeriodo.toFixed(2)} · utilidad/h € {summary.utilidadHora.toFixed(2)}
        </div>
        <span className={`${currentResultPulse} rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${currentResultTone}`}>
          {summary.resultado}
        </span>
      </div>

      <div className="mt-4 grid gap-2 rounded-2xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-700 dark:bg-slate-900/60 sm:grid-cols-3">
        {[1, 2, 3].map((step) => {
          const active = currentStep === step
          const done = currentStep > step
          return (
            <button
              key={step}
              type="button"
              onClick={() => setCurrentStep(step as 1 | 2 | 3)}
              className={`rounded-xl px-3 py-2 text-left text-sm transition ${active
                ? 'border border-cyan-300/50 bg-cyan-50 text-cyan-700 dark:border-cyan-700/60 dark:bg-cyan-950/30 dark:text-cyan-200'
                : done
                  ? 'border border-emerald-300/50 bg-emerald-50 text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                  : 'border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}
            >
              <p className="text-xs font-medium uppercase tracking-wide">Paso {step}</p>
              <p className="mt-0.5 font-semibold">{step === 1 ? 'Ventas' : step === 2 ? 'Equipo y ajustes' : 'Revisión final'}</p>
            </button>
          )
        })}
      </div>

      {currentStep === 1 ? (
        <>
          <div className="mt-4">
            <OcrReceiptImport onApply={applyOcrData} />
          </div>

          <form className="mt-4 grid gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/50 md:grid-cols-6 sm:p-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600 dark:text-slate-300">Fecha</span>
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600 dark:text-slate-300">Modo</span>
          <select
            value={modo}
            onChange={(e) => setModo(e.target.value as PeriodMode)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
          >
            <option value="turno">Turno</option>
            <option value="dia">Día</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600 dark:text-slate-300">Operador</span>
          <input
            value={operadorNombre}
            onChange={(e) => setOperadorNombre(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
            placeholder="Ej: Ana López"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600 dark:text-slate-300">Turno</span>
          <select
            value={selectedShiftId}
            onChange={(e) => {
              const nextShiftId = e.target.value
              setSelectedShiftId(nextShiftId)
              const shift = shiftTemplates.find((item) => item.id === nextShiftId)
              if (shift) {
                setSelectedHours(shift.horas)
              }
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
          >
            {shiftTemplates.map((shift) => (
              <option key={shift.id} value={shift.id}>
                {shift.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600 dark:text-slate-300">Horas</span>
          <input
            type="number"
            min={0}
            value={draftHours}
            onChange={(e) => handleHoursChange(e.target.value)}
            onBlur={() => restoreIfEmpty(draftHours, setSelectedHours, setDraftHours)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600 dark:text-slate-300">Clientes atendidos</span>
          <input
            type="number"
            min={0}
            value={draftCustomers}
            onChange={(e) => handleCustomersChange(e.target.value)}
            onBlur={() => restoreIfEmpty(draftCustomers, setSelectedCustomers, setDraftCustomers)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
          />
        </label>

        {channelFields.map((channel) => (
          <label key={channel} className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-slate-600 dark:text-slate-300">{salesChannelLabels[channel]} (€)</span>
            <input
              type="number"
              min={0}
              value={draftSalesByChannel[channel]}
              onChange={(e) => handleSalesByChannelChange(channel, e.target.value)}
              onBlur={() =>
                restoreIfEmpty(
                  draftSalesByChannel[channel],
                  (num) => setSelectedSalesBreakdownField(channel, num),
                  (next) => setDraftSalesByChannel((prev) => ({ ...prev, [channel]: next })),
                )
              }
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
            />
          </label>
        ))}

        <div className="md:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="text-slate-500 dark:text-slate-400">Ventas totales del turno</p>
          <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">€ {selectedSales.toFixed(2)}</p>
        </div>

            <div className="md:col-span-6 flex justify-end">
              <button type="button" onClick={() => setCurrentStep(2)} className="btn-modern px-4 py-2.5 text-sm">
                Continuar a equipo y ajustes
              </button>
            </div>
          </form>
        </>
      ) : null}

      {currentStep === 2 ? (
      <>
      <div className="micro-lift mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/50 sm:p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Operadores del turno</h3>
          <button
            type="button"
            onClick={addSelectedOperator}
            className="btn-modern px-3 py-1.5 text-xs"
          >
            Agregar operador
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {selectedOperators.map((operator, index) => (
            <div key={`${operator.nombre}-${index}`} className="grid gap-2 md:grid-cols-[1.2fr_1fr_110px_120px_100px_auto]">
              <input
                value={operator.nombre}
                onChange={(event) => updateSelectedOperator(index, 'nombre', event.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
                placeholder="Nombre operador"
              />
              <select
                value={operator.rol}
                onChange={(event) => updateSelectedOperator(index, 'rol', event.target.value as OperatorRole)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
              >
                {(Object.keys(operatorRoleLabels) as OperatorRole[]).map((role) => (
                  <option key={role} value={role}>
                    {operatorRoleLabels[role]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={operator.horas}
                onChange={(event) => updateSelectedOperator(index, 'horas', Number(event.target.value) || 0)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
                placeholder="Horas"
              />
              <input
                type="number"
                min={0}
                value={operator.costoHora}
                onChange={(event) => updateSelectedOperator(index, 'costoHora', Number(event.target.value) || 0)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
                placeholder="€/hora"
              />
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={operator.esHoraExtra}
                  onChange={(event) => updateSelectedOperator(index, 'esHoraExtra', event.target.checked)}
                />
                Extra
              </label>
              <button
                type="button"
                onClick={() => {
                  const confirmed = window.confirm(`¿Eliminar al operador "${operator.nombre || 'Sin operador'}" de este turno?`)
                  if (!confirmed) return
                  removeSelectedOperator(index)
                }}
                className="btn-danger-soft rounded-xl px-3 py-2 text-xs"
              >
                Eliminar
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="micro-lift mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/50 sm:p-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Ajustes del turno (€)</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {(Object.keys(adjustmentLabels) as Array<keyof TurnAdjustments>).map((field) => (
            <label key={field} className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-slate-600 dark:text-slate-300">{adjustmentLabels[field]}</span>
              <input
                type="number"
                min={0}
                value={draftAdjustments[field]}
                onChange={(event) => handleAdjustmentChange(field, event.target.value)}
                onBlur={() =>
                  restoreIfEmpty(
                    draftAdjustments[field],
                    (num) => setSelectedAdjustmentField(field, num),
                    (next) => setDraftAdjustments((prev) => ({ ...prev, [field]: next })),
                  )
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
              />
            </label>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button type="button" onClick={() => setCurrentStep(1)} className="btn-modern-soft px-4 py-2 text-sm">
          Volver a ventas
        </button>
        <button type="button" onClick={() => setCurrentStep(3)} className="btn-modern px-4 py-2 text-sm">
          Continuar a revisión
        </button>
      </div>
      </>
      ) : null}

      {currentStep === 3 ? (
        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 dark:border-slate-700 dark:bg-slate-900/70">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Resumen de cierre</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Fecha</p>
                <p className="font-semibold text-slate-800 dark:text-slate-100">{fecha}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Turno</p>
                <p className="font-semibold text-slate-800 dark:text-slate-100">{selectedShift?.nombre || 'Sin turno'}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Ventas</p>
                <p className="font-semibold text-slate-800 dark:text-slate-100">€ {selectedSales.toFixed(2)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Utilidad estimada</p>
                <p className={`font-semibold ${summary.utilidadPeriodo >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                  € {summary.utilidadPeriodo.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {blockingIssues.length > 0 ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
              <p className="text-sm font-semibold text-rose-700 dark:text-rose-200">No se puede cerrar el turno todavía</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-rose-700 dark:text-rose-300">
                {blockingIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {advisoryAlerts.length > 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-200">Alertas de consistencia</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-700 dark:text-amber-300">
                {advisoryAlerts.map((alert) => (
                  <li key={alert}>{alert}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => setCurrentStep(2)} className="btn-modern-soft px-4 py-2 text-sm">
              Volver a ajustes
            </button>
            <button type="submit" disabled={blockingIssues.length > 0} className="btn-modern px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60">
              Confirmar y guardar cierre
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-5 overflow-auto rounded-2xl border border-slate-200 dark:border-slate-700">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
              <th className="px-3 py-2">Fecha</th>
              <th className="px-3 py-2">Modo</th>
              <th className="px-3 py-2">Operador</th>
              <th className="px-3 py-2">Turno</th>
              <th className="px-3 py-2">Horas</th>
              <th className="px-3 py-2">Ventas turno</th>
              <th className="px-3 py-2">Ingreso neto</th>
              <th className="px-3 py-2">Utilidad</th>
              <th className="px-3 py-2">Utilidad/h</th>
              <th className="px-3 py-2">Resultado</th>
              <th className="px-3 py-2">Acción</th>
            </tr>
          </thead>
          <tbody>
            {salesEntries.map((entry) => {
              const metrics = metricsFromEntry(config, entry)
              const resultTone =
                metrics.resultado === 'ganancia'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
                  : metrics.resultado === 'perdida'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200'

              return (
                <tr key={entry.id} className="border-b border-slate-100 text-slate-700 transition hover:bg-slate-50/80 hover:translate-x-[1px] last:border-0 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/50">
                  <td className="px-3 py-2">{entry.fecha}</td>
                  <td className="px-3 py-2">{entry.modo}</td>
                  <td className="px-3 py-2">{entry.operadorNombre}</td>
                  <td className="px-3 py-2">{entry.turnoNombre}</td>
                  <td className="px-3 py-2">{entry.horasOperadas}</td>
                  <td className="px-3 py-2 font-medium">€ {entry.ventaReal.toLocaleString('es-ES', { maximumFractionDigits: 2 })}</td>
                  <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-100">€ {metrics.ingresoNetoPeriodo.toFixed(2)}</td>
                  <td className={`px-3 py-2 font-semibold ${metrics.utilidadPeriodo >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    € {metrics.utilidadPeriodo.toFixed(2)}
                  </td>
                  <td className={`px-3 py-2 font-semibold ${metrics.utilidadHora >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    € {metrics.utilidadHora.toFixed(2)}
                  </td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${resultTone}`}>
                      {metrics.resultado}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      className="btn-danger-soft rounded-lg px-2 py-1 text-xs"
                      onClick={() => {
                        const confirmed = window.confirm(`¿Eliminar el registro de ${entry.fecha} (${entry.turnoNombre})?`)
                        if (!confirmed) return
                        removeSalesEntry(entry.id)
                      }}
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              )
            })}
            {salesEntries.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-3 py-6 text-center text-slate-400 dark:text-slate-500">
                  Sin registros todavía.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  )
}
