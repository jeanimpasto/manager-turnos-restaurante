import { useEffect, useState } from 'react'
import { ConfigurationForm } from './components/ConfigurationForm'
import { Dashboard } from './components/Dashboard'
import { SalesLogPanel } from './components/SalesLogPanel'
import { RestaurantProvider } from './context/RestaurantContext'

const THEME_KEY = 'restaurant-calculator:theme'

function App() {
  const [isDark, setIsDark] = useState(() => {
    const savedTheme = localStorage.getItem(THEME_KEY)
    if (savedTheme) {
      return savedTheme === 'dark'
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light')
  }, [isDark])

  return (
    <RestaurantProvider>
      <main className="relative min-h-screen overflow-hidden bg-slate-100 px-3 py-4 transition-colors dark:bg-slate-950 sm:px-6 sm:py-8">
        <div className="pointer-events-none absolute -left-20 top-0 h-60 w-60 rounded-full bg-cyan-200/40 blur-3xl dark:bg-cyan-700/20" />
        <div className="pointer-events-none absolute right-0 top-20 h-72 w-72 rounded-full bg-indigo-200/30 blur-3xl dark:bg-indigo-800/20" />

        <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-5">
          <header className="rounded-3xl border border-slate-700/60 bg-slate-900/95 px-4 py-5 text-white shadow-lg sm:px-7 sm:py-7">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="inline-flex rounded-full border border-slate-600 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-slate-300">
                  Manager Turnos
                </p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">Calculadora de punto de equilibrio</h1>
                <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
                  Controla la eficiencia operativa por turno o día en tiempo real.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm">
                <span className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-slate-200">Punto de equilibrio</span>
                <span className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-slate-200">Margen objetivo</span>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              >
                {isDark ? 'Modo claro' : 'Modo oscuro'}
              </button>
            </div>
          </header>

          <Dashboard />
          <ConfigurationForm />
          <SalesLogPanel />
        </div>
      </main>
    </RestaurantProvider>
  )
}

export default App
