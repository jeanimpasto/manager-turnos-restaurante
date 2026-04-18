import { FormEvent, Suspense, lazy, useEffect, useState } from 'react'
import { RestaurantProvider } from './context/RestaurantContext'

const Dashboard = lazy(() => import('./components/Dashboard').then((module) => ({ default: module.Dashboard })))
const ConfigurationForm = lazy(() => import('./components/ConfigurationForm').then((module) => ({ default: module.ConfigurationForm })))
const SalesLogPanel = lazy(() => import('./components/SalesLogPanel').then((module) => ({ default: module.SalesLogPanel })))
const DataGovernancePanel = lazy(() => import('./components/DataGovernancePanel').then((module) => ({ default: module.DataGovernancePanel })))

const THEME_KEY = 'restaurant-calculator:theme'
const ACCOUNTS_KEY = 'restaurant-calculator:accounts'
const SESSION_KEY = 'restaurant-calculator:active-user'
const HASH_ITERATIONS = 120000

type LocalAccount = {
  username: string
  passwordHash?: string
  passwordSalt?: string
  password?: string
  createdAt: string
}

const normalizeUsername = (value: string) => value.trim().toLowerCase()

const bytesToBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

const base64ToBytes = (encoded: string) => {
  const binary = atob(encoded)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

const derivePasswordHash = async (password: string, saltBase64?: string) => {
  const encoder = new TextEncoder()
  const passwordKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const saltBytes = saltBase64 ? base64ToBytes(saltBase64) : crypto.getRandomValues(new Uint8Array(16))

  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: saltBytes,
      iterations: HASH_ITERATIONS,
    },
    passwordKey,
    256,
  )

  const hashBytes = new Uint8Array(bits)
  return {
    salt: bytesToBase64(saltBytes),
    hash: bytesToBase64(hashBytes),
  }
}

const verifyPassword = async (password: string, account: LocalAccount) => {
  if (!account.passwordHash || !account.passwordSalt) {
    return false
  }

  const result = await derivePasswordHash(password, account.passwordSalt)
  return result.hash === account.passwordHash
}

const loadAccounts = (): LocalAccount[] => {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as LocalAccount[]
    if (!Array.isArray(parsed)) return []

    return parsed
      .filter((account) => {
        const hasUsername = typeof account?.username === 'string'
        const hasHashedPassword = typeof account?.passwordHash === 'string' && typeof account?.passwordSalt === 'string'
        const hasLegacyPassword = typeof account?.password === 'string'
        return hasUsername && (hasHashedPassword || hasLegacyPassword)
      })
      .map((account) => ({
        username: normalizeUsername(account.username),
        passwordHash: account.passwordHash,
        passwordSalt: account.passwordSalt,
        password: account.password,
        createdAt: account.createdAt || new Date().toISOString(),
      }))
  } catch {
    return []
  }
}

