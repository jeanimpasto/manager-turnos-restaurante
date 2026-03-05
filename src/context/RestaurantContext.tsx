import {
  ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  calculatePeriodMetrics,
  getFixedCostPerHour,
  getTargetSalesPerHour,
  getVariableRate,
} from '../utils/calculations'
import { RestaurantConfig, SalesEntry, ShiftTemplate } from '../types/restaurant'
import { RestaurantContext, RestaurantContextValue } from './restaurantContextObject'

const STORAGE_KEYS = {
  config: 'restaurant-calculator:config',
  shifts: 'restaurant-calculator:shifts',
  entries: 'restaurant-calculator:entries',
  selectedHours: 'restaurant-calculator:selected-hours',
  selectedSales: 'restaurant-calculator:selected-sales',
} as const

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
    comisionesPct: 4,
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

const loadConfig = (): RestaurantConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.config)
    if (!raw) return defaultConfig
    const parsed = JSON.parse(raw) as RestaurantConfig
    return {
      fixedCosts: {
        ...defaultConfig.fixedCosts,
        ...parsed.fixedCosts,
      },
      variableCosts: {
        ...defaultConfig.variableCosts,
        ...parsed.variableCosts,
      },
      operationalData: {
        ...defaultConfig.operationalData,
        ...parsed.operationalData,
      },
    }
  } catch {
    return defaultConfig
  }
}

const loadEntries = (): SalesEntry[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.entries)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Array<Partial<SalesEntry> & { etiqueta?: string }>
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
        horasOperadas: Number.isFinite(entry.horasOperadas) ? Number(entry.horasOperadas) : 0,
        ventaReal: Number.isFinite(entry.ventaReal) ? Number(entry.ventaReal) : 0,
      }))
  } catch {
    return []
  }
}

const loadShiftTemplates = (): ShiftTemplate[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.shifts)
    if (!raw) return defaultShiftTemplates
    const parsed = JSON.parse(raw) as ShiftTemplate[]
    if (!Array.isArray(parsed) || parsed.length === 0) return defaultShiftTemplates

    return parsed.map((shift) => ({
      id: shift.id || crypto.randomUUID(),
      nombre: shift.nombre || 'Turno',
      horas: Number.isFinite(shift.horas) ? Number(shift.horas) : 0,
    }))
  } catch {
    return defaultShiftTemplates
  }
}

export const RestaurantProvider = ({ children }: { children: ReactNode }) => {
  const [config, setConfig] = useState<RestaurantConfig>(() => loadConfig())
  const [shiftTemplates, setShiftTemplates] = useState<ShiftTemplate[]>(() => loadShiftTemplates())
  const [salesEntries, setSalesEntries] = useState<SalesEntry[]>(() => loadEntries())
  const [selectedHours, setSelectedHours] = useState(() => loadNumber(STORAGE_KEYS.selectedHours, 8))
  const [selectedSales, setSelectedSales] = useState(() => loadNumber(STORAGE_KEYS.selectedSales, 0))

  const updateConfig = (section: keyof RestaurantConfig, field: string, value: number) => {
    setConfig((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }))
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
  }

  const updateShiftTemplate = (id: string, field: 'nombre' | 'horas', value: string | number) => {
    setShiftTemplates((prev) =>
      prev.map((shift) => {
        if (shift.id !== id) return shift

        if (field === 'nombre') {
          return { ...shift, nombre: String(value) }
        }

        return { ...shift, horas: Number(value) }
      }),
    )
  }

  const removeShiftTemplate = (id: string) => {
    setShiftTemplates((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((shift) => shift.id !== id)
    })
  }

  const addSalesEntry = (entry: Omit<SalesEntry, 'id'>) => {
    setSalesEntries((prev) => [{ ...entry, id: crypto.randomUUID() }, ...prev].slice(0, 20))
  }

  const removeSalesEntry = (id: string) => {
    setSalesEntries((prev) => prev.filter((entry) => entry.id !== id))
  }

  const summary = useMemo(
    () => calculatePeriodMetrics(config, selectedHours, selectedSales),
    [config, selectedHours, selectedSales],
  )

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config))
  }, [config])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.shifts, JSON.stringify(shiftTemplates))
  }, [shiftTemplates])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(salesEntries))
  }, [salesEntries])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.selectedHours, String(selectedHours))
  }, [selectedHours])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.selectedSales, String(selectedSales))
  }, [selectedSales])

  const value: RestaurantContextValue = {
    config,
    shiftTemplates,
    salesEntries,
    selectedHours,
    selectedSales,
    setSelectedHours,
    setSelectedSales,
    updateConfig,
    addShiftTemplate,
    updateShiftTemplate,
    removeShiftTemplate,
    addSalesEntry,
    removeSalesEntry,
    summary: {
      costoFijoHora: getFixedCostPerHour(config),
      costoVariableRate: getVariableRate(config),
      ventaMetaHora: getTargetSalesPerHour(config),
      ventaMetaPeriodo: summary.ventaMetaPeriodo,
      brechaPeriodo: summary.brechaPeriodo,
      eficienciaPct: summary.eficienciaPct,
    },
  }

  return <RestaurantContext.Provider value={value}>{children}</RestaurantContext.Provider>
}
