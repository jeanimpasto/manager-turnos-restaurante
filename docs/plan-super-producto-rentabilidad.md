# Plan técnico: Super producto de rentabilidad por turnos

## 1) Objetivo de producto
Pasar de una calculadora de punto de equilibrio a un sistema de decisión operativa que responda:
- ¿Este turno fue rentable de verdad?
- ¿Qué variable destruyó margen (canal, operador, horas, descuentos, merma)?
- ¿Qué ajuste concreto mejora utilidad en el próximo turno?

## 2) Gaps actuales del sistema
Hoy el sistema ya calcula bien una base financiera, pero faltan piezas clave para rentabilidad real:
- No existe costo laboral real por turno (solo prorrateo de costos mensuales).
- No se registran descuentos/promos/devoluciones por turno.
- No hay merma/desperdicio por turno.
- Se guarda un operador principal, pero no plantilla de operadores y horas por persona.
- El reparto de costos fijos es lineal por hora, sin ponderación por franja/demanda.

## 3) Modelo de datos propuesto

### 3.1 Nuevos tipos
Agregar en `src/types/restaurant.ts`:

- `OperatorShift`
  - `nombre: string`
  - `rol: 'caja' | 'sala' | 'cocina' | 'encargado' | 'otro'`
  - `horas: number`
  - `costoHora: number`
  - `esHoraExtra: boolean`

- `TurnAdjustments`
  - `descuentos: number`
  - `promociones: number`
  - `devoluciones: number`
  - `mermaCosto: number`
  - `impuestosNoRecuperables: number`

- `SalesEntry` (extensión)
  - `operators: OperatorShift[]`
  - `adjustments: TurnAdjustments`
  - `clientesAtendidos: number`

- `CalculatedMetrics` (extensión)
  - `ingresoNetoPeriodo: number`
  - `costoLaboralPeriodo: number`
  - `costoAjustesPeriodo: number`
  - `margenContribucionPeriodo: number`
  - `utilidadHora: number`
  - `clientesPorHora: number`
  - `ticketPromedioReal: number`

### 3.2 Configuración global adicional
En `RestaurantConfig` agregar:
- `allocationModel`
  - `modo: 'lineal' | 'ponderado'`
  - `factorFranjaPorTurno: Record<string, number>`
  - `factorDemandaPorTurno: Record<string, number>`

## 4) Hiperlógica financiera

### 4.1 Ingreso neto real
`IngresoNeto = VentaBruta - ComisionesCanales - Descuentos - Promociones - Devoluciones`

### 4.2 Costo variable total
`CostoVariable = FoodCost + Energia + OtrosVariables + MermaCosto + ImpuestosNoRecuperables`

### 4.3 Costo laboral por turno
`CostoLaboralTurno = Σ(horasOperador * costoHora * multiplicadorExtra)`

Donde:
- `multiplicadorExtra = 1.5` si `esHoraExtra = true`
- `multiplicadorExtra = 1` en caso contrario

### 4.4 Asignación de costos fijos

#### Modo lineal (actual mejorado)
`CostoFijoAsignado = CostoFijoHora * HorasTurno`

#### Modo ponderado (recomendado)
Peso de turno:
`Peso = HorasTurno * FactorFranja * FactorDemanda`

Asignación:
`CostoFijoAsignado = CostosFijosMes * (PesoTurno / ΣPesosMes)`

### 4.5 Utilidad y resultado
`UtilidadTurno = IngresoNeto - CostoVariable - CostoLaboralTurno - CostoFijoAsignado`

`MargenReal = UtilidadTurno / IngresoNeto`

`Resultado = 'ganancia' | 'equilibrio' | 'perdida'`

### 4.6 KPIs operativos de decisión
- `UtilidadHora = UtilidadTurno / HorasTurno`
- `ClientesHora = ClientesAtendidos / HorasTurno`
- `TicketPromedioReal = IngresoNeto / ClientesAtendidos`
- `PresionComisiones = ComisionesCanales / VentaBruta`
- `IndiceMerma = MermaCosto / VentaBruta`

## 5) Alertas inteligentes (v2)
Reglas simples + explicables:
- Si `UtilidadHora < 0`: alerta crítica con acción de dotación.
- Si `PresionComisiones > umbral`: sugerir cambio de mix de canal.
- Si `IndiceMerma` sube x% vs promedio 14 días: alerta de control de cocina.
- Si `TicketPromedioReal` cae y `ClientesHora` se mantiene: alerta de upselling.

## 6) UX propuesta (sin sobrecargar)

### 6.1 Carga de turno en 3 bloques
1. Ventas por canal (actual).
2. Operadores y horas (nuevo repeater simple).
3. Ajustes del turno (descuento/promo/devolución/merma).

### 6.2 Panel de resultado
- Resultado neto del turno.
- Top 3 factores que más impactaron utilidad.
- Recomendación accionable para próximo turno.

## 7) Plan de implementación en tu base actual

### Fase 1 (rápida, 1-2 días)
- Extender tipos y storage compatible con datos antiguos.
- Agregar costo laboral por turno.
- Agregar descuentos/promos/devoluciones/merma.
- Recalcular `summary` y tabla histórica con nueva utilidad neta.

### Fase 2 (2-4 días)
- Modelo de asignación de costos fijos ponderado.
- KPIs nuevos por turno y por operador.
- Alertas v2 en dashboard.

### Fase 3 (1 semana)
- Simulador “qué pasa si”.
- Forecast 14/30 días con sensibilidad por canal y personal.
- Recomendador de dotación por franja.

## 8) Criterios de éxito del producto
- Reducir turnos con utilidad negativa en al menos 15% en 6-8 semanas.
- Bajar presión de comisiones sobre ventas netas.
- Mejorar utilidad/hora por turno sin subir horas totales.

## 9) Próximo paso recomendado inmediato
Implementar Fase 1 ahora mismo en el código actual, manteniendo compatibilidad con localStorage existente y sin romper la UI actual.