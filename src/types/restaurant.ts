export type PeriodMode = 'turno' | 'dia'

export interface FixedCosts {
  alquiler: number
  nominas: number
  servicios: number
  otros: number
}

export interface VariableCosts {
  foodCostPct: number
  comisionTarjetaPct: number
  comisionUberPct: number
  comisionGlovoPct: number
  energiaPct: number
  otrosPct: number
}

export interface SalesBreakdown {
  efectivo: number
  tarjeta: number
  uber: number
  glovo: number
}

export type OperatorRole = 'caja' | 'sala' | 'cocina' | 'encargado' | 'otro'

export interface OperatorShift {
  nombre: string
  rol: OperatorRole
  horas: number
  costoHora: number
  esHoraExtra: boolean
}

export interface TurnAdjustments {
  descuentos: number
  promociones: number
  devoluciones: number
  mermaCosto: number
  impuestosNoRecuperables: number
}

export interface OperationalData {
  asientos: number
  ticketPromedio: number
  horasAperturaDia: number
  diasOperacionMes: number
  margenBeneficioDeseadoPct: number
}

export interface ValidationRules {
  minTicketWarning: number
  maxTicketWarning: number
  maxOperatorHoursDeltaPct: number
  maxDominantChannelPct: number
  minSalesToRequireCustomers: number
}

export interface ShiftTemplate {
  id: string
  nombre: string
  horas: number
}

export interface RestaurantConfig {
  fixedCosts: FixedCosts
  variableCosts: VariableCosts
  operationalData: OperationalData
  validationRules: ValidationRules
}

export interface SalesEntry {
  id: string
  fecha: string
  modo: PeriodMode
  operadorNombre: string
  turnoId: string
  turnoNombre: string
  horasOperadas: number
  ventasTurno: SalesBreakdown
  ventaReal: number
  operators: OperatorShift[]
  adjustments: TurnAdjustments
  clientesAtendidos: number
}

export interface CalculatedMetrics {
  costoFijoHora: number
  costoVariableRate: number
  ventaMetaHora: number
  ventaMetaPeriodo: number
  costoFijoPeriodo: number
  comisionesPeriodo: number
  costoVariablePeriodo: number
  costoTotalPeriodo: number
  ingresoNetoPeriodo: number
  costoLaboralPeriodo: number
  costoAjustesPeriodo: number
  margenContribucionPeriodo: number
  utilidadPeriodo: number
  utilidadHora: number
  clientesPorHora: number
  ticketPromedioReal: number
  margenRealPct: number
  resultado: 'ganancia' | 'perdida' | 'equilibrio'
  brechaPeriodo: number
  eficienciaPct: number
}

export interface AuditLogEntry {
  id: string
  timestamp: string
  action: string
  detail: string
}
