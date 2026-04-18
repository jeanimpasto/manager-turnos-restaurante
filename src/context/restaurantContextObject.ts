import { createContext } from 'react'
import {
  AuditLogEntry,
  CalculatedMetrics,
  OperatorShift,
  RestaurantConfig,
  SalesBreakdown,
  SalesEntry,
  ShiftTemplate,
  TurnAdjustments,
} from '../types/restaurant'

export interface RestaurantContextValue {
  config: RestaurantConfig
  shiftTemplates: ShiftTemplate[]
  salesEntries: SalesEntry[]
  selectedHours: number
  selectedSalesBreakdown: SalesBreakdown
  selectedOperators: OperatorShift[]
  selectedAdjustments: TurnAdjustments
  selectedCustomers: number
  auditLog: AuditLogEntry[]
  selectedSales: number
  setSelectedHours: (value: number) => void
  setSelectedSalesBreakdownField: (field: keyof SalesBreakdown, value: number) => void
  setSelectedAdjustmentField: (field: keyof TurnAdjustments, value: number) => void
  setSelectedCustomers: (value: number) => void
  addSelectedOperator: () => void
  updateSelectedOperator: (index: number, field: keyof OperatorShift, value: string | number | boolean) => void
  removeSelectedOperator: (index: number) => void
  updateConfig: (section: keyof RestaurantConfig, field: string, value: number) => void
  addShiftTemplate: () => void
  updateShiftTemplate: (id: string, field: 'nombre' | 'horas', value: string | number) => void
  removeShiftTemplate: (id: string) => void
  addSalesEntry: (entry: Omit<SalesEntry, 'id'>) => void
  removeSalesEntry: (id: string) => void
  exportDataSnapshot: () => string
  importDataSnapshot: (rawSnapshot: string) => { ok: boolean; message: string }
  resetAllData: () => void
  clearAuditLog: () => void
  summary: CalculatedMetrics
}

export const RestaurantContext = createContext<RestaurantContextValue | null>(null)
