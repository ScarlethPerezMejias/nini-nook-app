import { useState } from 'react'
import { exportData, importData, loadExamples, money, profileOf, resetAll, saveProfile, supabase, uid, useDb, type Account, type Worker } from '../store'
import { Card, Confirm, Empty, Field, Num, Page, Sheet, back } from '../ui'

const blankAcc = (): Account => ({ id: uid(), alias: '', holder: '', rut: '', bank: '', type: 'Cuenta RUT', number: '', email: '' })
const blankWorker = (): Worker => ({ id: uid(), name: '', role: '', share: 50, invest: 0 })

export default function Perfil() {
  const { list, status, pending } = useDb()
  const p = profileOf(list('profile'))
  const [acc, setAcc] = useState<Account | null>(null)
  const [wk, setWk] = useState<Worker | null>(null)
  const [reset, setReset] = useState(false)
  const [msg, setMsg] = useState('')
  const set = (k: Partial<typeof p>) => saveProfile({ ...p, ...k })
  const upsert = <T extends { id: string }>(arr: T[], x: T) => (arr.some((y) => y.id === x.id) ? arr.map((y) => (y.id === x.id ? x : y)) : [...arr, x])
  const text = (k: 'biz' | 'tagline' | 'phone' | 'instagram' | 'city', label: string, ph = '') =>
    <Field label={label}><input defaultValue={p[k]} placeholder={ph} onBlur={(e) => e.target.value !== p[k] && set({ [k]: e.target.value })} /></Field>
  const hasData = list('supply').length + list('product').length > 0

  return (
    <Page>
      <header className="ptitle">
        <button className="round" aria-label="Volver" onClick={() => back('/')}>‹</button>
        <h1>Perfil</h1><span />
      </header>
      <div className="center"><img className="avatar" src="/logo.png" alt="" /></div>
      <Card title="Negocio">
        {text('biz', 'Nombre del negocio')}{text('tagline', 'Descripción', 'Waffles personalizados')}
        {text('city', 'Ciudad / zona')}{text('phone', 'Teléfono / WhatsApp')}{text('instagram', 'Instagram')}
        <Field label="% de ganancia que se reinvierte" hint="El resto se reparte entre los trabajadores según su %"><PNum value={p.reinvest} max={100} onSave={(n) => set({ reinvest: n })} /></Field>
      </Card>

      <Card title="Trabajadores y socios">
        {!p.workers.length && <Empty>Agrega a quienes trabajan en el negocio.</Empty>}
        {p.workers.map((w) => (
          <button key={w.id} className="item flat" onClick={() => setWk(w)}><span><b>{w.name}</b><small>{w.role || 'Sin rol'} · {w.share}% de ganancias{w.invest ? ` · aportó ${money(w.invest)}` : ''}</small></span><span>›</span></button>
        ))}
        <button className="ghost" onClick={() => setWk(blankWorker())}>+ Agregar trabajador</button>
      </Card>

      <Card title="Cuentas para transferencias">
        {!p.accounts.length && <Empty>Guarda aquí tus datos bancarios: aparecerán al cobrar por transferencia.</Empty>}
        {p.accounts.map((a) => (
          <button key={a.id} className="item flat" onClick={() => setAcc(a)}><span><b>{a.alias}</b><small>{a.holder} · {a.bank} · {a.type} {a.number}</small></span><span>›</span></button>
        ))}
        <button className="ghost" onClick={() => setAcc(blankAcc())}>+ Agregar cuenta</button>
        <p className="tiny muted">Estos datos se guardan solo en tu teléfono{supabase ? ' y en tu base privada' : ''}.</p>
      </Card>

      <Card title="Datos y sincronización">
        <p className="muted small">{status}{supabase && pending > 0 ? `, ${pending} por subir` : ''}</p>
        <button className="ghost" onClick={exportData}>Descargar respaldo</button>
        <label className="ghost filebtn">Restaurar respaldo<input type="file" hidden accept="application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f).then(() => setMsg('Respaldo restaurado')).catch(() => setMsg('No se pudo leer el archivo')) }} /></label>
        {!hasData && <button className="ghost" onClick={() => { loadExamples(); setMsg('Ejemplos cargados') }}>Cargar datos de ejemplo</button>}
        {supabase && <button className="ghost" onClick={() => supabase!.auth.signOut()}>Cerrar sesión</button>}
        <button className="danger-ghost" onClick={() => setReset(true)}>Borrar todos los datos</button>
        {msg && <p className="good center" role="status">{msg}</p>}
      </Card>

      <Sheet open={!!wk} onClose={() => setWk(null)} title="Trabajador">
        {wk && (
          <form onSubmit={(e) => { e.preventDefault(); set({ workers: upsert(p.workers, wk) }); setWk(null) }}>
            <Field label="Nombre"><input value={wk.name} onChange={(e) => setWk({ ...wk, name: e.target.value })} required /></Field>
            <Field label="Rol"><input value={wk.role} placeholder="Cocina, caja, atención…" onChange={(e) => setWk({ ...wk, role: e.target.value })} /></Field>
            <Field label="% de las ganancias"><Num value={wk.share} onChange={(n) => setWk({ ...wk, share: Math.min(100, n) })} /></Field>
            <Field label="Aporte inicial"><Num value={wk.invest} onChange={(n) => setWk({ ...wk, invest: n })} /></Field>
            <button className="primary">Guardar</button>
            {p.workers.some((w) => w.id === wk.id) && <button type="button" className="danger-ghost" onClick={() => { set({ workers: p.workers.filter((w) => w.id !== wk.id) }); setWk(null) }}>Eliminar</button>}
          </form>
        )}
      </Sheet>
      <Sheet open={!!acc} onClose={() => setAcc(null)} title="Cuenta para transferir">
        {acc && (
          <form onSubmit={(e) => { e.preventDefault(); set({ accounts: upsert(p.accounts, acc) }); setAcc(null) }}>
            <Field label="Nombre corto (se ve al cobrar)"><input value={acc.alias} placeholder="Ej: Scarleta" onChange={(e) => setAcc({ ...acc, alias: e.target.value })} required /></Field>
            <Field label="Titular"><input value={acc.holder} onChange={(e) => setAcc({ ...acc, holder: e.target.value })} /></Field>
            <Field label="RUT"><input value={acc.rut} onChange={(e) => setAcc({ ...acc, rut: e.target.value })} /></Field>
            <Field label="Banco"><input value={acc.bank} placeholder="Banco Estado, Mercado Pago…" onChange={(e) => setAcc({ ...acc, bank: e.target.value })} /></Field>
            <Field label="Tipo de cuenta"><select value={acc.type} onChange={(e) => setAcc({ ...acc, type: e.target.value })}>{['Cuenta RUT', 'Cuenta vista', 'Cuenta corriente', 'Cuenta de ahorro', 'Tarjeta prepago'].map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Número de cuenta"><input inputMode="numeric" value={acc.number} onChange={(e) => setAcc({ ...acc, number: e.target.value })} /></Field>
            <Field label="Correo"><input type="email" value={acc.email} onChange={(e) => setAcc({ ...acc, email: e.target.value })} /></Field>
            <button className="primary">Guardar</button>
            {p.accounts.some((a) => a.id === acc.id) && <button type="button" className="danger-ghost" onClick={() => { set({ accounts: p.accounts.filter((a) => a.id !== acc.id) }); setAcc(null) }}>Eliminar</button>}
          </form>
        )}
      </Sheet>
      <Confirm open={reset} danger title="¿Borrar todo?" text="Se borran ventas, menús, insumos y perfil de este dispositivo (y de la nube si está activa). Descarga un respaldo antes." ok="Borrar todo" onOk={resetAll} onClose={() => setReset(false)} />
    </Page>
  )
}

function PNum({ value, onSave, max }: { value: number; onSave: (n: number) => void; max?: number }) {
  const [v, setV] = useState(value)
  return <Num value={v} onChange={(n) => setV(max ? Math.min(max, n) : n)} onBlur={() => v !== value && onSave(v)} />
}