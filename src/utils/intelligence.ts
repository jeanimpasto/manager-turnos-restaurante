import { OperatorShift, RestaurantConfig, SalesBreakdown, SalesEntry } from '../types/restaurant'
import { getVariableRate, metricsFromEntry } from './calculations'

export type QualityAssessment = {
  score: number
  level: 'alta' | 'media' | 'baja'
  reasons: string[]
}

export type IntelligentAnomaly = {
  id: string
  severity: 'alta' | 'media' | 'info'
  title: string
  detail: string
}

export type PrescriptiveRecommendation = {
  id: string
  priority: 'alta' | 'media' | 'baja'
  title: string
  action: string
  impactEstimate: number
}

const median = (values: number[]) => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2
  }
  return sorted[mid]
}

const sumBreakdown = (salesBreakdown: SalesBreakdown) =>
  salesBreakdown.efectivo + salesBreakdown.tarjeta + salesBreakdown.uber + salesBreakdown.glovo

const dominantChannel = (salesBreakdown: SalesBreakdown) => {
  const total = sumBreakdown(salesBreakdown)
  if (total <= 0) return null

  const channels: Array<{ key: keyof SalesBreakdown; share: number }> = [
    { key: 'efectivo', share: salesBreakdown.efectivo / total },
    { key: 'tarjeta', share: salesBreakdown.tarjeta / total },
    { key: 'uber', share: salesBreakdown.uber / total },
    { key: 'glovo', share: salesBreakdown.glovo / total },
  ]

  channels.sort((a, b) => b.share - a.share)
  return channels[0]
}

export const getQualityAssessment = ({
  config,
  selectedHours,
  selectedSales,
  selectedSalesBreakdown,
  selectedOperators,
  selectedCustomers,
}: {
  config: RestaurantConfig
  selectedHours: number
  selectedSales: number
  selectedSalesBreakdown: SalesBreakdown
  selectedOperators: OperatorShift[]
  selectedCustomers: number
}): QualityAssessment => {
  const reasons: string[] = []
  const rules = config.validationRules

  let score = 100

  if (selectedSales <= 0) {
    score -= 50
    reasons.push('Sin ventas registradas para el cierre actual.')
  }

  const hasOperatorHours = selectedOperators.some((operator) => operator.horas > 0)
  if (!hasOperatorHours) {
    score -= 20
    reasons.push('No hay operadores con horas trabajadas registradas.')
  }

  const totalOperatorHours = selectedOperators.reduce((acc, operator) => acc + Math.max(0, operator.horas), 0)
  if (selectedHours > 0 && totalOperatorHours > 0) {
    const deltaRatio = Math.abs(totalOperatorHours - selectedHours) / selectedHours
    const maxDelta = rules.maxOperatorHoursDeltaPct / 100
    if (maxDelta > 0 && deltaRatio > maxDelta) {
      score -= 20
      reasons.push(`Desvío de horas por encima del límite (${rules.maxOperatorHoursDeltaPct.toFixed(0)}%).`)
    }
  }

  if (selectedSales >= rules.minSalesToRequireCustomers && selectedCustomers <= 0) {
    score -= 25
    reasons.push('Ventas informadas sin clientes atendidos.')
  }

  if (selectedCustomers > 0) {
    const ticket = selectedSales / selectedCustomers
    if (rules.minTicketWarning > 0 && ticket < rules.minTicketWarning) {
      score -= 15
      reasons.push('Ticket promedio por debajo del mínimo esperado.')
    }
    if (rules.maxTicketWarning > 0 && ticket > rules.maxTicketWarning) {
      score -= 15
      reasons.push('Ticket promedio por encima del máximo esperado.')
    }
  }

  const dominant = dominantChannel(selectedSalesBreakdown)
  if (dominant && dominant.share * 100 > rules.maxDominantChannelPct) {
    score -= 20
    reasons.push(`Dependencia alta de ${dominant.key} sobre el umbral permitido.`)
  }

  score = Math.max(0, Math.min(100, score))

  let level: QualityAssessment['level'] = 'alta'
  if (score < 85) level = 'media'
  if (score < 60) level = 'baja'

  if (reasons.length === 0) {
    reasons.push('Cierre consistente con reglas y patrón esperado.')
  }

  return { score, level, reasons }
}

