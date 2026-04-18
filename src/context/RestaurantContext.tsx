import {
  ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  calculatePeriodMetrics,
} from '../utils/calculations'
import {
  AuditLogEntry,
  OperatorShift,
  RestaurantConfig,
  SalesBreakdown,
  SalesEntry,
  ShiftTemplate,
  TurnAdjustments,
} from '../types/restaurant'
import { RestaurantContext, RestaurantContextValue } from './restaurantContextObject'

const STORAGE_SEGMENTS = {
  config: 'config',
  shifts: 'shifts',
  entries: 'entries',
  selectedHours: 'selected-hours',
  selectedSalesBreakdown: 'selected-sales-breakdown',
  selectedOperators: 'selected-operators',
  selectedAdjustments: 'selected-adjustments',
  selectedCustomers: 'selected-customers',
  auditLog: 'audit-log',
} as const

const buildStorageKeys = (profileId: string) => {
  const safeProfile = profileId.trim().toLowerCase() || 'default'
  const prefix = `restaurant-calculator:profile:${safeProfile}`
  return {
    config: `${prefix}:${STORAGE_SEGMENTS.config}`,
    shifts: `${prefix}:${STORAGE_SEGMENTS.shifts}`,
    entries: `${prefix}:${STORAGE_SEGMENTS.entries}`,
    selectedHours: `${prefix}:${STORAGE_SEGMENTS.selectedHours}`,
    selectedSalesBreakdown: `${prefix}:${STORAGE_SEGMENTS.selectedSalesBreakdown}`,
    selectedOperators: `${prefix}:${STORAGE_SEGMENTS.selectedOperators}`,
    selectedAdjustments: `${prefix}:${STORAGE_SEGMENTS.selectedAdjustments}`,
    selectedCustomers: `${prefix}:${STORAGE_SEGMENTS.selectedCustomers}`,
    auditLog: `${prefix}:${STORAGE_SEGMENTS.auditLog}`,
  }
}

const STORAGE_VERSION = 2
const MAX_AUDIT_LOG = 200

const defaultShiftTemplates: ShiftTemplate[] = [
  { id: 'turno-manana', nombre: 'Mañana', horas: 6 },
  { id: 'turno-comida', nombre: 'Comida', horas: 4 },
  { id: 'turno-cena', nombre: 'Cena', horas: 5 },
]

const defaultConfig: RestaurantConfig = {
  fixedCosts: {
    alquiler: 2500,
    nominas: 8500,
    servicios: 900,
    otros: 600,
  },
  variableCosts: {
    foodCostPct: 32,
    comisionTarjetaPct: 2,
    comisionUberPct: 18,
    comisionGlovoPct: 20,
    energiaPct: 3,
    otrosPct: 2,
  },
  operationalData: {
    asientos: 60,
    ticketPromedio: 22,
    horasAperturaDia: 12,
    diasOperacionMes: 30,
    margenBeneficioDeseadoPct: 12,
  },
  validationRules: {
    minTicketWarning: 3,
    maxTicketWarning: 200,
    maxOperatorHoursDeltaPct: 35,
    maxDominantChannelPct: 90,
    minSalesToRequireCustomers: 1,
  },
}

const defaultSalesBreakdown: SalesBreakdown = {
  efectivo: 0,
  tarjeta: 0,
  uber: 0,
  glovo: 0,
}

const defaultTurnAdjustments: TurnAdjustments = {
  descuentos: 0,
  promociones: 0,
  devoluciones: 0,
  mermaCosto: 0,
  impuestosNoRecuperables: 0,
}

const defaultOperatorShift: OperatorShift = {
  nombre: 'Sin operador',
  rol: 'otro',
  horas: 0,
  costoHora: 0,
  esHoraExtra: false,
}

const nonNegativeNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(0, parsed)
}

