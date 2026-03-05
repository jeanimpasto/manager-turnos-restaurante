import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useRestaurant } from '../context/useRestaurant'
import { metricsFromEntry } from '../utils/calculations'

const MetricCard = ({ title, value, tone = 'text-slate-900' }: { title: string; value: string; tone?: string }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
    <p className={`mt-2 text-2xl font-semibold tracking-tight sm:text-3xl ${tone}`}>{value}</p>
  </div>
)

export const Dashboard = () => {
  const { config, salesEntries, summary } = useRestaurant()

  const chartData = [...salesEntries].reverse().map((entry) => {
    const metrics = metricsFromEntry(config, entry)
    return {
      periodo: `${entry.fecha.slice(5)} ${entry.turnoNombre}`,
      ventaReal: entry.ventaReal,
      ventaMeta: Number(metrics.ventaMetaPeriodo.toFixed(2)),
      eficiencia: Number(metrics.eficienciaPct.toFixed(2)),
    }
  })

  const gapTone = summary.brechaPeriodo >= 0 ? 'text-emerald-600' : 'text-rose-600'
  const noData = chartData.length === 0

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Dashboard operativo</h2>
        <p className="text-sm text-slate-500">Monitorea meta de venta, brecha y eficiencia por período.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Costo fijo por hora" value={`€ ${summary.costoFijoHora.toFixed(2)}`} />
        <MetricCard title="Meta de venta por hora" value={`€ ${summary.ventaMetaHora.toFixed(2)}`} />
        <MetricCard title="Meta de venta del período" value={`€ ${summary.ventaMetaPeriodo.toFixed(2)}`} />
        <MetricCard title="Brecha actual" value={`€ ${summary.brechaPeriodo.toFixed(2)}`} tone={gapTone} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Venta real vs meta</h3>
          {noData ? (
            <div className="mt-3 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
              Agrega registros para visualizar este gráfico.
            </div>
          ) : (
            <div className="mt-3 h-64 rounded-2xl bg-slate-50 p-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="periodo" hide={chartData.length > 6} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="ventaReal" fill="#0f766e" name="Venta real" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="ventaMeta" fill="#94a3b8" name="Venta meta" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Eficiencia por registro (%)</h3>
          {noData ? (
            <div className="mt-3 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
              Sin datos de eficiencia todavía.
            </div>
          ) : (
            <div className="mt-3 h-64 rounded-2xl bg-slate-50 p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="periodo" hide={chartData.length > 6} />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="eficiencia" stroke="#0f172a" strokeWidth={2.5} name="Eficiencia" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
