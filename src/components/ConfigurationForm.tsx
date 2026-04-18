import { useEffect, useState } from 'react'
import { useRestaurant } from '../context/useRestaurant'

interface NumberInputProps {
  label: string
  value: number
  onChange: (value: number) => void
  suffix?: string
  inputId?: string
}

const NumberInput = ({ label, value, onChange, suffix, inputId }: NumberInputProps) => {
  const [draftValue, setDraftValue] = useState(String(value))

  useEffect(() => {
    setDraftValue(String(value))
  }, [value])

  const handleChange = (rawValue: string) => {
    setDraftValue(rawValue)

    if (rawValue === '' || rawValue === '-' || rawValue === '.') {
      return
    }

    const parsed = Number(rawValue)
    if (Number.isFinite(parsed)) {
      onChange(parsed)
    }
  }

  const handleBlur = () => {
    if (draftValue === '' || draftValue === '-' || draftValue === '.') {
      onChange(0)
      setDraftValue('0')
    }
  }

  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <div className="relative">
        <input
          id={inputId}
          type="number"
          value={draftValue}
          onChange={(event) => handleChange(event.target.value)}
          onBlur={handleBlur}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-10 text-slate-900 transition focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
        />
        {suffix ? <span className="pointer-events-none absolute right-3 top-2.5 text-slate-400 dark:text-slate-500">{suffix}</span> : null}
      </div>
    </label>
  )
}

export const ConfigurationForm = () => {
  const {
    config,
    shiftTemplates,
    updateConfig,
    addShiftTemplate,
    updateShiftTemplate,
    removeShiftTemplate,
  } = useRestaurant()

  const handleShiftHoursChange = (shiftId: string, rawValue: string) => {
    if (rawValue === '' || rawValue === '-' || rawValue === '.') {
      return
    }

    const parsed = Number(rawValue)
    if (Number.isFinite(parsed)) {
      updateShiftTemplate(shiftId, 'horas', parsed)
    }
  }

  return (
    <section className="micro-lift rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Configuración de costos y operación</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Ajusta tus supuestos para recalcular el punto de equilibrio en tiempo real.</p>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="micro-lift space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/60 sm:p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Costos fijos mensuales (€)</h3>
          <NumberInput label="Alquiler" value={config.fixedCosts.alquiler} onChange={(v) => updateConfig('fixedCosts', 'alquiler', v)} />
          <NumberInput label="Nóminas" value={config.fixedCosts.nominas} onChange={(v) => updateConfig('fixedCosts', 'nominas', v)} />
          <NumberInput label="Servicios" value={config.fixedCosts.servicios} onChange={(v) => updateConfig('fixedCosts', 'servicios', v)} />
          <NumberInput label="Otros" value={config.fixedCosts.otros} onChange={(v) => updateConfig('fixedCosts', 'otros', v)} />
        </div>

        <div className="micro-lift space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/60 sm:p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Costos variables (%)</h3>
          <NumberInput label="Food Cost" value={config.variableCosts.foodCostPct} onChange={(v) => updateConfig('variableCosts', 'foodCostPct', v)} suffix="%" />
          <NumberInput
            label="Comisión tarjeta"
            value={config.variableCosts.comisionTarjetaPct}
            onChange={(v) => updateConfig('variableCosts', 'comisionTarjetaPct', v)}
            suffix="%"
          />
          <NumberInput
            label="Comisión Uber"
            value={config.variableCosts.comisionUberPct}
            onChange={(v) => updateConfig('variableCosts', 'comisionUberPct', v)}
            suffix="%"
          />
          <NumberInput
            label="Comisión Glovo"
            value={config.variableCosts.comisionGlovoPct}
            onChange={(v) => updateConfig('variableCosts', 'comisionGlovoPct', v)}
            suffix="%"
          />
          <NumberInput label="Energía" value={config.variableCosts.energiaPct} onChange={(v) => updateConfig('variableCosts', 'energiaPct', v)} suffix="%" />
          <NumberInput label="Otros" value={config.variableCosts.otrosPct} onChange={(v) => updateConfig('variableCosts', 'otrosPct', v)} suffix="%" />
        </div>

        <div className="micro-lift space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/60 sm:p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Datos operativos</h3>
          <NumberInput label="Asientos" value={config.operationalData.asientos} onChange={(v) => updateConfig('operationalData', 'asientos', v)} />
          <NumberInput label="Ticket promedio" value={config.operationalData.ticketPromedio} onChange={(v) => updateConfig('operationalData', 'ticketPromedio', v)} suffix="€" />
          <NumberInput label="Horas apertura/día" value={config.operationalData.horasAperturaDia} onChange={(v) => updateConfig('operationalData', 'horasAperturaDia', v)} />
          <NumberInput label="Días operación/mes" value={config.operationalData.diasOperacionMes} onChange={(v) => updateConfig('operationalData', 'diasOperacionMes', v)} />
          <NumberInput
            label="Margen deseado"
            value={config.operationalData.margenBeneficioDeseadoPct}
            onChange={(v) => updateConfig('operationalData', 'margenBeneficioDeseadoPct', v)}
            suffix="%"
            inputId="input-margen-objetivo"
          />
        </div>
      </div>

      <div className="micro-lift mt-4 space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/60 sm:p-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Reglas de validación del cierre</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Define umbrales para alertas y bloqueos inteligentes antes de guardar un turno.
        </p>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <NumberInput
            label="Ticket mínimo alerta"
            value={config.validationRules.minTicketWarning}
            onChange={(v) => updateConfig('validationRules', 'minTicketWarning', v)}
            suffix="€"
          />
          <NumberInput
            label="Ticket máximo alerta"
            value={config.validationRules.maxTicketWarning}
            onChange={(v) => updateConfig('validationRules', 'maxTicketWarning', v)}
            suffix="€"
          />
          <NumberInput
            label="Desvío horas máx"
            value={config.validationRules.maxOperatorHoursDeltaPct}
            onChange={(v) => updateConfig('validationRules', 'maxOperatorHoursDeltaPct', v)}
            suffix="%"
          />
          <NumberInput
            label="Dominancia canal máx"
            value={config.validationRules.maxDominantChannelPct}
            onChange={(v) => updateConfig('validationRules', 'maxDominantChannelPct', v)}
            suffix="%"
          />
          <NumberInput
            label="Ventas mín. exigir clientes"
            value={config.validationRules.minSalesToRequireCustomers}
            onChange={(v) => updateConfig('validationRules', 'minSalesToRequireCustomers', v)}
            suffix="€"
          />
        </div>
      </div>

      <div className="micro-lift mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/50 sm:p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Parámetros de turnos</h3>
          <button
            type="button"
            onClick={addShiftTemplate}
            className="btn-modern px-3 py-1.5 text-xs"
          >
            Agregar turno
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {shiftTemplates.map((shift) => (
            <div key={shift.id} className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
              <input
                value={shift.nombre}
                onChange={(event) => updateShiftTemplate(shift.id, 'nombre', event.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
                placeholder="Nombre del turno"
              />
              <input
                type="number"
                min={0}
                value={shift.horas}
                onChange={(event) => handleShiftHoursChange(shift.id, event.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700/60"
                placeholder="Horas"
              />
              <button
                type="button"
                onClick={() => {
                  const confirmed = window.confirm(`¿Eliminar el turno "${shift.nombre}"?`)
                  if (!confirmed) return
                  removeShiftTemplate(shift.id)
                }}
                className="btn-danger-soft rounded-xl px-3 py-2 text-xs"
              >
                Eliminar
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