const sanitizeConfig = (parsed: Partial<RestaurantConfig> | null | undefined): RestaurantConfig => {
  return {
    fixedCosts: {
      alquiler: nonNegativeNumber(parsed?.fixedCosts?.alquiler, defaultConfig.fixedCosts.alquiler),
      nominas: nonNegativeNumber(parsed?.fixedCosts?.nominas, defaultConfig.fixedCosts.nominas),
      servicios: nonNegativeNumber(parsed?.fixedCosts?.servicios, defaultConfig.fixedCosts.servicios),
      otros: nonNegativeNumber(parsed?.fixedCosts?.otros, defaultConfig.fixedCosts.otros),
    },
    variableCosts: {
      foodCostPct: nonNegativeNumber(parsed?.variableCosts?.foodCostPct, defaultConfig.variableCosts.foodCostPct),
      comisionTarjetaPct: nonNegativeNumber(parsed?.variableCosts?.comisionTarjetaPct, defaultConfig.variableCosts.comisionTarjetaPct),
      comisionUberPct: nonNegativeNumber(parsed?.variableCosts?.comisionUberPct, defaultConfig.variableCosts.comisionUberPct),
      comisionGlovoPct: nonNegativeNumber(parsed?.variableCosts?.comisionGlovoPct, defaultConfig.variableCosts.comisionGlovoPct),
      energiaPct: nonNegativeNumber(parsed?.variableCosts?.energiaPct, defaultConfig.variableCosts.energiaPct),
      otrosPct: nonNegativeNumber(parsed?.variableCosts?.otrosPct, defaultConfig.variableCosts.otrosPct),
    },
    operationalData: {
      asientos: nonNegativeNumber(parsed?.operationalData?.asientos, defaultConfig.operationalData.asientos),
      ticketPromedio: nonNegativeNumber(parsed?.operationalData?.ticketPromedio, defaultConfig.operationalData.ticketPromedio),
      horasAperturaDia: nonNegativeNumber(parsed?.operationalData?.horasAperturaDia, defaultConfig.operationalData.horasAperturaDia),
      diasOperacionMes: nonNegativeNumber(parsed?.operationalData?.diasOperacionMes, defaultConfig.operationalData.diasOperacionMes),
      margenBeneficioDeseadoPct: nonNegativeNumber(
        parsed?.operationalData?.margenBeneficioDeseadoPct,
        defaultConfig.operationalData.margenBeneficioDeseadoPct,
      ),
    },
    validationRules: {
      minTicketWarning: nonNegativeNumber(parsed?.validationRules?.minTicketWarning, defaultConfig.validationRules.minTicketWarning),
      maxTicketWarning: nonNegativeNumber(parsed?.validationRules?.maxTicketWarning, defaultConfig.validationRules.maxTicketWarning),
      maxOperatorHoursDeltaPct: nonNegativeNumber(
        parsed?.validationRules?.maxOperatorHoursDeltaPct,
        defaultConfig.validationRules.maxOperatorHoursDeltaPct,
      ),
      maxDominantChannelPct: nonNegativeNumber(
        parsed?.validationRules?.maxDominantChannelPct,
        defaultConfig.validationRules.maxDominantChannelPct,
      ),
      minSalesToRequireCustomers: nonNegativeNumber(
        parsed?.validationRules?.minSalesToRequireCustomers,
        defaultConfig.validationRules.minSalesToRequireCustomers,
      ),
    },
  }
}

const sanitizeSalesBreakdown = (parsed: Partial<SalesBreakdown> | null | undefined): SalesBreakdown => {
  return {
    efectivo: nonNegativeNumber(parsed?.efectivo),
    tarjeta: nonNegativeNumber(parsed?.tarjeta),
    uber: nonNegativeNumber(parsed?.uber),
    glovo: nonNegativeNumber(parsed?.glovo),
  }
}

const sanitizeAdjustments = (parsed: Partial<TurnAdjustments> | null | undefined): TurnAdjustments => {
  return {
    descuentos: nonNegativeNumber(parsed?.descuentos),
    promociones: nonNegativeNumber(parsed?.promociones),
    devoluciones: nonNegativeNumber(parsed?.devoluciones),
    mermaCosto: nonNegativeNumber(parsed?.mermaCosto),
    impuestosNoRecuperables: nonNegativeNumber(parsed?.impuestosNoRecuperables),
  }
}

const sanitizeOperator = (parsed: Partial<OperatorShift> | null | undefined): OperatorShift => {
  return {
    nombre: parsed?.nombre || 'Sin operador',
    rol: parsed?.rol || 'otro',
    horas: nonNegativeNumber(parsed?.horas),
    costoHora: nonNegativeNumber(parsed?.costoHora),
    esHoraExtra: Boolean(parsed?.esHoraExtra),
  }
}

const sanitizeShiftTemplate = (parsed: Partial<ShiftTemplate> | null | undefined, fallbackName: string): ShiftTemplate => {
  return {
    id: parsed?.id || crypto.randomUUID(),
    nombre: parsed?.nombre || fallbackName,
    horas: nonNegativeNumber(parsed?.horas),
  }
}