export const detectIntelligentAnomalies = ({
  config,
  salesEntries,
}: {
  config: RestaurantConfig
  salesEntries: SalesEntry[]
}): IntelligentAnomaly[] => {
  if (salesEntries.length < 4) {
    return [
      {
        id: 'anomaly-not-enough-data',
        severity: 'info',
        title: 'Sin base histórica suficiente',
        detail: 'Se requieren al menos 4 registros para detectar anomalías robustas.',
      },
    ]
  }

  const recent = salesEntries.slice(0, 8)
  const history = salesEntries.slice(3)

  const salesPerHourBaseline = median(
    history
      .filter((entry) => entry.horasOperadas > 0)
      .map((entry) => entry.ventaReal / entry.horasOperadas),
  )

  const ticketBaseline = median(
    history
      .filter((entry) => entry.clientesAtendidos > 0)
      .map((entry) => entry.ventaReal / entry.clientesAtendidos),
  )

  const marginBaseline = median(history.map((entry) => metricsFromEntry(config, entry).margenRealPct))

  const anomalies: IntelligentAnomaly[] = []

  recent.forEach((entry, index) => {
    const metrics = metricsFromEntry(config, entry)
    const salesPerHour = entry.horasOperadas > 0 ? entry.ventaReal / entry.horasOperadas : 0
    const ticket = entry.clientesAtendidos > 0 ? entry.ventaReal / entry.clientesAtendidos : 0

    if (salesPerHourBaseline > 0 && salesPerHour < salesPerHourBaseline * 0.65) {
      anomalies.push({
        id: `low-rhythm-${entry.id}`,
        severity: 'alta',
        title: 'Ritmo de ventas por hora anómalo',
        detail: `${entry.turnoNombre} ${entry.fecha}: € ${salesPerHour.toFixed(1)}/h vs base € ${salesPerHourBaseline.toFixed(1)}/h.`,
      })
    }

    if (ticketBaseline > 0 && ticket > 0 && ticket < ticketBaseline * 0.6) {
      anomalies.push({
        id: `ticket-drop-${entry.id}`,
        severity: 'media',
        title: 'Caída inusual de ticket promedio',
        detail: `${entry.turnoNombre} ${entry.fecha}: ticket € ${ticket.toFixed(2)} vs base € ${ticketBaseline.toFixed(2)}.`,
      })
    }

    if (marginBaseline !== 0 && metrics.margenRealPct < marginBaseline - 12) {
      anomalies.push({
        id: `margin-drop-${entry.id}`,
        severity: 'media',
        title: 'Margen real por debajo de patrón',
        detail: `${entry.turnoNombre} ${entry.fecha}: margen ${metrics.margenRealPct.toFixed(1)}% vs base ${marginBaseline.toFixed(1)}%.`,
      })
    }

    if (index === 0 && metrics.resultado === 'perdida') {
      anomalies.push({
        id: `active-loss-${entry.id}`,
        severity: 'alta',
        title: 'Último turno con pérdida',
        detail: `Se detecta pérdida actual de € ${metrics.utilidadPeriodo.toFixed(2)}; requiere acción operativa inmediata.`,
      })
    }
  })

  if (anomalies.length === 0) {
    anomalies.push({
      id: 'anomaly-none',
      severity: 'info',
      title: 'Sin anomalías críticas',
      detail: 'Los últimos turnos se mantienen dentro de rangos históricos esperados.',
    })
  }

  return anomalies.slice(0, 6)
}

export const buildPrescriptiveRecommendations = ({
  config,
  selectedSalesBreakdown,
  selectedCustomers,
  selectedHours,
  totalOperatorHours,
  ingresoNetoPeriodo,
  costoLaboralPeriodo,
  comisionesPeriodo,
  eficienciaPct,
  brechaPeriodo,
  ticketPromedioReal,
}: {
  config: RestaurantConfig
  selectedSalesBreakdown: SalesBreakdown
  selectedCustomers: number
  selectedHours: number
  totalOperatorHours: number
  ingresoNetoPeriodo: number
  costoLaboralPeriodo: number
  comisionesPeriodo: number
  eficienciaPct: number
  brechaPeriodo: number
  ticketPromedioReal: number
}): PrescriptiveRecommendation[] => {
  const recommendations: PrescriptiveRecommendation[] = []
  const variableRate = getVariableRate(config)
  const dominant = dominantChannel(selectedSalesBreakdown)

  if (dominant && (dominant.key === 'uber' || dominant.key === 'glovo') && dominant.share > 0.45) {
    const impact = comisionesPeriodo * 0.15
    recommendations.push({
      id: 'rebalance-channels',
      priority: 'alta',
      title: 'Reducir dependencia de canal de alta comisión',
      action: `Bajar ${dominant.key} ~10 p.p. con campañas de canal directo y upsell en local.`,
      impactEstimate: Math.max(0, impact),
    })
  }

  if (ingresoNetoPeriodo > 0 && costoLaboralPeriodo / ingresoNetoPeriodo > 0.35) {
    const avgHourCost = totalOperatorHours > 0 ? costoLaboralPeriodo / totalOperatorHours : (selectedHours > 0 ? costoLaboralPeriodo / selectedHours : 0)
    recommendations.push({
      id: 'optimize-labor',
      priority: 'alta',
      title: 'Optimizar coste laboral del turno',
      action: 'Reasignar 1 hora de baja demanda o reducir horas extra en la franja menos rentable.',
      impactEstimate: Math.max(0, avgHourCost),
    })
  }

  if (selectedCustomers > 0 && ticketPromedioReal > 0 && ticketPromedioReal < config.operationalData.ticketPromedio) {
    const targetLift = Math.min(config.operationalData.ticketPromedio - ticketPromedioReal, ticketPromedioReal * 0.12)
    const contributionFactor = Math.max(0.1, 1 - variableRate)
    recommendations.push({
      id: 'improve-ticket',
      priority: 'media',
      title: 'Impulsar ticket promedio con combos',
      action: 'Aplicar venta sugerida en caja/sala con combo de mayor margen.',
      impactEstimate: Math.max(0, selectedCustomers * targetLift * contributionFactor),
    })
  }

  if (eficienciaPct < 100 && brechaPeriodo < 0) {
    recommendations.push({
      id: 'close-gap',
      priority: 'media',
      title: 'Cerrar brecha de meta del turno',
      action: 'Activar campaña táctica de 90 minutos en productos de alta rotación.',
      impactEstimate: Math.max(0, Math.abs(brechaPeriodo) * 0.25),
    })
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: 'maintain-rhythm',
      priority: 'baja',
      title: 'Operación estable',
      action: 'Mantener plan actual y monitorear desviaciones cada 60 minutos.',
      impactEstimate: 0,
    })
  }

  return recommendations.sort((a, b) => b.impactEstimate - a.impactEstimate)
}
