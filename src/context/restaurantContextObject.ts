import { createContext } from 'react'
import { RestaurantConfig, SalesEntry, ShiftTemplate } from '../types/restaurant'

export interface RestaurantContextValue {
  config: RestaurantConfig
  shiftTemplates: ShiftTemplate[]
  salesEntries: SalesEntry[]
  selectedHours: number
  selectedSales: number
  setSelectedHours: (value: number) => void
  setSelectedSales: (value: number) => void
  updateConfig: (section: keyof RestaurantConfig, field: string, value: number) => void
  addShiftTemplate: () => void
  updateShiftTemplate: (id: string, field: 'nombre' | 'horas', value: string | number) => void
  removeShiftTemplate: (id: string) => void
  addSalesEntry: (entry: Omit<SalesEntry, 'id'>) => void
  removeSalesEntry: (id: string) => void
  summary: {
    costoFijoHora: number
    costoVariableRate: number
    ventaMetaHora: number
    ventaMetaPeriodo: number
    brechaPeriodo: number
    eficienciaPct: number
  }
}

export const RestaurantContext = createContext<RestaurantContextValue | null>(null)
