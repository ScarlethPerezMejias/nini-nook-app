import { useState } from 'react'
import { exportData, importData, lastBackup, loadExamples, money, profileOf, resetAll, saveProfile, supabase, uid, useDb, type Account, type Worker } from '../store'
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
  const phones = p.phones ?? (p.phone ? [p.phone] : [])
  const [editBiz, setEditBiz] = useState(false)
  const [editWk, setEditWk] = useState(false)
  const [editAcc, setEditAcc] = useState(false)
  const hasData = list('supply').length + list('product').length > 0

  return (
    <Page>
      <header className="ptitle">
        <button className="round" aria-label="Volver" onClick={() => back('/')}>‹</button>
        <h1>Perfil</h1><span />
      </header>
      <div className="center"><img className="avatar" src="/logo.png" alt="" /></div>
      <Card>
        <Head title="Negocio" action="Editar" onClick={() => setEditBiz(true)} />
        <Info label="Nombre del negocio" value={p.biz} />
        <Info label="Descripción" value={p.tagline} />
        <Info label="Ciudad / zona" value={p.city} />
        <Info label="Instagram" value={p.instagram} />
        {phones.length ? phones.map((t, i) => <Info key={i} label={phones.length > 1 ? `Teléfono ${i + 1}` : 'Teléfono / WhatsApp'} value={t} />) : <Info label="Teléfono / WhatsApp" value="" />}
      </Card>

      <Card>
        <Head title="Trabajadores y socios" action={editWk ? 'Listo' : 'Editar'} onClick={() => setEditWk(!editWk)} />
        {!p.workers.length && <Empty>Sin trabajadores.</Empty>}
        {p.workers.map((w) => (
          <div key={w.id} className="item flat"><span><b>{w.name}</b><small>{w.role || 'Sin rol'} · {w.share}% de ganancias{w.invest ? ` · aportó ${money(w.invest)}` : ''}</small></span>{editWk && <PencilBtn label={`Editar ${w.name}`} onClick={() => setWk(w)} />}</div>
        ))}
        {editWk && <button className="ghost" onClick={() => setWk(blankWorker())}>+ Agregar trabajador</button>}
      </Card>

      <Card>
        <Head title="Cuentas para transferencias" action={editAcc ? 'Listo' : 'Editar'} onClick={() => setEditAcc(!editAcc)} />
        {!p.accounts.length && <Empty>Sin cuentas.</Empty>}
        {p.accounts.map((a) => (
          <div key={a.id} className="item flat"><span><b>{a.alias}</b><small>{a.holder} · {a.bank} · {a.type} {a.number}</small></span>{editAcc && <PencilBtn label={`Editar ${a.alias}`} onClick={() => setAcc(a)} />}</div>
        ))}
        {editAcc && <button className="ghost" onClick={() => setAcc(blankAcc())}>+ Agregar cuenta</button>}
      </Card>

      <Card title="Datos y sincronización">
        {supabase && <p className="muted small">{status}{pending > 0 ? `, ${pending} por subir` : ''}</p>}
        <Info label="Último respaldo" value={lastBackup() ? new Date(lastBackup()).toLocaleDateString('es-CL') : 'Nunca'} />
        <button className="ghost" onClick={() => { exportData(); setMsg('Respaldo descargado') }}>Descargar respaldo</button>
        <label className="ghost filebtn">Restaurar respaldo<input type="file" hidden accept="application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f).then(() => setMsg('Respaldo restaurado')).catch(() => setMsg('No se pudo leer el archivo')) }} /></label>
        {!hasData && <button className="ghost" onClick={() => { loadExamples(); setMsg('Ejemplos cargados') }}>Cargar datos de ejemplo</button>}
        {supabase && <button className="ghost" onClick={() => supabase!.auth.signOut()}>Cerrar sesión</button>}
        <button className="danger-ghost" onClick={() => setReset(true)}>Borrar todos los datos</button>
        {msg && <p className="good center" role="status">{msg}</p>}
      </Card>

      <Sheet open={editBiz} onClose={() => setEditBiz(false)} title="Editar negocio">
        {editBiz && <BizForm p={p} phones={phones} onSave={(v) => { set(v); setEditBiz(false) }} onClose={() => setEditBiz(false)} />}
      </Sheet>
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


function PencilBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="round sm" aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
    </button>
  )
}

const headStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }
const pillStyle: React.CSSProperties = { background: '#E8CDB5', color: '#7A3710', fontWeight: 700, fontSize: '.85rem', padding: '6px 16px', borderRadius: 18, minHeight: 34 }

function Head({ title, action, onClick }: { title: string; action: string; onClick: () => void }) {
  return <div style={headStyle}><h2>{title}</h2><button type="button" style={pillStyle} onClick={onClick}>{action}</button></div>
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="line"><span><small>{label}</small><b className="plain">{value || 'Sin datos'}</b></span></div>
}

function BizForm({ p, phones, onSave, onClose }: { p: ReturnType<typeof profileOf>; phones: string[]; onSave: (v: Partial<ReturnType<typeof profileOf>>) => void; onClose: () => void }) {
  const [v, setV] = useState({ biz: p.biz, tagline: p.tagline, city: p.city, instagram: p.instagram })
  const [tels, setTels] = useState<string[]>(phones.length ? phones : [''])
  return (
    <form onSubmit={(e) => { e.preventDefault(); const t = tels.map((x) => x.trim()).filter(Boolean); onSave({ ...v, phones: t, phone: t[0] ?? '' }) }}>
      <Field label="Nombre del negocio"><input value={v.biz} onChange={(e) => setV({ ...v, biz: e.target.value })} /></Field>
      <Field label="Descripción"><input value={v.tagline} onChange={(e) => setV({ ...v, tagline: e.target.value })} /></Field>
      <Field label="Ciudad / zona"><input value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} /></Field>
      <Field label="Instagram"><input value={v.instagram} placeholder="@ninink" onChange={(e) => setV({ ...v, instagram: e.target.value })} /></Field>
      {tels.map((t, i) => (
        <Field key={i} label={tels.length > 1 ? `Teléfono ${i + 1}` : 'Teléfono / WhatsApp'}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="tel" value={t} placeholder="+56 9 1234 5678" onChange={(e) => setTels(tels.map((x, j) => (j === i ? e.target.value : x)))} />
            {tels.length > 1 && <button type="button" className="round sm" aria-label={`Quitar teléfono ${i + 1}`} onClick={() => setTels(tels.filter((_, j) => j !== i))}>×</button>}
          </div>
        </Field>
      ))}
      <button type="button" className="ghost" onClick={() => setTels([...tels, ''])}>+ Agregar teléfono</button>
      <button className="primary">Guardar</button>
      <button type="button" className="ghost" onClick={onClose}>Cancelar</button>
    </form>
  )
}