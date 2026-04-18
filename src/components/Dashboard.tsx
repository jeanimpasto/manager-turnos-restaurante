import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useRestaurant } from '../context/useRestaurant'
import { metricsFromEntry } from '../utils/calculations'
import { SalesBreakdown } from '../types/restaurant'
import {
  buildPrescriptiveRecommendations,
  detectIntelligentAnomalies,
  getQualityAssessment,
} from '../utils/intelligence'

type AlertItem = {
  id: string
  level: 'alto' | 'medio' | 'info'
  message: string
  action: string
}

const alertTone: Record<AlertItem['level'], string> = {
  alto: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200',
  medio: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200',
  info: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200',
}

const channelNames: Record<keyof SalesBreakdown, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  uber: 'Uber',
  glovo: 'Glovo',
}

const qualityTone = {
  alta: 'text-emerald-700 dark:text-emerald-300',
  media: 'text-amber-700 dark:text-amber-300',
  baja: 'text-rose-700 dark:text-rose-300',
}

const anomalyTone = {
  alta: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200',
  media: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200',
  info: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200',
}

const recommendationTone = {
  alta: 'border-rose-200/80 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/20',
  media: 'border-amber-200/80 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20',
  baja: 'border-sky-200/80 bg-sky-50/70 dark:border-sky-900/60 dark:bg-sky-950/20',
}

const MetricCard = ({
  title,
  value,
  tone = 'text-slate-900',
  cardTone = 'border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-900/80',
  elementId,
}: {
  title: string
  value: string
  tone?: string
  cardTone?: string
  elementId?: string
}) => (
  <div id={elementId} className={`micro-lift rounded-2xl border p-4 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-0.5 hover:shadow-md dark:ring-slate-800/70 ${cardTone}`}>
    <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</p>
    <p className={`mt-2 text-2xl font-semibold tracking-tight sm:text-3xl ${tone}`}>{value}</p>
  </div>
)