type StorageKeys = ReturnType<typeof buildStorageKeys>

const loadAuditLog = (keys: StorageKeys): AuditLogEntry[] => {
  try {
    const raw = localStorage.getItem(keys.auditLog)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Partial<AuditLogEntry>[]
    if (!Array.isArray(parsed)) return []

    return parsed
      .filter((item) => typeof item.action === 'string' && typeof item.detail === 'string')
      .map((item) => ({
        id: item.id || crypto.randomUUID(),
        timestamp: item.timestamp || new Date().toISOString(),
        action: item.action || 'evento',
        detail: item.detail || '',
      }))
      .slice(0, MAX_AUDIT_LOG)
  } catch {
    return []
  }
}

const loadNumber = (key: string, fallback: number) => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

const loadConfig = (keys: StorageKeys): RestaurantConfig => {
  try {
    const raw = localStorage.getItem(keys.config)
    if (!raw) return defaultConfig
    const parsed = JSON.parse(raw) as RestaurantConfig
    return sanitizeConfig(parsed)
  } catch {
    return defaultConfig
  }
}

const loadSalesBreakdown = (keys: StorageKeys): SalesBreakdown => {
  try {
    const raw = localStorage.getItem(keys.selectedSalesBreakdown)
    if (!raw) return defaultSalesBreakdown
    const parsed = JSON.parse(raw) as Partial<SalesBreakdown>
    return sanitizeSalesBreakdown(parsed)
  } catch {
    return defaultSalesBreakdown
  }
}

const loadSelectedOperators = (keys: StorageKeys): OperatorShift[] => {
  try {
    const raw = localStorage.getItem(keys.selectedOperators)
    if (!raw) return [defaultOperatorShift]
    const parsed = JSON.parse(raw) as Partial<OperatorShift>[]
    if (!Array.isArray(parsed) || parsed.length === 0) return [defaultOperatorShift]

    return parsed.map((operator) => sanitizeOperator(operator))
  } catch {
    return [defaultOperatorShift]
  }
}

const loadSelectedAdjustments = (keys: StorageKeys): TurnAdjustments => {
  try {
    const raw = localStorage.getItem(keys.selectedAdjustments)
    if (!raw) return defaultTurnAdjustments
    const parsed = JSON.parse(raw) as Partial<TurnAdjustments>

    return sanitizeAdjustments(parsed)
  } catch {
    return defaultTurnAdjustments
  }
}

const loadEntries = (keys: StorageKeys): SalesEntry[] => {
  try {
    const raw = localStorage.getItem(keys.entries)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Array<Partial<SalesEntry> & {
      etiqueta?: string
      adjustments?: Partial<TurnAdjustments>
      operators?: Array<Partial<OperatorShift>>
      clientesAtendidos?: number
    }>
    if (!Array.isArray(parsed)) return []

    return parsed
      .filter((entry) => typeof entry.fecha === 'string')
      .map((entry) => ({
        id: entry.id ?? crypto.randomUUID(),
        fecha: entry.fecha!,
        modo: entry.modo === 'dia' ? 'dia' : 'turno',
        operadorNombre: entry.operadorNombre ?? 'Sin operador',
        turnoId: entry.turnoId ?? 'legacy',
        turnoNombre: entry.turnoNombre ?? entry.etiqueta ?? 'Turno',
        horasOperadas: nonNegativeNumber(entry.horasOperadas),
        ventasTurno: sanitizeSalesBreakdown(entry.ventasTurno),
        ventaReal: nonNegativeNumber(entry.ventaReal),
        operators:
          Array.isArray(entry.operators) && entry.operators.length > 0
            ? entry.operators.map((operator) => sanitizeOperator(operator))
            : [
                {
                  nombre: entry.operadorNombre ?? 'Sin operador',
                  rol: 'otro',
                  horas: nonNegativeNumber(entry.horasOperadas),
                  costoHora: 0,
                  esHoraExtra: false,
                },
              ],
        adjustments: sanitizeAdjustments(entry.adjustments),
        clientesAtendidos: nonNegativeNumber(entry.clientesAtendidos),
      }))
  } catch {
    return []
  }
}

