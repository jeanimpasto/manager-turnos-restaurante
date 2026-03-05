import { useRestaurant } from '../context/useRestaurant'

interface NumberInputProps {
  label: string
  value: number
  onChange: (value: number) => void
  suffix?: string
}

const NumberInput = ({ label, value, onChange, suffix }: NumberInputProps) => (
  <label className="flex flex-col gap-1 text-sm">
    <span className="font-medium text-slate-600">{label}</span>
    <div className="relative">
      <input
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-10 text-slate-900 transition focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70"
      />
      {suffix ? <span className="pointer-events-none absolute right-3 top-2.5 text-slate-400">{suffix}</span> : null}
    </div>
  </label>
)

export const ConfigurationForm = () => {
  const {
    config,
    shiftTemplates,
    updateConfig,
    addShiftTemplate,
    updateShiftTemplate,
    removeShiftTemplate,
  } = useRestaurant()

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight text-slate-900">Configuración de costos y operación</h2>
      <p className="mt-1 text-sm text-slate-500">Ajusta tus supuestos para recalcular el punto de equilibrio en tiempo real.</p>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 sm:p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Costos fijos mensuales (€)</h3>
          <NumberInput label="Alquiler" value={config.fixedCosts.alquiler} onChange={(v) => updateConfig('fixedCosts', 'alquiler', v)} />
          <NumberInput label="Nóminas" value={config.fixedCosts.nominas} onChange={(v) => updateConfig('fixedCosts', 'nominas', v)} />
          <NumberInput label="Servicios" value={config.fixedCosts.servicios} onChange={(v) => updateConfig('fixedCosts', 'servicios', v)} />
          <NumberInput label="Otros" value={config.fixedCosts.otros} onChange={(v) => updateConfig('fixedCosts', 'otros', v)} />
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 sm:p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Costos variables (%)</h3>
          <NumberInput label="Food Cost" value={config.variableCosts.foodCostPct} onChange={(v) => updateConfig('variableCosts', 'foodCostPct', v)} suffix="%" />
          <NumberInput label="Comisiones" value={config.variableCosts.comisionesPct} onChange={(v) => updateConfig('variableCosts', 'comisionesPct', v)} suffix="%" />
          <NumberInput label="Energía" value={config.variableCosts.energiaPct} onChange={(v) => updateConfig('variableCosts', 'energiaPct', v)} suffix="%" />
          <NumberInput label="Otros" value={config.variableCosts.otrosPct} onChange={(v) => updateConfig('variableCosts', 'otrosPct', v)} suffix="%" />
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 sm:p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Datos operativos</h3>
          <NumberInput label="Asientos" value={config.operationalData.asientos} onChange={(v) => updateConfig('operationalData', 'asientos', v)} />
          <NumberInput label="Ticket promedio" value={config.operationalData.ticketPromedio} onChange={(v) => updateConfig('operationalData', 'ticketPromedio', v)} suffix="€" />
          <NumberInput label="Horas apertura/día" value={config.operationalData.horasAperturaDia} onChange={(v) => updateConfig('operationalData', 'horasAperturaDia', v)} />
          <NumberInput label="Días operación/mes" value={config.operationalData.diasOperacionMes} onChange={(v) => updateConfig('operationalData', 'diasOperacionMes', v)} />
          <NumberInput label="Margen deseado" value={config.operationalData.margenBeneficioDeseadoPct} onChange={(v) => updateConfig('operationalData', 'margenBeneficioDeseadoPct', v)} suffix="%" />
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Parámetros de turnos</h3>
          <button
            type="button"
            onClick={addShiftTemplate}
            className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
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
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
                placeholder="Nombre del turno"
              />
              <input
                type="number"
                min={0}
                value={shift.horas}
                onChange={(event) => updateShiftTemplate(shift.id, 'horas', Number(event.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
                placeholder="Horas"
              />
              <button
                type="button"
                onClick={() => removeShiftTemplate(shift.id)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-rose-600 transition hover:border-rose-200"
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
