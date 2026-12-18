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

export default function App() {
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

  const selling = !!a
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
          <a href="#/" aria-label="Inicio"><img src="/logo.png" alt="Nini Nook" /></a>
          <button className="burger" aria-label="Abrir menú" onClick={() => setMenu(true)}><i /><i /><i /></button>
        </header>
        <main>{screen}</main>
      </div>
      {!selling && <button className="fab" aria-label="Abrir menú" onClick={() => setMenu(true)}>+</button>}
      <Sheet open={menu} onClose={() => setMenu(false)}>
        <nav className="bigmenu">
          {NAV.map((n) => <a key={n.to} href={`#${n.to}`} onClick={() => setMenu(false)}>{n.label}</a>)}
          <a href="#/perfil">Perfil</a>
        </nav>
        <small className="status center">{status}{supabase && pending > 0 ? `, ${pending} por subir` : ''}</small>
      </Sheet>
    </div>
  )
}