function App() {
  const scrollToElement = (id: string) => {
    const element = document.getElementById(id)
    if (!element) return

    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const [isDark, setIsDark] = useState(() => {
    const savedTheme = localStorage.getItem(THEME_KEY)
    if (savedTheme) {
      return savedTheme === 'dark'
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })
  const [accounts, setAccounts] = useState<LocalAccount[]>(() => loadAccounts())
  const [activeUser, setActiveUser] = useState<string | null>(() => {
    const stored = localStorage.getItem(SESSION_KEY)
    if (!stored) return null
    const normalized = normalizeUsername(stored)
    return normalized || null
  })
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authUsername, setAuthUsername] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [isAuthLoading, setIsAuthLoading] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light')
  }, [isDark])

  useEffect(() => {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts))
  }, [accounts])

  useEffect(() => {
    if (!activeUser) return
    const accountExists = accounts.some((account) => account.username === activeUser)
    if (!accountExists) {
      setActiveUser(null)
      setAuthError('La sesión ya no es válida. Inicia sesión nuevamente.')
    }
  }, [activeUser, accounts])

  useEffect(() => {
    if (activeUser) {
      localStorage.setItem(SESSION_KEY, activeUser)
      return
    }

    localStorage.removeItem(SESSION_KEY)
  }, [activeUser])

  const handleAuthSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const username = normalizeUsername(authUsername)
    const password = authPassword.trim()

    if (username.length < 3) {
      setAuthError('El usuario debe tener al menos 3 caracteres.')
      return
    }

    if (password.length < 4) {
      setAuthError('La clave debe tener al menos 4 caracteres.')
      return
    }

    setIsAuthLoading(true)

    if (authMode === 'register') {
      const exists = accounts.some((account) => account.username === username)
      if (exists) {
        setAuthError('Ese usuario ya existe. Inicia sesión con esa cuenta.')
        setIsAuthLoading(false)
        return
      }

      try {
        const secured = await derivePasswordHash(password)
        setAccounts((prev) => [
          ...prev,
          {
            username,
            passwordHash: secured.hash,
            passwordSalt: secured.salt,
            createdAt: new Date().toISOString(),
          },
        ])
        setActiveUser(username)
        setAuthError('')
        setAuthPassword('')
      } catch {
        setAuthError('No se pudo proteger la clave en este navegador.')
      } finally {
        setIsAuthLoading(false)
      }
      return
    }

    const account = accounts.find((candidate) => candidate.username === username)
    if (!account) {
      setAuthError('Usuario o clave inválidos.')
      setIsAuthLoading(false)
      return
    }

    try {
      const validHashed = await verifyPassword(password, account)
      const validLegacy = !validHashed && typeof account.password === 'string' && account.password === password
      if (!validHashed && !validLegacy) {
        setAuthError('Usuario o clave inválidos.')
        setIsAuthLoading(false)
        return
      }

      if (validLegacy) {
        const upgraded = await derivePasswordHash(password)
        setAccounts((prev) =>
          prev.map((candidate) => {
            if (candidate.username !== account.username) return candidate
            return {
              ...candidate,
              passwordHash: upgraded.hash,
              passwordSalt: upgraded.salt,
              password: undefined,
            }
          }),
        )
      }

      setActiveUser(account.username)
      setAuthError('')
      setAuthPassword('')
    } catch {
      setAuthError('No se pudo validar la clave en este navegador.')
    } finally {
      setIsAuthLoading(false)
    }
  }

  const handleLogout = () => {
    setActiveUser(null)
    setAuthPassword('')
    setAuthError('')
  }

  if (!activeUser) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-gradient-to-b from-slate-100 via-sky-50 to-indigo-100 px-3 py-4 transition-colors dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950 sm:px-6 sm:py-8">
        <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-cyan-400/30 blur-3xl dark:bg-cyan-500/30" />
        <div className="pointer-events-none absolute right-0 top-16 h-72 w-72 rounded-full bg-violet-400/25 blur-3xl dark:bg-violet-500/25" />

        <div className="relative mx-auto flex w-full max-w-md flex-col gap-4">
          <section className="rounded-3xl border border-white/10 bg-slate-900/80 px-5 py-5 text-white shadow-[0_18px_50px_rgba(2,6,23,0.45)] backdrop-blur-xl sm:px-7 sm:py-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="inline-flex rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-cyan-100">
                  Acceso por perfil
                </p>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Manager Turnos</h1>
                <p className="mt-2 text-sm text-slate-300">Cada usuario guarda su configuración y score por separado.</p>
                <p className="mt-1 text-xs text-cyan-200">Todas las cuentas operan como administrador.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                className="btn-modern-soft px-3 py-2 text-xs"
              >
                {isDark ? 'Claro' : 'Oscuro'}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/5 p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login')
                  setAuthError('')
                }}
                className={`rounded-xl px-3 py-2 text-sm font-medium transition ${authMode === 'login' ? 'bg-cyan-500/20 text-cyan-100' : 'text-slate-300 hover:bg-white/5'}`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setAuthError('')
                }}
                className={`rounded-xl px-3 py-2 text-sm font-medium transition ${authMode === 'register' ? 'bg-cyan-500/20 text-cyan-100' : 'text-slate-300 hover:bg-white/5'}`}
              >
                Crear cuenta
              </button>
            </div>

            <form className="mt-4 space-y-3" onSubmit={handleAuthSubmit}>
              <label className="grid gap-1 text-sm">
                <span className="text-slate-300">Usuario</span>
                <input
                  value={authUsername}
                  onChange={(event) => setAuthUsername(event.target.value)}
                  placeholder="ej: local-1"
                  disabled={isAuthLoading}
                  className="rounded-xl border border-white/15 bg-slate-950/40 px-3 py-2 text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400/70"
                />
              </label>

              <label className="grid gap-1 text-sm">
                <span className="text-slate-300">Clave</span>
                <input
                  type="password"
                  value={authPassword}
                  onChange={(event) => setAuthPassword(event.target.value)}
                  placeholder="mínimo 4 caracteres"
                  disabled={isAuthLoading}
                  className="rounded-xl border border-white/15 bg-slate-950/40 px-3 py-2 text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400/70"
                />
              </label>

              {authError ? <p className="text-sm text-rose-300">{authError}</p> : null}

              <p className="text-xs text-slate-400">Las claves se protegen localmente con hash y salt en este dispositivo.</p>

              <button type="submit" disabled={isAuthLoading} className="btn-modern w-full px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60">
                {isAuthLoading ? 'Validando...' : authMode === 'login' ? 'Entrar al perfil' : 'Crear perfil y entrar'}
              </button>
            </form>
          </section>
        </div>
      </main>
    )
  }

  return (
    <RestaurantProvider profileId={activeUser} key={activeUser}>
      <main className="relative min-h-screen overflow-hidden bg-gradient-to-b from-slate-100 via-sky-50 to-indigo-100 px-3 py-4 transition-colors dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950 sm:px-6 sm:py-8">
        <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-cyan-400/30 blur-3xl dark:bg-cyan-500/30" />
        <div className="pointer-events-none absolute right-0 top-16 h-72 w-72 rounded-full bg-violet-400/25 blur-3xl dark:bg-violet-500/25" />
        <div className="pointer-events-none absolute bottom-10 left-1/3 h-64 w-64 rounded-full bg-sky-300/25 blur-3xl dark:bg-sky-500/20" />

        <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-5">
          <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-slate-900/80 px-4 py-5 text-white shadow-[0_18px_50px_rgba(2,6,23,0.45)] backdrop-blur-xl sm:px-7 sm:py-6">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_32%),radial-gradient(circle_at_85%_25%,rgba(139,92,246,0.16),transparent_28%)]" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />

            <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="inline-flex rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-cyan-100">
                    Manager Turnos
                  </p>
                  <span className="inline-flex rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                    Tiempo real
                  </span>
                </div>

                <h1 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
                  Rentabilidad operativa por turno, clara y accionable.
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
                  Registra ventas, horas y operadores para detectar rápido si un turno gana, pierde o necesita intervención.
                </p>

                <div className="mt-5 flex flex-wrap gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => scrollToElement('kpi-meta-venta-hora')}
                    className="btn-modern px-4 py-2"
                  >
                    Ver punto de equilibrio
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToElement('input-margen-objetivo')}
                    className="btn-modern-soft px-4 py-2"
                  >
                    Ajustar margen objetivo
                  </button>
                </div>
              </div>

              <div className="relative flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md lg:mt-1">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">Panel operativo</p>
                    <p className="mt-1 text-lg font-semibold text-white">Control diario del restaurante</p>
                    <p className="mt-1 text-xs text-cyan-200">Perfil: {activeUser}</p>
                    <p className="text-[11px] text-slate-300">Rol: Administrador</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsDark((prev) => !prev)}
                      className="btn-modern-soft px-3 py-2 text-xs"
                    >
                      {isDark ? 'Claro' : 'Oscuro'}
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="btn-danger-soft px-3 py-2 text-xs"
                    >
                      Salir
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3 py-3">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Enfoque</p>
                    <p className="mt-1 text-sm font-semibold text-white">Turnos</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3 py-3">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Modo</p>
                    <p className="mt-1 text-sm font-semibold text-cyan-300">Live</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3 py-3">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Vista</p>
                    <p className="mt-1 text-sm font-semibold text-violet-300">Dashboard</p>
                  </div>
                </div>
              </div>
            </div>
          </header>

          <Suspense fallback={<section className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">Cargando dashboard...</section>}>
            <Dashboard />
          </Suspense>

          <Suspense fallback={<section className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">Cargando configuración...</section>}>
            <ConfigurationForm />
          </Suspense>

          <Suspense fallback={<section className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">Cargando panel de registros...</section>}>
            <SalesLogPanel />
          </Suspense>

          <Suspense fallback={<section className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">Cargando gobierno de datos...</section>}>
            <DataGovernancePanel />
          </Suspense>
        </div>
      </main>
    </RestaurantProvider>
  )
}

export default App
