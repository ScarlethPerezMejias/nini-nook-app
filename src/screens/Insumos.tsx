import { useState } from 'react'
import { money, num, put, remove, stockOf, sum, today, useDb, type Kinds, type Rec } from '../store'
import { Card, Chips, Confirm, Empty, Field, Num, Page, Row, back, fdate, go } from '../ui'

export const GROUPS = ['Ingredientes', 'Envases y papel', 'Gas y otros', 'Equipo']
type F = 'Todos' | 'Faltan' | 'Suficientes'

export default function Insumos({ id }: { id?: string }) {
  const { list } = useDb()
  const supplies = list('supply'), moves = list('move'), sales = list('sale')
  const st = (s: Rec<'supply'>) => stockOf(s.id, moves, sales)
  const [q, setQ] = useState('')
  const [f, setF] = useState<F>('Todos')
  if (id === 'nuevo') return <Ficha key="n" />
  const cur = supplies.find((s) => s.id === id)
  if (id && cur) return <Ficha key={cur.id} s={cur} />
  const low = supplies.filter((s) => st(s) < s.min)
  const shown = supplies.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()) && (f === 'Todos' || (f === 'Faltan') === st(s) < s.min))
  return (
    <Page title="Insumos" back="/">
      <input className="search" type="search" placeholder="Buscar insumo…" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips<F> value={f} onChange={setF} options={[{ v: 'Todos', l: `Todos (${supplies.length})` }, { v: 'Faltan', l: `Faltan (${low.length})` }, { v: 'Suficientes', l: `Suficientes (${supplies.length - low.length})` }]} />
      {!supplies.length && <Empty>Agrega tu primer insumo (mezcla, huevos, cajas, gas…). También puedes cargar ejemplos en Perfil.</Empty>}
      {GROUPS.concat([...new Set(shown.map((s) => s.group))].filter((g) => !GROUPS.includes(g))).map((g) => {
        const items = shown.filter((s) => s.group === g)
        if (!items.length) return null
        return (
          <div key={g}><h2 className="sec">{g}</h2>
            {items.map((s) => {
              const n = st(s), ratio = Math.min(1, s.min ? n / s.min : 1)
              return (
                <button key={s.id} className="item stock" onClick={() => go(`/insumos/${s.id}`)}>
                  <span className="grow"><b>{s.name}</b><i className={`meter ${n < s.min ? 'low' : ''}`}><u style={{ width: `${Math.max(2, ratio * 100)}%` }} /></i>
                    <small className={n < s.min ? 'bad' : 'good'}>{n < s.min ? 'Falta comprar' : 'Suficiente'}</small></span>
                  <span className="right"><b>{num(n)} {s.unit}</b><small>mín. {num(s.min)}</small></span>
                </button>
              )
            })}
          </div>
        )
      })}
      <button className="primary sticky" onClick={() => go('/insumos/nuevo')}>+ Agregar insumo</button>
    </Page>
  )
}