const loadShiftTemplates = (keys: StorageKeys): ShiftTemplate[] => {
  try {
    const raw = localStorage.getItem(keys.shifts)
    if (!raw) return defaultShiftTemplates
    const parsed = JSON.parse(raw) as ShiftTemplate[]
    if (!Array.isArray(parsed) || parsed.length === 0) return defaultShiftTemplates

    return parsed.map((shift) => sanitizeShiftTemplate(shift, 'Turno'))
  } catch {
    return defaultShiftTemplates
  }
}

type PersistedSnapshot = {
  version: number
  exportedAt: string
  config: RestaurantConfig
  shiftTemplates: ShiftTemplate[]
  salesEntries: SalesEntry[]
  selectedHours: number
  selectedSalesBreakdown: SalesBreakdown
  selectedOperators: OperatorShift[]
  selectedAdjustments: TurnAdjustments
  selectedCustomers: number
  auditLog: AuditLogEntry[]
}

export const RestaurantProvider = ({ children, profileId = 'default' }: { children: ReactNode; profileId?: string }) => {
  const storageKeys = useMemo(() => buildStorageKeys(profileId), [profileId])

  const [config, setConfig] = useState<RestaurantConfig>(() => loadConfig(storageKeys))
  const [shiftTemplates, setShiftTemplates] = useState<ShiftTemplate[]>(() => loadShiftTemplates(storageKeys))
  const [salesEntries, setSalesEntries] = useState<SalesEntry[]>(() => loadEntries(storageKeys))
  const [selectedHours, setSelectedHoursState] = useState(() => loadNumber(storageKeys.selectedHours, 8))
  const [selectedSalesBreakdown, setSelectedSalesBreakdown] = useState<SalesBreakdown>(() => loadSalesBreakdown(storageKeys))
  const [selectedOperators, setSelectedOperators] = useState<OperatorShift[]>(() => loadSelectedOperators(storageKeys))
  const [selectedAdjustments, setSelectedAdjustments] = useState<TurnAdjustments>(() => loadSelectedAdjustments(storageKeys))
  const [selectedCustomers, setSelectedCustomersState] = useState(() => loadNumber(storageKeys.selectedCustomers, 0))
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(() => loadAuditLog(storageKeys))

  const appendAudit = (action: string, detail: string) => {
    setAuditLog((prev) => [
      {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        action,
        detail,
      },
      ...prev,
    ].slice(0, MAX_AUDIT_LOG))
  }

  const selectedSales = useMemo(
    () =>
      selectedSalesBreakdown.efectivo +
      selectedSalesBreakdown.tarjeta +
      selectedSalesBreakdown.uber +
      selectedSalesBreakdown.glovo,
    [selectedSalesBreakdown],
  )

  const setSelectedHours = (value: number) => {
    setSelectedHoursState(nonNegativeNumber(value))
  }

  const setSelectedCustomers = (value: number) => {
    setSelectedCustomersState(nonNegativeNumber(value))
  }

  const exportDataSnapshot = () => {
    const snapshot: PersistedSnapshot = {
      version: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      config: sanitizeConfig(config),
      shiftTemplates: shiftTemplates.map((shift) => sanitizeShiftTemplate(shift, 'Turno')),
      salesEntries: salesEntries.map((entry) => ({
        ...entry,
        horasOperadas: nonNegativeNumber(entry.horasOperadas),
        ventasTurno: sanitizeSalesBreakdown(entry.ventasTurno),
        ventaReal: nonNegativeNumber(entry.ventaReal),
        operators: entry.operators.map((operator) => sanitizeOperator(operator)),
        adjustments: sanitizeAdjustments(entry.adjustments),
        clientesAtendidos: nonNegativeNumber(entry.clientesAtendidos),
      })),
      selectedHours: nonNegativeNumber(selectedHours),
      selectedSalesBreakdown: sanitizeSalesBreakdown(selectedSalesBreakdown),
      selectedOperators: selectedOperators.map((operator) => sanitizeOperator(operator)),
      selectedAdjustments: sanitizeAdjustments(selectedAdjustments),
      selectedCustomers: nonNegativeNumber(selectedCustomers),
      auditLog,
    }
    appendAudit('snapshot.export', 'Se exportó respaldo del sistema.')
    return JSON.stringify(snapshot, null, 2)
  }

  const importDataSnapshot = (rawSnapshot: string) => {
    try {
      const parsed = JSON.parse(rawSnapshot) as Partial<PersistedSnapshot>

      const nextConfig = sanitizeConfig(parsed.config)
      const nextShiftTemplates = Array.isArray(parsed.shiftTemplates) && parsed.shiftTemplates.length > 0
        ? parsed.shiftTemplates.map((shift, index) => sanitizeShiftTemplate(shift, `Turno ${index + 1}`))
        : defaultShiftTemplates

      const nextEntries: SalesEntry[] = Array.isArray(parsed.salesEntries)
        ? parsed.salesEntries.map((entry) => ({
            id: entry.id || crypto.randomUUID(),
            fecha: entry.fecha || new Date().toISOString().slice(0, 10),
            modo: entry.modo === 'dia' ? 'dia' : 'turno',
            operadorNombre: entry.operadorNombre || 'Sin operador',
            turnoId: entry.turnoId || 'legacy',
            turnoNombre: entry.turnoNombre || 'Turno',
            horasOperadas: nonNegativeNumber(entry.horasOperadas),
            ventasTurno: sanitizeSalesBreakdown(entry.ventasTurno),
            ventaReal: nonNegativeNumber(entry.ventaReal),
            operators: Array.isArray(entry.operators) && entry.operators.length > 0
              ? entry.operators.map((operator) => sanitizeOperator(operator))
              : [defaultOperatorShift],
            adjustments: sanitizeAdjustments(entry.adjustments),
            clientesAtendidos: nonNegativeNumber(entry.clientesAtendidos),
          }))
        : []

      setConfig(nextConfig)
      setShiftTemplates(nextShiftTemplates)
      setSalesEntries(nextEntries)
      setSelectedHoursState(nonNegativeNumber(parsed.selectedHours, 8))
      setSelectedSalesBreakdown(sanitizeSalesBreakdown(parsed.selectedSalesBreakdown))
      setSelectedOperators(
        Array.isArray(parsed.selectedOperators) && parsed.selectedOperators.length > 0
          ? parsed.selectedOperators.map((operator) => sanitizeOperator(operator))
          : [defaultOperatorShift],
      )
      setSelectedAdjustments(sanitizeAdjustments(parsed.selectedAdjustments))
      setSelectedCustomersState(nonNegativeNumber(parsed.selectedCustomers))
      setAuditLog((prev) => [
        {
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          action: 'snapshot.import',
          detail: `Respaldo importado (v${parsed.version ?? 'legacy'}).`,
        },
        ...prev,
      ].slice(0, MAX_AUDIT_LOG))

      return { ok: true, message: 'Respaldo importado correctamente.' }
    } catch {
      return { ok: false, message: 'No se pudo importar el archivo: formato inválido.' }
    }
  }

  const resetAllData = () => {
    setConfig(defaultConfig)
    setShiftTemplates(defaultShiftTemplates)
    setSalesEntries([])
    setSelectedHoursState(8)
    setSelectedSalesBreakdown(defaultSalesBreakdown)
    setSelectedOperators([defaultOperatorShift])
    setSelectedAdjustments(defaultTurnAdjustments)
    setSelectedCustomersState(0)
    appendAudit('system.reset', 'Se restablecieron todos los datos del sistema.')
  }

  const clearAuditLog = () => {
    setAuditLog([])
  }

  const updateConfig = (section: keyof RestaurantConfig, field: string, value: number) => {
    const safeValue = nonNegativeNumber(value)
    setConfig((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: safeValue,
      },
    }))
    appendAudit('config.update', `${section}.${field} -> ${safeValue}`)
  }

  const addShiftTemplate = () => {
    setShiftTemplates((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        nombre: `Turno ${prev.length + 1}`,
        horas: 4,
      },
    ])
    appendAudit('shift.create', 'Se agregó un turno nuevo.')
  }

  const updateShiftTemplate = (id: string, field: 'nombre' | 'horas', value: string | number) => {
    setShiftTemplates((prev) =>
      prev.map((shift) => {
        if (shift.id !== id) return shift

        if (field === 'nombre') {
          return { ...shift, nombre: String(value) }
        }

        return { ...shift, horas: nonNegativeNumber(value) }
      }),
    )
    appendAudit('shift.update', `${id}.${field} actualizado.`)
  }

  const removeShiftTemplate = (id: string) => {
    setShiftTemplates((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((shift) => shift.id !== id)
    })
    appendAudit('shift.delete', `Se eliminó el turno ${id}.`)
  }

  const addSalesEntry = (entry: Omit<SalesEntry, 'id'>) => {
    const normalizedEntry: Omit<SalesEntry, 'id'> = {
      ...entry,
      horasOperadas: nonNegativeNumber(entry.horasOperadas),
      ventasTurno: sanitizeSalesBreakdown(entry.ventasTurno),
      ventaReal: nonNegativeNumber(entry.ventaReal),
      operators: entry.operators.map((operator) => sanitizeOperator(operator)),
      adjustments: sanitizeAdjustments(entry.adjustments),
      clientesAtendidos: nonNegativeNumber(entry.clientesAtendidos),
    }
    setSalesEntries((prev) => [{ ...normalizedEntry, id: crypto.randomUUID() }, ...prev].slice(0, 20))
    appendAudit('entry.create', `Registro guardado para ${normalizedEntry.turnoNombre} (${normalizedEntry.fecha}).`)
  }

  const setSelectedSalesBreakdownField = (field: keyof SalesBreakdown, value: number) => {
    setSelectedSalesBreakdown((prev) => ({
      ...prev,
      [field]: nonNegativeNumber(value),
    }))
  }

  const setSelectedAdjustmentField = (field: keyof TurnAdjustments, value: number) => {
    setSelectedAdjustments((prev) => ({
      ...prev,
      [field]: nonNegativeNumber(value),
    }))
  }

  const addSelectedOperator = () => {
    setSelectedOperators((prev) => [...prev, { ...defaultOperatorShift }])
  }

  const updateSelectedOperator = (index: number, field: keyof OperatorShift, value: string | number | boolean) => {
    setSelectedOperators((prev) =>
      prev.map((operator, operatorIndex) => {
        if (operatorIndex !== index) return operator
        const safeValue = field === 'horas' || field === 'costoHora'
          ? nonNegativeNumber(value)
          : value
        return {
          ...operator,
          [field]: safeValue,
        }
      }),
    )
  }

  const removeSelectedOperator = (index: number) => {
    setSelectedOperators((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((_, operatorIndex) => operatorIndex !== index)
    })
  }

  const removeSalesEntry = (id: string) => {
    setSalesEntries((prev) => prev.filter((entry) => entry.id !== id))
    appendAudit('entry.delete', `Se eliminó el registro ${id}.`)
  }

  const summary = useMemo(
    () => calculatePeriodMetrics(
      config,
      selectedHours,
      selectedSales,
      selectedSalesBreakdown,
      selectedOperators,
      selectedAdjustments,
      selectedCustomers,
    ),
    [config, selectedHours, selectedSales, selectedSalesBreakdown, selectedOperators, selectedAdjustments, selectedCustomers],
  )

  useEffect(() => {
    localStorage.setItem(storageKeys.config, JSON.stringify(config))
  }, [config, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.shifts, JSON.stringify(shiftTemplates))
  }, [shiftTemplates, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.entries, JSON.stringify(salesEntries))
  }, [salesEntries, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.selectedHours, String(selectedHours))
  }, [selectedHours, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.selectedSalesBreakdown, JSON.stringify(selectedSalesBreakdown))
  }, [selectedSalesBreakdown, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.selectedOperators, JSON.stringify(selectedOperators))
  }, [selectedOperators, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.selectedAdjustments, JSON.stringify(selectedAdjustments))
  }, [selectedAdjustments, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.selectedCustomers, String(selectedCustomers))
  }, [selectedCustomers, storageKeys])

  useEffect(() => {
    localStorage.setItem(storageKeys.auditLog, JSON.stringify(auditLog))
  }, [auditLog, storageKeys])

  const value: RestaurantContextValue = {
    config,
    shiftTemplates,
    salesEntries,
    selectedHours,
    selectedSalesBreakdown,
    selectedOperators,
    selectedAdjustments,
    selectedCustomers,
    auditLog,
    selectedSales,
    setSelectedHours,
    setSelectedSalesBreakdownField,
    setSelectedAdjustmentField,
    setSelectedCustomers,
    addSelectedOperator,
    updateSelectedOperator,
    removeSelectedOperator,
    updateConfig,
    addShiftTemplate,
    updateShiftTemplate,
    removeShiftTemplate,
    addSalesEntry,
    removeSalesEntry,
    exportDataSnapshot,
    importDataSnapshot,
    resetAllData,
    clearAuditLog,
    summary,
  }

  return <RestaurantContext.Provider value={value}>{children}</RestaurantContext.Provider>
}
