export type PeriodMode = 'turno' | 'dia'

export interface FixedCosts {
  alquiler: number
  nominas: number
  servicios: number
  otros: number
}

export interface VariableCosts {
  foodCostPct: number
  comisionesPct: number
  energiaPct: number
  otrosPct: number
}

export interface OperationalData {
  asientos: number
  ticketPromedio: number
  horasAperturaDia: number
  diasOperacionMes: number
  margenBeneficioDeseadoPct: number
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
}

export interface SalesEntry {
  id: string
  fecha: string
  modo: PeriodMode
  operadorNombre: string
  turnoId: string
  turnoNombre: string
  horasOperadas: number
  ventaReal: number
}

export interface CalculatedMetrics {
  costoFijoHora: number
  costoVariableRate: number
  ventaMetaHora: number
  ventaMetaPeriodo: number
  brechaPeriodo: number
  eficienciaPct: number
}