function Ficha({ s }: { s?: Rec<'supply'> }) {
  const { list } = useDb()
  const moves = list('move').filter((m) => m.supplyId === s?.id)
  const sales = list('sale')
  const stock = s ? stockOf(s.id, list('move'), sales) : 0
  const [v, setV] = useState<Kinds['supply']>(s ? { ...s } : { name: '', group: GROUPS[0], unit: 'g', pack: 1000, packPrice: 0, min: 0 })
  const [del, setDel] = useState(false)
  const set = (k: Partial<Kinds['supply']>) => setV({ ...v, ...k })
  const step = Math.max(1, Math.round((v.pack || 100) / 10))
  const adjust = (n: number) => s && put('move', { supplyId: s.id, qty: n, reason: n > 0 ? 'Ajuste (+)' : 'Ajuste (−)', date: today() })
  const users = s ? list('product').filter((p) => p.recipe.some((u) => u.supplyId === s.id)) : []
  const useOf = (p: Rec<'product'>) => p.recipe.find((u) => u.supplyId === s?.id)!.qty
  const enough = users.length ? Math.floor(stock / Math.max(...users.map(useOf))) : null
  const unitCost = v.pack ? v.packPrice / v.pack : 0
  const hist = [...moves.map((m) => ({ d: m.date, l: m.reason, q: m.qty })), ...sales.flatMap((x) => x.uses.filter((u) => u.supplyId === s?.id).map((u) => ({ d: new Date(x.at).toLocaleDateString('sv-SE'), l: 'Ventas', q: -u.qty })))]
    .sort((a, b) => b.d.localeCompare(a.d)).slice(0, 12)
  return (
    <Page title={s ? 'Insumo' : 'Nuevo insumo'} back="/insumos">
      {s && (
        <>
          <Card tone={stock < s.min ? 'pink' : 'green'}>
            <div className="center"><small>{s.name}</small><h2 className="big">{num(stock)} {s.unit}</h2>
              <small>{stock < s.min ? `Falta comprar (mínimo ${num(s.min)} ${s.unit})` : `Suficiente (mínimo ${num(s.min)} ${s.unit})`}{enough !== null && ` · alcanza para ${enough} waffles`}</small></div>
          </Card>
          <div className="adjust"><button className="round big" aria-label="Restar" onClick={() => adjust(-step)}>−</button><small>Lo que hay ahora, de a {num(step)} {s.unit}</small><button className="round big" aria-label="Sumar" onClick={() => adjust(step)}>+</button></div>
        </>
      )}
      <form onSubmit={(e) => {
        e.preventDefault()
        const id = put('supply', { ...v, name: v.name.trim() }, s?.id)
        if (!s) { const first = Number(new FormData(e.currentTarget).get('stock0') || 0); if (first > 0) put('move', { supplyId: id, qty: first, reason: 'Stock inicial', date: today() }) }
        go(s ? '/insumos' : `/insumos/${id}`)
      }}>
        <Card title="Datos">
          <Field label="Nombre"><input value={v.name} placeholder="Ej: Chocolate" onChange={(e) => set({ name: e.target.value })} required /></Field>
          <div className="grid2">
            <Field label="Grupo"><select value={v.group} onChange={(e) => set({ group: e.target.value })}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
            <Field label="Unidad"><select value={v.unit} onChange={(e) => set({ unit: e.target.value })}>{['g', 'kg', 'ml', 'l', 'u', '%'].map((g) => <option key={g}>{g}</option>)}</select></Field>
            <Field label="Precio por compra"><Num value={v.packPrice} onChange={(n) => set({ packPrice: n })} /></Field>
            <Field label="Cantidad que trae"><Num value={v.pack} onChange={(n) => set({ pack: n })} /></Field>
            <Field label="Mínimo"><Num value={v.min} onChange={(n) => set({ min: n })} /></Field>
            {!s && <Field label="Cantidad que tengo"><input name="stock0" inputMode="decimal" placeholder="0" /></Field>}
          </div>
          <Row label={`Cuesta cada ${v.unit}`} value={money(Math.round(unitCost * 10) / 10)} />
        </Card>
        {s && users.length > 0 && <Card title="Se usa en">{users.map((p) => <Row key={p.id} label={p.name} value={`${num(useOf(p))} ${s.unit}`} />)}</Card>}
        {s && <Card title="Movimientos">{hist.length ? hist.map((h, i) => <Row key={i} label={fdate(h.d)} sub={h.l} value={`${h.q > 0 ? '+' : ''}${num(h.q)}`} />) : <Empty>Sin movimientos.</Empty>}</Card>}
        <button className="primary" disabled={!v.name.trim()}>Guardar</button>
        <button type="button" className="ghost" onClick={() => back('/insumos')}>Cancelar</button>
        {s && <button type="button" className="danger-ghost" onClick={() => setDel(true)}>Eliminar insumo</button>}
      </form>
      <Confirm open={del} danger title="¿Eliminar este insumo?" text={users.length ? `Se usa en ${users.length} menú(s); quedará sin ese ingrediente.` : undefined} ok="Eliminar" onOk={() => { remove(s!.id); go('/insumos') }} onClose={() => setDel(false)} />
    </Page>
  )
}
void sum
