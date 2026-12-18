import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, sync, useDb, profileOf } from './store'
import { Field, Sheet, go, useRoute } from './ui'
import Home from './screens/Home'
import { Iniciar, Vender, Detalle } from './screens/Dia'
import Ventas from './screens/Ventas'
import { Menus } from './screens/Menus'
import Insumos from './screens/Insumos'
import Compras from './screens/Compras'
import Finanzas from './screens/Finanzas'
import Perfil from './screens/Perfil'

const NAV = [
  { to: '/iniciar', label: 'Iniciar ventas', icon: '🧇' },
  { to: '/ventas', label: 'Ventas', icon: '📅' },
  { to: '/menus', label: 'Menús', icon: '📖' },
  { to: '/compras', label: 'Lista de compras', icon: '🛒' },
  { to: '/insumos', label: 'Insumos', icon: '📦' },
  { to: '/finanzas', label: 'Finanzas', icon: '💰' },
]

const ICONS = {
  inicio: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  insumos: 'M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10',
  ventas: 'M5 4h14l-1 11H6L5 4zm0 0L4 2H2M9 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z',
  compras: 'M4 6h16M4 6l1.5 13h13L20 6M9 6V4h6v2M9 11v4m6-4v4',
  finanzas: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  perfil: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9c0-3.5 3-6 7-6s7 2.5 7 6',
}
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <main className="login">
      <img src="/logo.png" alt="Logo de Nini Nook" />
      <form className="card" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true)
        const f = new FormData(e.currentTarget)
        const { error } = await supabase!.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) })
        setError(error ? 'No se pudo entrar. Revisa correo, contraseña y conexión.' : ''); setBusy(false)
      }}>
        <Field label="Correo"><input name="email" type="email" autoComplete="username" required /></Field>
        <Field label="Contraseña"><input name="password" type="password" autoComplete="current-password" required /></Field>
        {error && <p className="bad" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}

function Main() {
  const { parts, query } = useRoute()
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [menu, setMenu] = useState(false)
  const { status, pending, list } = useDb()
  const profile = profileOf(list('profile'))

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_, s) => { setSession(s); setTimeout(() => void sync()) })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => { setMenu(false); scrollTo(0, 0) }, [parts.join('/')])
  useEffect(() => { document.title = profile.biz || 'Nini Nook' }, [profile.biz])

  if (supabase && session === undefined) return null
  if (supabase && !session) return <Login />

  const [a, b, c] = parts
  let screen
  if (!a) screen = <Home />
  else if (a === 'iniciar') screen = <Iniciar />
  else if (a === 'vender') screen = <Vender id={b} />
  else if (a === 'detalle') screen = <Detalle id={b} fromHist={query.has('h')} />
  else if (a === 'ventas') screen = <Ventas />
  else if (a === 'menus') screen = <Menus id={b} edit={c === 'editar'} />
  else if (a === 'insumos') screen = <Insumos id={b} />
  else if (a === 'compras') screen = <Compras />
  else if (a === 'finanzas') screen = <Finanzas />
  else if (a === 'perfil') screen = <Perfil />
  else screen = <Home />

  const selling = a === 'vender'
  return (
    <div className="shell">
      <aside className="side">
        <a href="#/" className="brand"><img src="/logo.png" alt="" /><b>{profile.biz}</b></a>
        {NAV.map((n) => <a key={n.to} href={`#${n.to}`} aria-current={'/' + a === n.to ? 'page' : undefined}><span aria-hidden>{n.icon}</span>{n.label}</a>)}
        <a href="#/perfil" aria-current={a === 'perfil' ? 'page' : undefined}><span aria-hidden>🐾</span>Perfil</a>
        <small className="status">{status}{supabase && pending > 0 ? `, ${pending} por subir` : ''}</small>
      </aside>
      <div className="main">
        <header className="top">
          {a && a !== 'perfil' ? <a href="#/" aria-label="Inicio"><img src="/ferret.png" alt="Nini Nook" /></a> : <span />}
          <button className="burger" aria-label="Abrir menú" onClick={() => setMenu(true)}><i /><i /><i /></button>
        </header>
        <main>{screen}</main>
      </div>
      {!selling && (
        <nav className="tabbar" aria-label="Accesos rápidos">
          <a href="#/" aria-current={!a ? 'page' : undefined}><Icon d={ICONS.inicio} />Inicio</a>
          <a href="#/ventas" aria-current={a === 'ventas' ? 'page' : undefined}><Icon d={ICONS.ventas} />Ventas</a>
          <a href="#/compras" aria-current={a === 'compras' ? 'page' : undefined}><Icon d={ICONS.compras} />Compras</a>
          <button className="plus" aria-label="Abrir menú" onClick={() => setMenu(true)}>+</button>
          <a href="#/insumos" aria-current={a === 'insumos' ? 'page' : undefined}><Icon d={ICONS.insumos} />Insumos</a>
          <a href="#/finanzas" aria-current={a === 'finanzas' ? 'page' : undefined}><Icon d={ICONS.finanzas} />Finanzas</a>
          <a href="#/perfil" aria-current={a === 'perfil' ? 'page' : undefined}><Icon d={ICONS.perfil} />Perfil</a>
        </nav>
      )}
      <Sheet open={menu} onClose={() => setMenu(false)}>
        <nav className="bigmenu">
          <a href="#/" onClick={() => setMenu(false)}>Inicio</a>
          {NAV.map((n) => <a key={n.to} href={`#${n.to}`} onClick={() => setMenu(false)}>{n.label}</a>)}
          <a href="#/perfil">Perfil</a>
        </nav>
        <small className="status center">{status}{supabase && pending > 0 ? `, ${pending} por subir` : ''}</small>
      </Sheet>
    </div>
  )
}

/* Pantalla de carga: logo con círculo de puntos, como en el diseño */
function Splash() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show')
  useEffect(() => {
    const a = setTimeout(() => setPhase('fade'), 1600)
    const b = setTimeout(() => setPhase('gone'), 2000)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])
  if (phase === 'gone') return null
  return (
    <div className={`nn-splash ${phase}`} role="status" aria-label="Cargando Nini Nook">
      <style>{`
        .nn-splash{position:fixed;inset:0;z-index:100;background:#FDF6EC;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;transition:opacity .4s}
        .nn-splash.fade{opacity:0;pointer-events:none}
        .nn-splash img{width:min(62vw,280px);border-radius:50%;animation:nn-pop .7s ease-out both}
        .nn-dots{position:relative;width:44px;height:44px;animation:nn-spin 1.2s steps(8) infinite}
        .nn-dots i{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px;border-radius:50%;background:#A9826A;transform:rotate(calc(var(--n)*45deg)) translateY(-18px);opacity:calc(.25 + var(--n)*.1)}
        @keyframes nn-pop{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}
        @keyframes nn-spin{to{transform:rotate(360deg)}}
        @media (prefers-reduced-motion:reduce){.nn-splash img,.nn-dots{animation:none}}
      `}</style>
      <img src="/logo.png" alt="" />
      <div className="nn-dots" aria-hidden>{Array.from({ length: 8 }, (_, n) => <i key={n} style={{ '--n': n } as React.CSSProperties} />)}</div>
    </div>
  )
}

export default function App() {
  return <><Main /><Splash /></>
}