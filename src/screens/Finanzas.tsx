import { useState } from 'react'
import { money, profileOf, put, remove, saveProfile, sum, today, useDb } from '../store'
import { Bars, Card, Confirm, Empty, Field, MonthNav, Num, Page, Row, Sheet, fdate } from '../ui'

type Tab = 'Resumen' | 'Movimientos' | 'Por feria'
type Flt = 'Todo' | 'Ingresos' | 'Gastos'
export const INV = 'Inversión inicial'
export const CATS = ['Insumos', 'Puesto', 'Transporte', 'Equipo', 'Sueldos', 'Otros', INV]

export default function Finanzas() {
  const { list } = useDb()
  const [tab, setTab] = useState<Tab>('Resumen')
  const [flt, setFlt] = useState<Flt>('Todo')
  const [month, setMonth] = useState(today().slice(0, 7))
  const [form, setForm] = useState(false)
  const [pctOpen, setPctOpen] = useState(false)
  const [pct, setPct] = useState(20)
  const [del, setDel] = useState('')
  const [f, setF] = useState({ date: today(), concept: '', amount: 0, category: 'Puesto', dayId: '' })
  const profile = profileOf(list('profile'))
  const sales = list('sale'), allDays = list('day'), allExp = list('expense'), supplies = list('supply'), products = list('product')
  const days = allDays.filter((d) => d.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date))
  const monthExp = allExp.filter((e) => e.date.startsWith(month))
  const exp = monthExp.filter((e) => e.category !== INV)
  const invMonth = sum(monthExp.filter((e) => e.category === INV), (e) => e.amount)
  const dayTotal = (id: string) => sum(sales.filter((s) => s.dayId === id), (s) => s.total)
  const income = sum(days, (d) => dayTotal(d.id)), spent = sum(exp, (e) => e.amount)
  const profit = income - spent
  const cats = CATS.map((c) => ({ c, v: sum(exp.filter((e) => e.category === c), (e) => e.amount) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v)
  const bars = [...new Set([...days.map((d) => d.date), ...exp.map((e) => e.date)])].sort().map((d) => ({ label: d.slice(8), a: sum(days.filter((x) => x.date === d), (x) => dayTotal(x.id)), b: sum(exp.filter((e) => e.date === d), (e) => e.amount) }))
  const moves = [
    ...days.map((d) => ({ k: 'i' + d.id, date: d.date, title: `Ventas ${d.place || ''}`.trim(), sub: 'Ingreso', amount: dayTotal(d.id), id: '' })),
    ...monthExp.map((e) => ({ k: e.id, date: e.date, title: e.concept, sub: e.purchaseId ? 'Automático desde compras' : e.category, amount: -e.amount, id: e.id })),
  ].filter((m) => flt === 'Todo' || (flt === 'Ingresos') === m.amount > 0).sort((a, b) => b.date.localeCompare(a.date))
  const costOfDay = (id: string) => sum(sales.filter((s) => s.dayId === id), (s) => sum(s.uses, (u) => { const x = supplies.find((y) => y.id === u.supplyId); return x ? (x.packPrice / (x.pack || 1)) * u.qty : 0 }) + (products.find((p) => p.id === s.productId)?.extraCost ?? 0) * s.qty)
  const allIncome = sum(sales, (s) => s.total), allSpent = sum(allExp, (e) => e.amount)
  const invested = sum(allExp.filter((e) => e.category === INV), (e) => e.amount)
  const opProfit = allIncome - (allSpent - invested)
  const share = Math.max(0, profit) * (1 - profile.reinvest / 100)
  const totalShare = sum(profile.workers, (w) => w.share)

  return (
    <Page title="Finanzas" back="/">
      <MonthNav month={month} onChange={setMonth} />
      <div className="utabs" role="tablist">
        {(['Resumen', 'Movimientos', 'Por feria'] as Tab[]).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Resumen' && (
        <>
          <div className="stats"><div><small>Ventas</small><b>{money(income)}</b></div><div><small>Gastos</small><b>{money(spent)}</b></div><div className="dark"><small>Ganancia</small><b>{money(profit)}</b></div></div>
          <Card title="Ventas y gastos por día"><Bars two data={bars} /><p className="legend"><i /> Ventas <i className="alt" /> Gastos</p></Card>
          <Card title="En qué se gastó">
            {!cats.length && <Empty>Sin gastos este mes.</Empty>}
            {cats.map((x) => <div key={x.c}><Row label={x.c} value={money(x.v)} /><i className="meter"><u style={{ width: `${(x.v / cats[0].v) * 100}%` }} /></i></div>)}
          </Card>
          {invested > 0 && (
            <Card title="Inversión inicial">
              <Row label="Invertido en equipo e inicio" sub="gastos con categoría Inversión inicial" value={money(invested)} />
              {invMonth > 0 && <Row label="Invertido este mes" value={money(invMonth)} />}
              <Row label="Ganancia acumulada del negocio" value={money(opProfit)} />
              <i className="meter"><u style={{ width: `${Math.min(100, Math.max(0, (opProfit / invested) * 100))}%` }} /></i>
              <small className="muted">{opProfit >= invested ? `Ya recuperaron la inversión (+${money(opProfit - invested)})` : `Faltan ${money(invested - opProfit)} de ganancia para recuperarla`}</small>
            </Card>
          )}
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <h2>Reparto de ganancias</h2>
              <button type="button" style={{ background: '#E8CDB5', color: '#7A3710', fontWeight: 700, fontSize: '.85rem', padding: '6px 16px', borderRadius: 18, minHeight: 34 }} onClick={() => { setPct(profile.reinvest); setPctOpen(true) }}>Editar</button>
            </div>
            {profit <= 0 ? <Empty>Sin ganancia para repartir este mes.</Empty> : (
              <>
                <Row label={`Se reinvierte (${profile.reinvest}%)`} value={money(Math.round(profit * profile.reinvest / 100))} />
                {profile.workers.map((w) => <Row key={w.id} label={w.name} sub={`${w.share}%`} value={money(Math.round(totalShare ? share * w.share / totalShare : 0))} />)}
              </>
            )}
          </Card>
        </>
      )}
      {tab === 'Movimientos' && (
        <>
          <div className="mini" role="group" aria-label="Filtrar movimientos">
            {(['Todo', 'Ingresos', 'Gastos'] as Flt[]).map((f) => <button key={f} className={flt === f ? 'on' : ''} aria-pressed={flt === f} onClick={() => setFlt(f)}>{f}</button>)}
          </div>
          {!moves.length && <Empty>No hay movimientos en este mes.</Empty>}
          {moves.map((m) => (
            <div className="item flat" key={m.k}><span className="grow"><b>{m.title}</b><small>{fdate(m.date)} · {m.sub}</small></span><b className={m.amount < 0 ? 'bad' : 'good'}>{money(m.amount)}</b>
              {m.id && <button className="round sm" aria-label="Eliminar" onClick={() => setDel(m.id)}>×</button>}</div>
          ))}
          <button className="primary sticky" onClick={() => setForm(true)}>+ Registrar gasto</button>
        </>
      )}
      {tab === 'Por feria' && (
        <>
          {!days.length && <Empty>No hay ferias registradas este mes.</Empty>}
          {[...days].map((d) => {
            const v = dayTotal(d.id), ins = Math.round(costOfDay(d.id)), own = sum(allExp.filter((e) => e.dayId === d.id), (e) => e.amount), gain = v - ins - own
            return (
              <Card key={d.id}>
                <Row label={d.place || 'Sin lugar'} sub={fdate(d.date)} value={money(gain)} bold />
                <Row label="Ventas" value={money(v)} /><Row label="Insumos usados" value={`-${money(ins)}`} /><Row label="Gastos de la feria (puesto, etc.)" value={`-${money(own)}`} />
                <small className="muted">Margen {v ? Math.round((gain / v) * 100) : 0}%</small>
              </Card>
            )
          })}
        </>
      )}
      <Sheet open={pctOpen} onClose={() => setPctOpen(false)} title="Reparto de ganancias">
        <form className="stack" onSubmit={(e) => { e.preventDefault(); saveProfile({ ...profile, reinvest: Math.min(100, pct) }); setPctOpen(false) }}>
          <Field label="% que se queda en el negocio (reinversión)"><Num value={pct} onChange={(n) => setPct(Math.min(100, n))} /></Field>
          <button className="primary">Guardar</button>
          <button type="button" className="ghost" onClick={() => setPctOpen(false)}>Cancelar</button>
        </form>
      </Sheet>
      <Sheet open={form} onClose={() => setForm(false)} title="Registrar gasto">
        <form onSubmit={(e) => { e.preventDefault(); put('expense', { date: f.date, concept: f.concept.trim(), amount: f.amount, category: f.category, dayId: f.dayId || undefined }); setForm(false); setF({ ...f, concept: '', amount: 0 }) }}>
          <Field label="Fecha"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
          <Field label="Concepto"><input value={f.concept} placeholder="Ej: Puesto feria X" onChange={(e) => setF({ ...f, concept: e.target.value })} required /></Field>
          <Field label="Monto"><Num value={f.amount} onChange={(n) => setF({ ...f, amount: n })} /></Field>
          <Field label="Categoría"><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Feria (opcional)"><select value={f.dayId} onChange={(e) => setF({ ...f, dayId: e.target.value })}><option value="">Ninguna</option>{allDays.map((d) => <option key={d.id} value={d.id}>{fdate(d.date)} {d.place}</option>)}</select></Field>
          <button className="primary" disabled={f.amount <= 0}>Guardar gasto</button>
        </form>
      </Sheet>
      <Confirm open={!!del} danger title="¿Eliminar este gasto?" ok="Eliminar" onOk={() => remove(del)} onClose={() => setDel('')} />
    </Page>
  )
}