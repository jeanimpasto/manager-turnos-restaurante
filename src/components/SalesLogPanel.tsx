import { FormEvent, useState } from 'react'
import { useRestaurant } from '../context/useRestaurant'
import { PeriodMode } from '../types/restaurant'

export const SalesLogPanel = () => {
  const {
    addSalesEntry,
    removeSalesEntry,
    salesEntries,
    shiftTemplates,
    selectedHours,
    selectedSales,
    setSelectedHours,
    setSelectedSales,
  } = useRestaurant()

  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10))
  const [modo, setModo] = useState<PeriodMode>('turno')
  const [operadorNombre, setOperadorNombre] = useState('')
  const [selectedShiftId, setSelectedShiftId] = useState(() => shiftTemplates[0]?.id ?? '')

  const selectedShift = shiftTemplates.find((shift) => shift.id === selectedShiftId)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!selectedShift) return

    addSalesEntry({
      fecha,
      modo,
      operadorNombre: operadorNombre || 'Sin operador',
      turnoId: selectedShift.id,
      turnoNombre: selectedShift.nombre,
      horasOperadas: selectedHours,
      ventaReal: selectedSales,
    })
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight text-slate-900">Registro de ventas (turno o día)</h2>
      <p className="mt-1 text-sm text-slate-500">Carga la venta real por operador y turno para comparar contra la meta.</p>
      <form className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 md:grid-cols-6 sm:p-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600">Fecha</span>
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600">Modo</span>
          <select
            value={modo}
            onChange={(e) => setModo(e.target.value as PeriodMode)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70"
          >
            <option value="turno">Turno</option>
            <option value="dia">Día</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600">Operador</span>
          <input
            value={operadorNombre}
            onChange={(e) => setOperadorNombre(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70"
            placeholder="Ej: Ana López"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600">Turno</span>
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
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70"
          >
            {shiftTemplates.map((shift) => (
              <option key={shift.id} value={shift.id}>
                {shift.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600">Horas</span>
          <input
            type="number"
            min={0}
            value={selectedHours}
            onChange={(e) => setSelectedHours(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600">Venta real (€)</span>
          <input
            type="number"
            min={0}
            value={selectedSales}
            onChange={(e) => setSelectedSales(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-200/70"
          />
        </label>

        <button type="submit" className="md:col-span-6 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800">
          Guardar registro
        </button>
      </form>

      <div className="mt-5 overflow-auto rounded-2xl border border-slate-200">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="px-3 py-2">Fecha</th>
              <th className="px-3 py-2">Modo</th>
              <th className="px-3 py-2">Operador</th>
              <th className="px-3 py-2">Turno</th>
              <th className="px-3 py-2">Horas</th>
              <th className="px-3 py-2">Venta real</th>
              <th className="px-3 py-2">Acción</th>
            </tr>
          </thead>
          <tbody>
            {salesEntries.map((entry) => (
              <tr key={entry.id} className="border-b border-slate-100 text-slate-700 transition hover:bg-slate-50/80 last:border-0">
                <td className="px-3 py-2">{entry.fecha}</td>
                <td className="px-3 py-2">{entry.modo}</td>
                <td className="px-3 py-2">{entry.operadorNombre}</td>
                <td className="px-3 py-2">{entry.turnoNombre}</td>
                <td className="px-3 py-2">{entry.horasOperadas}</td>
                <td className="px-3 py-2 font-medium">€ {entry.ventaReal.toLocaleString('es-ES', { maximumFractionDigits: 2 })}</td>
                <td className="px-3 py-2">
                  <button className="rounded-lg border border-rose-200 px-2 py-1 text-xs text-rose-600 transition hover:bg-rose-50" onClick={() => removeSalesEntry(entry.id)}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
            {salesEntries.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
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
