import { useMemo, useState } from 'react'
import { money, profileOf, put, remove, stockOf, sum, today, useDb, type Pay, type Rec } from '../store'
import { Card, Chips, Confirm, Dot, Empty, Field, Num, PAYS, Page, Row, Sheet, Stepper, back, byPay, csv, download, fdate, go, timeOf } from '../ui'

/* ---------- 1. Iniciar día + seleccionar menús ---------- */
export function Iniciar() {
  const { list } = useDb()
  const products = list('product')
  const workers = profileOf(list('profile')).workers
  const profile = profileOf(list('profile'))
  const open = list('day').find((d) => !d.closed)
  const lastPlace = [...list('day')].sort((a, b) => b.date.localeCompare(a.date))[0]?.place ?? ''
  const [step, setStep] = useState(0)
  const [date, setDate] = useState(today())
  const [place, setPlace] = useState(lastPlace)
  const [cash0, setCash0] = useState(10000)
  const [picked, setPicked] = useState<string[] | null>(null)
  const [crew, setCrew] = useState<string[] | null>(null)
  const menus = picked ?? products.map((p) => p.id)
  const team = crew ?? workers.map((w) => w.id)
  if (open) return (
    <Page title="Iniciar día" back>
      <Card tone="pink"><p>Ya hay un día abierto: <b>{open.place || 'sin lugar'}</b> ({fdate(open.date)}).</p>
        <button className="primary" onClick={() => go(`/vender/${open.id}`)}>Seguir vendiendo</button></Card>
    </Page>
  )
  const start = () => {
    const id = put('day', { date, place: place.trim(), cash0, closed: false, menuIds: menus, workerIds: team })
    go(`/vender/${id}`)
  }
  if (step === 0) return (
    <Page title="Iniciar día" back>
      <Card>
        <Field label="Fecha"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Lugar"><input value={place} placeholder="Ej: Feria friki, Av. Lala 123" onChange={(e) => setPlace(e.target.value)} /></Field>
        <Field label="Caja inicial" hint="Plata en efectivo con que parten (para dar vuelto)"><Num value={cash0} onChange={setCash0} /></Field>
        {workers.length > 0 && (
          <Field label="¿Quién trabaja hoy?">
            <div className="chips">{workers.map((w) => <button type="button" key={w.id} className={team.includes(w.id) ? 'on' : ''} aria-pressed={team.includes(w.id)}
              onClick={() => setCrew(team.includes(w.id) ? team.filter((x) => x !== w.id) : [...team, w.id])}>{w.name}</button>)}</div>
          </Field>
        )}
        {!workers.length && !profile.accounts.length && <p className="muted small">Tip: en Perfil puedes anotar a los trabajadores y tus cuentas para transferir.</p>}
        <button className="primary" disabled={!date} onClick={() => setStep(1)}>Siguiente</button>
      </Card>
    </Page>
  )
  return (
    <Page title="Seleccionar menús" back>
      {!products.length ? <Empty>Primero crea tus menús en <a href="#/menus/nuevo">Menús</a>.</Empty> : (
        <>
          <p className="muted center">Toca para elegir qué vendes hoy</p>
          <div className="picklist">
            {products.map((p) => {
              const on = menus.includes(p.id)
              return (
                <button key={p.id} className={`pick ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setPicked(on ? menus.filter((x) => x !== p.id) : [...menus, p.id])}>
                  <Dot name={p.name} photo={p.photo} /><span><b>{p.name}</b><small>{p.detail || 'producto'}</small></span><em>{money(p.price)}</em>
                </button>
              )
            })}
          </div>
          <button className="primary sticky" disabled={!menus.length} onClick={start}>Comenzar</button>
          <button className="ghost" onClick={() => setStep(0)}>Volver</button>
        </>
      )}
    </Page>
  )
}

/* ---------- 2. Vender ---------- */
export function Vender({ id }: { id: string }) {
  const { list } = useDb()
  const day = list('day').find((d) => d.id === id)
  const supplies = list('supply'), moves = list('move')
  const allSales = list('sale')
  const sales = allSales.filter((s) => s.dayId === id)
  const profile = profileOf(list('profile'))
  const [sel, setSel] = useState<Rec<'product'> | null>(null)
  const [qty, setQty] = useState(1)
  const [pay, setPay] = useState<Pay>('Efectivo')
  const [acc, setAcc] = useState('')
  const [manual, setManual] = useState('')
  const [log, setLog] = useState(false)
  const [closing, setClosing] = useState(false)
  const [counted, setCounted] = useState(0)
  const [notes, setNotes] = useState('')
  const [undo, setUndo] = useState<Rec<'sale'> | null>(null)
  

  if (!day) return <Page title="Ventas" back="/"><Empty>No encontré este día.</Empty></Page>
  const products = list('product').filter((p) => day.menuIds.includes(p.id))
  const total = sum(sales, (s) => s.total)
  const cashExpected = day.cash0 + byPay(sales, 'Efectivo')
  const account = profile.accounts.find((a) => a.id === acc)
  const lowOf = (p: Rec<'product'>) => p.recipe.some((u) => stockOf(u.supplyId, moves, allSales) < u.qty)

  const open = (p: Rec<'product'>) => { setSel(p); setQty(1); setPay('Efectivo'); setAcc(profile.accounts[0]?.id ?? ''); setManual('') }
  const add = () => {
    if (!sel) return
    const accName = pay !== 'Transferencia' ? undefined : (acc === 'otro' || !account ? manual.trim() || 'Otra cuenta' : account.alias)
    put('sale', {
      dayId: id, productId: sel.id, name: sel.name, qty, total: sel.price * qty, pay, account: accName,
      uses: sel.recipe.map((u) => ({ supplyId: u.supplyId, qty: u.qty * qty })), at: Date.now(),
    })
    setSel(null)
  }
  const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => { /* sin permiso */ })

  return (
    <Page>
      <div className="salebar"><div className="totalpill"><b>{money(total)}</b><small>ventas</small></div>
        <div className="muted small">{day.place || 'Sin lugar'} · {fdate(day.date)}</div></div>
      <div className="tiles">
        {products.map((p) => {
          const mine = sales.filter((s) => s.productId === p.id)
          const n = sum(mine, (s) => s.qty)
          return (
            <button key={p.id} className="tile" onClick={() => open(p)}>
              {n > 0 && <span className="badge">{n}</span>}
              <Dot name={p.name} photo={p.photo} />
              <b>{p.name.replace(/^Waffle\s+/i, '')}</b>
              <small>{money(sum(mine, (s) => s.total))}</small>
              {lowOf(p) && <span className="warn" title="Stock bajo">⚠ poco stock</span>}
            </button>
          )
        })}
      </div>
      <button className="logtoggle" aria-expanded={log} onClick={() => setLog(!log)}><span className={`chev ${log ? 'up' : ''}`}>⌄</span>Registro del día ({sales.length})</button>
      {log && (
        <Card>
          {!sales.length && <Empty>Todavía no hay ventas.</Empty>}
          {[...sales].sort((a, b) => b.at - a.at).map((s) => (
            <div className="line" key={s.id}>
              <span>{s.qty} × {s.name}<small>{timeOf(s.at)} · {s.pay.toLowerCase()}{s.account ? ` (${s.account})` : ''}</small></span>
              <b>{money(s.total)}</b>
              <button className="round sm" aria-label={`Anular ${s.name}`} onClick={() => setUndo(s)}>×</button>
            </div>
          ))}
        </Card>
      )}
      <button className="primary sticky" onClick={() => setClosing(true)}>Cerrar día</button>

      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel?.name}>
        <Stepper value={qty} min={1} onChange={setQty} />
        <h3>Método de pago</h3>
        <Chips<Pay> value={pay} options={PAYS} onChange={setPay} label="Método de pago" />
        {pay === 'Transferencia' && (
          <div className="accounts">
            <h3>Cuenta</h3>
            {profile.accounts.length === 0 && <p className="muted small">Aún no tienes cuentas. Agrégalas en <a href="#/perfil">Perfil</a> o escribe una abajo.</p>}
            <Chips value={acc} options={[...profile.accounts.map((a) => ({ v: a.id, l: a.alias })), { v: 'otro', l: 'otro' }]} onChange={setAcc} label="Cuenta" />
            {acc === 'otro' || !profile.accounts.length
              ? <Field label="Agregar datos manualmente"><input value={manual} placeholder="Nombre o banco" onChange={(e) => setManual(e.target.value)} /></Field>
              : account && (
                <div className="bank">
                  <Row label={account.holder} value={account.bank} />
                  <Row label={`${account.type} · ${account.number}`} value={account.rut} />
                  {account.email && <Row label={account.email} />}
                  <button className="ghost sm" onClick={() => copy([account.holder, account.rut, account.bank, account.type, account.number, account.email].filter(Boolean).join('\n'))}>Copiar datos</button>
                </div>
              )}
          </div>
        )}
        <button className="primary" onClick={add}>Agregar · {money((sel?.price ?? 0) * qty)}</button>
        <button className="ghost" onClick={() => setSel(null)}>Cancelar</button>
      </Sheet>

      <Sheet open={closing} onClose={() => setClosing(false)} title="Cerrar día">
        <Card tone="peach">
          <Row label="Ventas" value={money(total)} bold />
          <Row label="Efectivo esperado en caja" sub={`caja inicial ${money(day.cash0)} + ventas en efectivo`} value={money(cashExpected)} />
        </Card>
        <Field label="Efectivo contado (opcional)"><Num value={counted} onChange={setCounted} /></Field>
        {counted > 0 && <p className={counted - cashExpected === 0 ? 'good' : 'bad'}>{counted - cashExpected === 0 ? 'La caja cuadra 🎉' : `Diferencia: ${money(counted - cashExpected)}`}</p>}
        <Field label="Notas del día"><input value={notes} placeholder="Cómo estuvo la feria…" onChange={(e) => setNotes(e.target.value)} /></Field>
        <button className="primary" onClick={() => { put('day', { ...day, closed: true, counted: counted || undefined, notes: notes || undefined }, id); setClosing(false); go(`/detalle/${id}`) }}>Confirmar</button>
        <button className="ghost" onClick={() => setClosing(false)}>Cancelar</button>
      </Sheet>
      <Confirm open={!!undo} danger title="¿Anular esta venta?" text={undo ? `${undo.qty} × ${undo.name} · ${money(undo.total)}. El stock se devuelve.` : ''} ok="Anular venta" onOk={() => undo && remove(undo.id)} onClose={() => setUndo(null)} />
      
    </Page>
  )
}

/* ---------- 3. Detalle tipo boleta ---------- */
export function Detalle({ id, fromHist }: { id: string; fromHist: boolean }) {
  const { list } = useDb()
  const day = list('day').find((d) => d.id === id)
  const [splash, setSplash] = useState(false)
  const profile = profileOf(list('profile'))
  const sales = useMemo(() => list('sale').filter((s) => s.dayId === id).sort((a, b) => a.at - b.at), [list, id])
  if (!day) return <Page title="Detalle" back="/"><Empty>No encontré este día.</Empty></Page>
  const total = sum(sales, (s) => s.total)
  const crew = profile.workers.filter((w) => day.workerIds.includes(w.id)).map((w) => w.name).join(', ')
  const title = `Detalle del día - ${day.place || 'feria'} - ${fdate(day.date)}`
  const excel = () => download(`nini-nook-${day.date}.csv`, csv([
    [profile.biz], [title], [],
    ['Hora', 'Producto', 'Cantidad', 'Método de pago', 'Cuenta', 'Total'],
    ...sales.map((s) => [timeOf(s.at), s.name, s.qty, s.pay, s.account ?? '', s.total]), [],
    ...PAYS.map((p) => [p, '', '', '', '', byPay(sales, p)]),
    ['Total', '', sum(sales, (s) => s.qty), '', '', total],
    ['Caja inicial', '', '', '', '', day.cash0],
  ]))
  if (splash) return (
    <div className="splash" role="status"><img src="/logo.png" alt="" /><h1>Día completado!</h1></div>
  )
  return (
    <Page>
      <article className="receipt" id="receipt">
        <h1>{profile.biz}</h1>
        <p className="center">{title}</p>
        {crew && <p className="center small">Atendieron: {crew}</p>}
        <hr />
        {!sales.length && <Empty>Sin ventas este día.</Empty>}
        {sales.map((s) => (
          <div key={s.id} className="rline"><span>{s.qty} x {s.name}<small>{timeOf(s.at)} - {s.pay.toLowerCase()}{s.account ? ` (${s.account})` : ''}</small></span><b>{money(s.total)}</b></div>
        ))}
        <hr />
        {PAYS.map((p) => <div className="rline" key={p}><span>{p}</span><b>{money(byPay(sales, p))}</b></div>)}
        <div className="rtotal"><span>Total({sum(sales, (s) => s.qty)})</span><b>{money(total)}</b></div>
        <div className="rline small"><span>Caja inicial</span><b>{money(day.cash0)}</b></div>
        <div className="rline small"><span>Efectivo esperado en caja</span><b>{money(day.cash0 + byPay(sales, 'Efectivo'))}</b></div>
        {day.counted !== undefined && <div className="rline small"><span>Efectivo contado</span><b>{money(day.counted)}</b></div>}
        {day.notes && <p className="small center">“{day.notes}”</p>}
        <p className="tiny center">Detalle de control interno. No reemplaza la boleta electrónica del SII.</p>
      </article>
      <div className="btnrow noprint">
        <button className="dark" onClick={() => window.print()}>Imprimir</button>
        <button className="dark" onClick={excel}>Abrir en Excel</button>
      </div>
      {fromHist ? (
        <button className="ghost noprint" onClick={() => back('/ventas')}>Volver</button>
      ) : (
        <>
          <button className="ghost noprint" onClick={() => { setSplash(true); setTimeout(() => go('/'), 1600) }}>Cerrar y volver al inicio</button>
          <button className="link noprint" onClick={() => { put('day', { ...day, closed: false }, id); go(`/vender/${id}`) }}>me equivoqué, seguir vendiendo</button>
        </>
      )}
      {fromHist && day.closed && <button className="link noprint" onClick={() => { put('day', { ...day, closed: false }, id); go(`/vender/${id}`) }}>Reabrir día</button>}
      
    </Page>
  )
}