import {
  CalculatedMetrics,
  OperatorShift,
  RestaurantConfig,
  SalesBreakdown,
  SalesEntry,
  TurnAdjustments,
} from '../types/restaurant'

const safeNumber = (value: number) => (Number.isFinite(value) ? value : 0)

export const getFixedCostPerHour = (config: RestaurantConfig): number => {
  const totalFixedMonthly =
    safeNumber(config.fixedCosts.alquiler) +
    safeNumber(config.fixedCosts.nominas) +
    safeNumber(config.fixedCosts.servicios) +
    safeNumber(config.fixedCosts.otros)

  const monthlyHours =
    safeNumber(config.operationalData.horasAperturaDia) *
    safeNumber(config.operationalData.diasOperacionMes)

  if (monthlyHours <= 0) return 0
  return totalFixedMonthly / monthlyHours
}

export const getVariableRate = (config: RestaurantConfig): number => {
  const pctTotal =
    safeNumber(config.variableCosts.foodCostPct) +
    safeNumber(config.variableCosts.comisionTarjetaPct) +
    safeNumber(config.variableCosts.comisionUberPct) +
    safeNumber(config.variableCosts.comisionGlovoPct) +
    safeNumber(config.variableCosts.energiaPct) +
    safeNumber(config.variableCosts.otrosPct)

  return pctTotal / 100
}

const emptyBreakdown: SalesBreakdown = {
  efectivo: 0,
  tarjeta: 0,
  uber: 0,
  glovo: 0,
}

const emptyAdjustments: TurnAdjustments = {
  descuentos: 0,
  promociones: 0,
  devoluciones: 0,
  mermaCosto: 0,
  impuestosNoRecuperables: 0,
}

const getCommissionsAmount = (
  config: RestaurantConfig,
  salesBreakdown: SalesBreakdown,
): number => {
  return (
    safeNumber(salesBreakdown.tarjeta) * (safeNumber(config.variableCosts.comisionTarjetaPct) / 100) +
    safeNumber(salesBreakdown.uber) * (safeNumber(config.variableCosts.comisionUberPct) / 100) +
    safeNumber(salesBreakdown.glovo) * (safeNumber(config.variableCosts.comisionGlovoPct) / 100)
  )
}

export const getTargetSalesPerHour = (config: RestaurantConfig): number => {
  const fixedPerHour = getFixedCostPerHour(config)
  const variableRate = getVariableRate(config)
  const desiredMargin = safeNumber(config.operationalData.margenBeneficioDeseadoPct) / 100
  const denominator = 1 - variableRate - desiredMargin

  if (denominator <= 0) return 0
  return fixedPerHour / denominator
}

export const calculatePeriodMetrics = (
  config: RestaurantConfig,
  horasPeriodo: number,
  ventaReal: number,
  salesBreakdown: SalesBreakdown = emptyBreakdown,
  operators: OperatorShift[] = [],
  adjustments: TurnAdjustments = emptyAdjustments,
  clientesAtendidos = 0,
): CalculatedMetrics => {
  const fixedPerHour = getFixedCostPerHour(config)
  const targetPerHour = getTargetSalesPerHour(config)
  const safeHours = Math.max(0, safeNumber(horasPeriodo))
  const safeSales = Math.max(0, safeNumber(ventaReal))
  const targetPeriod = targetPerHour * safeHours
  const fixedPeriodCost = fixedPerHour * safeHours
  const baseVariableRate =
    (safeNumber(config.variableCosts.foodCostPct) +
      safeNumber(config.variableCosts.energiaPct) +
      safeNumber(config.variableCosts.otrosPct)) /
    100
  const commissionsPeriod = getCommissionsAmount(config, salesBreakdown)
  const baseVariablePeriodCost = safeSales * baseVariableRate
  const commercialAdjustments =
    safeNumber(adjustments.descuentos) +
    safeNumber(adjustments.promociones) +
    safeNumber(adjustments.devoluciones)
  const operationalAdjustments =
    safeNumber(adjustments.mermaCosto) +
    safeNumber(adjustments.impuestosNoRecuperables)
  const laborPeriodCost = operators.reduce((acc, operator) => {
    const multiplier = operator.esHoraExtra ? 1.5 : 1
    return acc + safeNumber(operator.horas) * safeNumber(operator.costoHora) * multiplier
  }, 0)
  const netIncomePeriod = safeSales - commissionsPeriod - commercialAdjustments
  const variablePeriodCost = baseVariablePeriodCost + commissionsPeriod + operationalAdjustments
  const totalPeriodCost =
    fixedPeriodCost +
    baseVariablePeriodCost +
    commissionsPeriod +
    laborPeriodCost +
    operationalAdjustments +
    commercialAdjustments
  const variableRate = safeSales > 0 ? variablePeriodCost / safeSales : 0
  const contributionMargin =
    netIncomePeriod - baseVariablePeriodCost - laborPeriodCost - operationalAdjustments
  const profit = safeSales - totalPeriodCost
  const margin = netIncomePeriod > 0 ? (profit / netIncomePeriod) * 100 : 0
  const gap = safeSales - targetPeriod
  const efficiency = targetPeriod > 0 ? (safeSales / targetPeriod) * 100 : 0
  const safeCustomers = Math.max(0, safeNumber(clientesAtendidos))
  const utilityPerHour = safeHours > 0 ? profit / safeHours : 0
  const customersPerHour = safeHours > 0 ? safeCustomers / safeHours : 0
  const realAverageTicket = safeCustomers > 0 ? netIncomePeriod / safeCustomers : 0

  let result: CalculatedMetrics['resultado'] = 'equilibrio'
  if (profit > 0.01) result = 'ganancia'
  if (profit < -0.01) result = 'perdida'

  return {
    costoFijoHora: fixedPerHour,
    costoVariableRate: variableRate,
    ventaMetaHora: targetPerHour,
    ventaMetaPeriodo: targetPeriod,
    costoFijoPeriodo: fixedPeriodCost,
    comisionesPeriodo: commissionsPeriod,
    costoVariablePeriodo: variablePeriodCost,
    costoTotalPeriodo: totalPeriodCost,
    ingresoNetoPeriodo: netIncomePeriod,
    costoLaboralPeriodo: laborPeriodCost,
    costoAjustesPeriodo: commercialAdjustments + operationalAdjustments,
    margenContribucionPeriodo: contributionMargin,
    utilidadPeriodo: profit,
    utilidadHora: utilityPerHour,
    clientesPorHora: customersPerHour,
    ticketPromedioReal: realAverageTicket,
    margenRealPct: margin,
    resultado: result,
    brechaPeriodo: gap,
    eficienciaPct: efficiency,
  }
}

export const metricsFromEntry = (config: RestaurantConfig, entry: SalesEntry): CalculatedMetrics => {
  return calculatePeriodMetrics(
    config,
    entry.horasOperadas,
    entry.ventaReal,
    entry.ventasTurno,
    entry.operators,
    entry.adjustments,
    entry.clientesAtendidos,
  )
}