export const Dashboard = () => {
  const {
    config,
    salesEntries,
    shiftTemplates,
    summary,
    selectedHours,
    selectedSales,
    selectedSalesBreakdown,
    selectedOperators,
    selectedCustomers,
  } = useRestaurant()

  const totalOperatorHours = selectedOperators.reduce((acc, operator) => acc + Math.max(0, operator.horas), 0)

  const qualityAssessment = getQualityAssessment({
    config,
    selectedHours,
    selectedSales,
    selectedSalesBreakdown,
    selectedOperators,
    selectedCustomers,
  })

  const intelligentAnomalies = detectIntelligentAnomalies({
    config,
    salesEntries,
  })

  const prescriptiveRecommendations = buildPrescriptiveRecommendations({
    config,
    selectedSalesBreakdown,
    selectedCustomers,
    selectedHours,
    totalOperatorHours,
    ingresoNetoPeriodo: summary.ingresoNetoPeriodo,
    costoLaboralPeriodo: summary.costoLaboralPeriodo,
    comisionesPeriodo: summary.comisionesPeriodo,
    eficienciaPct: summary.eficienciaPct,
    brechaPeriodo: summary.brechaPeriodo,
    ticketPromedioReal: summary.ticketPromedioReal,
  })

  const chartData = [...salesEntries].reverse().map((entry) => {
    const metrics = metricsFromEntry(config, entry)
    return {
      periodo: `${entry.fecha.slice(5)} ${entry.turnoNombre}`,
      ventaReal: entry.ventaReal,
      ventaMeta: Number(metrics.ventaMetaPeriodo.toFixed(2)),
      eficiencia: Number(metrics.eficienciaPct.toFixed(2)),
    }
  })

  const latestEntries = salesEntries.slice(0, 8)
  const latestMetrics = latestEntries.map((entry) => ({ entry, metrics: metricsFromEntry(config, entry) }))
  const losingStreak = latestMetrics.slice(0, 3).every((item) => item.metrics.resultado === 'perdida')
  const avgRecentEfficiency =
    latestMetrics.length > 0
      ? latestMetrics.reduce((acc, item) => acc + item.metrics.eficienciaPct, 0) / latestMetrics.length
      : 0

  const commissionPressurePct = summary.ventaMetaPeriodo > 0
    ? (summary.comisionesPeriodo / Math.max(summary.ventaMetaPeriodo, 1)) * 100
    : 0

  const intelligentAlerts: AlertItem[] = []

  if (summary.resultado === 'perdida') {
    intelligentAlerts.push({
      id: 'loss-now',
      level: 'alto',
      message: `El turno activo está en pérdida (€ ${summary.utilidadPeriodo.toFixed(2)}).`,
      action: 'Revisar ticket promedio y ritmo de ventas por hora durante este turno.',
    })
  }

  if (summary.eficienciaPct < 90) {
    intelligentAlerts.push({
      id: 'efficiency-low',
      level: 'medio',
      message: `Eficiencia actual baja (${summary.eficienciaPct.toFixed(1)}%).`,
      action: 'Activar impulso comercial del turno para acercarse a la meta por hora.',
    })
  }

  if (commissionPressurePct > 12) {
    intelligentAlerts.push({
      id: 'commission-pressure',
      level: 'medio',
      message: `Comisiones con presión alta (${commissionPressurePct.toFixed(1)}% sobre meta del turno).`,
      action: 'Promover pago en efectivo/tarjeta según rentabilidad y revisar mix de plataformas.',
    })
  }

  if (losingStreak) {
    intelligentAlerts.push({
      id: 'losing-streak',
      level: 'alto',
      message: 'Se detecta racha de 3 turnos consecutivos con pérdida.',
      action: 'Ajustar dotación o estrategia de ventas en la franja horaria de esos turnos.',
    })
  }

  if (intelligentAlerts.length === 0) {
    intelligentAlerts.push({
      id: 'all-good',
      level: 'info',
      message: 'Operación estable: no hay alertas críticas en este momento.',
      action: 'Mantener el ritmo y revisar el cierre del turno para seguir optimizando.',
    })
  }

  const operatorStats = salesEntries.reduce<Record<string, {
    operator: string
    count: number
    sales: number
    profit: number
    efficiencySum: number
  }>>((acc, entry) => {
    const key = entry.operadorNombre || 'Sin operador'
    const metrics = metricsFromEntry(config, entry)

    if (!acc[key]) {
      acc[key] = {
        operator: key,
        count: 0,
        sales: 0,
        profit: 0,
        efficiencySum: 0,
      }
    }

    acc[key].count += 1
    acc[key].sales += entry.ventaReal
    acc[key].profit += metrics.utilidadPeriodo
    acc[key].efficiencySum += metrics.eficienciaPct

    return acc
  }, {})

  const operatorRanking = Object.values(operatorStats)
    .map((item) => ({
      ...item,
      avgEfficiency: item.count > 0 ? item.efficiencySum / item.count : 0,
    }))
    .sort((a, b) => b.avgEfficiency - a.avgEfficiency)

  const operatorChartData = operatorRanking.slice(0, 6).map((item) => ({
    operador: item.operator,
    eficiencia: Number(item.avgEfficiency.toFixed(1)),
    utilidad: Number(item.profit.toFixed(2)),
  }))

  const aggregateBreakdown = salesEntries.reduce<SalesBreakdown>(
    (acc, entry) => ({
      efectivo: acc.efectivo + entry.ventasTurno.efectivo,
      tarjeta: acc.tarjeta + entry.ventasTurno.tarjeta,
      uber: acc.uber + entry.ventasTurno.uber,
      glovo: acc.glovo + entry.ventasTurno.glovo,
    }),
    { efectivo: 0, tarjeta: 0, uber: 0, glovo: 0 },
  )

  const totalHistoricSales =
    aggregateBreakdown.efectivo +
    aggregateBreakdown.tarjeta +
    aggregateBreakdown.uber +
    aggregateBreakdown.glovo

  const breakdownWeights: SalesBreakdown = totalHistoricSales > 0
    ? {
        efectivo: aggregateBreakdown.efectivo / totalHistoricSales,
        tarjeta: aggregateBreakdown.tarjeta / totalHistoricSales,
        uber: aggregateBreakdown.uber / totalHistoricSales,
        glovo: aggregateBreakdown.glovo / totalHistoricSales,
      }
    : { efectivo: 0.25, tarjeta: 0.35, uber: 0.2, glovo: 0.2 }

  const averageSalesPerHourByShift = salesEntries.reduce<Record<string, { shiftName: string; totalSales: number; totalHours: number }>>(
    (acc, entry) => {
      if (!acc[entry.turnoId]) {
        acc[entry.turnoId] = {
          shiftName: entry.turnoNombre,
          totalSales: 0,
          totalHours: 0,
        }
      }

      acc[entry.turnoId].totalSales += entry.ventaReal
      acc[entry.turnoId].totalHours += Math.max(entry.horasOperadas, 0)
      return acc
    },
    {},
  )

  const globalAvgSalesPerHour = salesEntries.length > 0
    ? salesEntries.reduce((acc, entry) => acc + (entry.horasOperadas > 0 ? entry.ventaReal / entry.horasOperadas : 0), 0) /
      salesEntries.length
    : summary.ventaMetaHora

  const forecastByShift = shiftTemplates.map((shift) => {
    const observed = averageSalesPerHourByShift[shift.id]
    const avgPerHour = observed && observed.totalHours > 0
      ? observed.totalSales / observed.totalHours
      : globalAvgSalesPerHour
    const projectedSales = avgPerHour * shift.horas
    const projectedBreakdown: SalesBreakdown = {
      efectivo: projectedSales * breakdownWeights.efectivo,
      tarjeta: projectedSales * breakdownWeights.tarjeta,
      uber: projectedSales * breakdownWeights.uber,
      glovo: projectedSales * breakdownWeights.glovo,
    }
    const projectionMetrics = metricsFromEntry(config, {
      id: `projection-${shift.id}`,
      fecha: new Date().toISOString().slice(0, 10),
      modo: 'turno',
      operadorNombre: 'Proyección',
      turnoId: shift.id,
      turnoNombre: shift.nombre,
      horasOperadas: shift.horas,
      ventasTurno: projectedBreakdown,
      ventaReal: projectedSales,
      operators: [
        {
          nombre: 'Proyección',
          rol: 'otro',
          horas: shift.horas,
          costoHora: 0,
          esHoraExtra: false,
        },
      ],
      adjustments: {
        descuentos: 0,
        promociones: 0,
        devoluciones: 0,
        mermaCosto: 0,
        impuestosNoRecuperables: 0,
      },
      clientesAtendidos: 0,
    })

    return {
      turno: shift.nombre,
      horas: shift.horas,
      ventaProyectada: projectedSales,
      utilidadProyectada: projectionMetrics.utilidadPeriodo,
      resultado: projectionMetrics.resultado,
      meta: projectionMetrics.ventaMetaPeriodo,
    }
  })

  const projectionTwoWeeks = forecastByShift.map((item) => ({
    ...item,
    venta2Semanas: item.ventaProyectada * 14,
    utilidad2Semanas: item.utilidadProyectada * 14,
  }))

  const gapTone = summary.brechaPeriodo >= 0 ? 'text-emerald-600' : 'text-rose-600'
  const profitTone = summary.utilidadPeriodo >= 0 ? 'text-emerald-600' : 'text-rose-600'
  const resultTone =
    summary.resultado === 'ganancia'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
      : summary.resultado === 'perdida'
        ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200'
        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200'
  const resultMotionTone = summary.resultado === 'perdida' ? 'status-pulse' : ''
  const noData = chartData.length === 0

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Dashboard operativo</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Monitorea meta, brecha y resultado del turno activo.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          title="Costo fijo por hora"
          value={`€ ${summary.costoFijoHora.toFixed(2)}`}
          cardTone="border-cyan-200/70 bg-cyan-50/80 dark:border-cyan-900/60 dark:bg-cyan-950/30"
          tone="text-cyan-800 dark:text-cyan-100"
        />
        <MetricCard
          title="Meta de venta por hora"
          value={`€ ${summary.ventaMetaHora.toFixed(2)}`}
          cardTone="border-sky-200/70 bg-sky-50/80 dark:border-sky-900/60 dark:bg-sky-950/30"
          tone="text-sky-800 dark:text-sky-100"
          elementId="kpi-meta-venta-hora"
        />
        <MetricCard
          title="Meta de venta del turno"
          value={`€ ${summary.ventaMetaPeriodo.toFixed(2)}`}
          cardTone="border-violet-200/70 bg-violet-50/80 dark:border-violet-900/60 dark:bg-violet-950/30"
          tone="text-violet-800 dark:text-violet-100"
        />
        <MetricCard
          title="Brecha actual"
          value={`€ ${summary.brechaPeriodo.toFixed(2)}`}
          tone={gapTone}
          cardTone="border-fuchsia-200/70 bg-fuchsia-50/80 dark:border-fuchsia-900/60 dark:bg-fuchsia-950/30"
        />
        <MetricCard
          title="Utilidad del turno"
          value={`€ ${summary.utilidadPeriodo.toFixed(2)}`}
          tone={profitTone}
          cardTone="border-emerald-200/70 bg-emerald-50/80 dark:border-emerald-900/60 dark:bg-emerald-950/30"
        />
      </div>

      <div className="micro-lift rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Resultado del turno activo</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Costo total € {summary.costoTotalPeriodo.toFixed(2)} · Comisiones € {summary.comisionesPeriodo.toFixed(2)} · Margen real {summary.margenRealPct.toFixed(1)}%
            </p>
          </div>
          <span className={`${resultMotionTone} rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${resultTone}`}>
            {summary.resultado}
          </span>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Score de calidad del cierre</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Puntaje automático basado en completitud y consistencia operativa.</p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <p className={`text-4xl font-bold tracking-tight ${qualityTone[qualityAssessment.level]}`}>{qualityAssessment.score}</p>
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Nivel {qualityAssessment.level}</p>
          </div>
          <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {qualityAssessment.reasons.slice(0, 3).map((reason) => (
              <li key={reason}>• {reason}</li>
            ))}
          </ul>
        </div>

        <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5 xl:col-span-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Recomendaciones prescriptivas</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Sugerencias accionables con impacto económico estimado para el turno.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {prescriptiveRecommendations.slice(0, 4).map((recommendation) => (
              <div key={recommendation.id} className={`rounded-xl border p-3 ${recommendationTone[recommendation.priority]}`}>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{recommendation.title}</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{recommendation.action}</p>
                <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">Impacto estimado: € {recommendation.impactEstimate.toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Anomalías detectadas automáticamente</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Comparación de turnos recientes contra patrón histórico para detectar desvíos críticos.</p>
        <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {intelligentAnomalies.map((anomaly) => (
            <div key={anomaly.id} className={`rounded-xl border p-3 ${anomalyTone[anomaly.severity]}`}>
              <p className="text-sm font-semibold">{anomaly.title}</p>
              <p className="mt-1 text-xs">{anomaly.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Alertas inteligentes</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Analiza resultado actual, eficiencia reciente y presión por comisiones.</p>
          <div className="mt-3 space-y-2">
            {intelligentAlerts.map((alert) => (
              <div key={alert.id} className={`rounded-xl border p-3 ${alertTone[alert.level]}`}>
                <p className="text-sm font-semibold">{alert.message}</p>
                <p className="mt-1 text-xs">Acción sugerida: {alert.action}</p>
              </div>
            ))}
            {latestMetrics.length > 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Eficiencia promedio últimos turnos: {avgRecentEfficiency.toFixed(1)}%</p>
            ) : null}
          </div>
        </div>

        <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Mix de ventas histórico</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Base usada para repartir proyecciones y medir dependencia por canal.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {(Object.keys(aggregateBreakdown) as Array<keyof SalesBreakdown>).map((channel) => {
              const value = aggregateBreakdown[channel]
              const weight = totalHistoricSales > 0 ? (value / totalHistoricSales) * 100 : 0
              return (
                <div key={channel} className="micro-lift rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{channelNames[channel]}</p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">€ {value.toFixed(2)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{weight.toFixed(1)}%</p>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Eficiencia por operador</h3>
          {operatorChartData.length === 0 ? (
            <div className="mt-3 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400 dark:border-slate-700 dark:text-slate-500">
              Agrega turnos con operador para ver el ranking.
            </div>
          ) : (
            <div className="mt-3 h-64 rounded-2xl bg-slate-50 p-2 subtle-float dark:bg-slate-800/70">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={operatorChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="operador" hide={operatorChartData.length > 5} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="eficiencia" fill="#4f46e5" name="Eficiencia %" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Pronóstico simple (2 semanas)</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Proyección por turno usando ventas/hora históricas y mix de canales.</p>
          <div className="mt-3 overflow-auto rounded-2xl border border-slate-200 dark:border-slate-700">
            <table className="w-full min-w-[620px] text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                  <th className="px-3 py-2">Turno</th>
                  <th className="px-3 py-2">Horas</th>
                  <th className="px-3 py-2">Meta</th>
                  <th className="px-3 py-2">Venta proyectada</th>
                  <th className="px-3 py-2">Utilidad 2 semanas</th>
                </tr>
              </thead>
              <tbody>
                {projectionTwoWeeks.map((row) => {
                  const tone = row.utilidad2Semanas >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  return (
                    <tr key={row.turno} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                      <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-100">{row.turno}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{row.horas}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">€ {row.meta.toFixed(2)}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">€ {row.venta2Semanas.toFixed(2)}</td>
                      <td className={`px-3 py-2 font-semibold ${tone}`}>€ {row.utilidad2Semanas.toFixed(2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="micro-lift rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Venta real vs meta</h3>
          {noData ? (
            <div className="mt-3 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400 dark:border-slate-700 dark:text-slate-500">
              Agrega registros para visualizar este gráfico.
            </div>
          ) : (
            <div className="mt-3 h-64 rounded-2xl bg-slate-50 p-2 subtle-float dark:bg-slate-800/70">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="periodo" hide={chartData.length > 6} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="ventaReal" fill="#06b6d4" name="Venta real" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="ventaMeta" fill="#8b5cf6" name="Venta meta" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="micro-lift rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-sm ring-1 ring-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-slate-800/70 sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Eficiencia por registro (%)</h3>
          {noData ? (
            <div className="mt-3 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400 dark:border-slate-700 dark:text-slate-500">
              Sin datos de eficiencia todavía.
            </div>
          ) : (
            <div className="mt-3 h-64 rounded-2xl bg-slate-50 p-2 subtle-float dark:bg-slate-800/70">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="periodo" hide={chartData.length > 6} />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="eficiencia" stroke="#0ea5e9" strokeWidth={2.5} name="Eficiencia" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
