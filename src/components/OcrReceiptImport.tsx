import { ChangeEvent, useEffect, useMemo, useState } from 'react'
import Tesseract from 'tesseract.js'
import { SalesBreakdown } from '../types/restaurant'

type ParsedZData = {
  fecha?: string
  ventasTurno: Partial<SalesBreakdown>
  ventaTotal?: number
}

const normalizeText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const parseCurrency = (raw: string) => {
  const cleaned = raw.replace(/[^\d,.-]/g, '').trim()
  if (!cleaned) return null

  const hasComma = cleaned.includes(',')
  const hasDot = cleaned.includes('.')

  let normalized = cleaned

  if (hasComma && hasDot) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.')
  } else if (hasComma) {
    normalized = cleaned.replace(',', '.')
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? Math.max(0, parsed) : null
}

const detectDate = (text: string) => {
  const match = text.match(/(\d{2})[-/](\d{2})[-/](\d{2,4})/)
  if (!match) return undefined

  const [, day, month, year] = match
  const safeYear = year.length === 2 ? `20${year}` : year
  return `${safeYear}-${month}-${day}`
}

const extractAmountFromLine = (line: string) => {
  const matches = line.match(/-?\d+[\d.,]*/g)
  if (!matches || matches.length === 0) return null

  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const parsed = parseCurrency(matches[index])
    if (parsed !== null) return parsed
  }

  return null
}

const parseZText = (text: string): ParsedZData => {
  const normalizedLines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  const parsed: ParsedZData = {
    fecha: detectDate(text),
    ventasTurno: {},
  }

  normalizedLines.forEach((line) => {
    const normalized = normalizeText(line)
    const amount = extractAmountFromLine(line)
    if (amount === null) return

    if (/(efectivo|cash)/.test(normalized)) {
      parsed.ventasTurno.efectivo = amount
      return
    }

    if (/(tarjeta|visa|mastercard|debito|credito|card|pos)/.test(normalized)) {
      parsed.ventasTurno.tarjeta = amount
      return
    }

    if (/uber/.test(normalized)) {
      parsed.ventasTurno.uber = amount
      return
    }

    if (/glovo/.test(normalized)) {
      parsed.ventasTurno.glovo = amount
      return
    }

    if (/(total|total venta|ventas totales|importe total|neto)/.test(normalized)) {
      parsed.ventaTotal = amount
    }
  })

  return parsed
}

export const OcrReceiptImport = ({
  onApply,
}: {
  onApply: (data: ParsedZData) => void
}) => {
  const [isProcessing, setIsProcessing] = useState(false)
  const [rawText, setRawText] = useState('')
  const [parsedData, setParsedData] = useState<ParsedZData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const detectedEntries = useMemo(() => {
    if (!parsedData) return []

    return [
      ['Fecha', parsedData.fecha],
      ['Efectivo', parsedData.ventasTurno.efectivo],
      ['Tarjeta', parsedData.ventasTurno.tarjeta],
      ['Uber', parsedData.ventasTurno.uber],
      ['Glovo', parsedData.ventasTurno.glovo],
      ['Total detectado', parsedData.ventaTotal],
    ].filter(([, value]) => value !== undefined && value !== null)
  }, [parsedData])

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setIsProcessing(true)
    setError(null)
    setRawText('')
    setParsedData(null)
    setPreviewUrl((previous) => {
      if (previous) {
        URL.revokeObjectURL(previous)
      }
      return URL.createObjectURL(file)
    })

    try {
      const result = await Tesseract.recognize(file, 'spa+eng', {
        logger: () => undefined,
      })

      const text = result.data.text || ''
      setRawText(text)
      setParsedData(parseZText(text))
    } catch {
      setError('No se pudo procesar la imagen. Intenta con una foto más nítida.')
    } finally {
      setIsProcessing(false)
      event.target.value = ''
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">Importar cierre Z con OCR</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sube una foto o captura del cierre Z. El sistema intentará detectar fecha y ventas por canal para rellenar el formulario.
          </p>
        </div>

        <label className="btn-modern cursor-pointer px-4 py-2 text-sm">
          Seleccionar imagen
          <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
        </label>
      </div>

      {isProcessing ? (
        <div className="mt-4 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-3 text-sm text-cyan-700 dark:border-cyan-900/60 dark:bg-cyan-950/20 dark:text-cyan-200">
          Procesando imagen con OCR...
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {previewUrl || parsedData ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-[220px_1fr]">
          <div className="space-y-3">
            {previewUrl ? (
              <img src={previewUrl} alt="Vista previa del cierre Z" className="w-full rounded-xl border border-slate-200 object-cover shadow-sm dark:border-slate-700" />
            ) : null}

            {detectedEntries.length > 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                <p className="font-semibold text-slate-800 dark:text-slate-100">Datos detectados</p>
                <div className="mt-2 space-y-1">
                  {detectedEntries.map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{label}</span>
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        {typeof value === 'number' ? `€ ${value.toFixed(2)}` : value}
                      </span>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => parsedData && onApply(parsedData)} className="btn-modern mt-3 w-full px-3 py-2 text-xs">
                  Aplicar al formulario
                </button>
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Texto leído</p>
            <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
              {rawText || 'Todavía no hay texto procesado.'}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  )
}
