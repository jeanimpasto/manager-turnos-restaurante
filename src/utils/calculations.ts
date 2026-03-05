import { CalculatedMetrics, RestaurantConfig, SalesEntry } from '../types/restaurant'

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
    safeNumber(config.variableCosts.comisionesPct) +
    safeNumber(config.variableCosts.energiaPct) +
    safeNumber(config.variableCosts.otrosPct)

  return pctTotal / 100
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
): CalculatedMetrics => {
  const fixedPerHour = getFixedCostPerHour(config)
  const variableRate = getVariableRate(config)
  const targetPerHour = getTargetSalesPerHour(config)
  const safeHours = Math.max(0, safeNumber(horasPeriodo))
  const targetPeriod = targetPerHour * safeHours
  const gap = safeNumber(ventaReal) - targetPeriod
  const efficiency = targetPeriod > 0 ? (safeNumber(ventaReal) / targetPeriod) * 100 : 0

  return {
    costoFijoHora: fixedPerHour,
    costoVariableRate: variableRate,
    ventaMetaHora: targetPerHour,
    ventaMetaPeriodo: targetPeriod,
    brechaPeriodo: gap,
    eficienciaPct: efficiency,
  }
}

export const metricsFromEntry = (config: RestaurantConfig, entry: SalesEntry): CalculatedMetrics => {
  return calculatePeriodMetrics(config, entry.horasOperadas, entry.ventaReal)
}
