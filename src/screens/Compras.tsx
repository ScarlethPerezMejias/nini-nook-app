import { useState } from 'react'
import { money, num, put, remove, stockOf, sum, today, useDb, type BuyItem, type Rec } from '../store'
import { Card, Empty, Num, Page, Stepper, fdate } from '../ui'

type Tab = 'Por comprar' | 'Compras hechas'
type Sec = 'ya' | 'pronto' | 'mano'
type Line = { key: string; name: string; sub: string; sec: Sec; supply?: Rec<'supply'>; want?: Rec<'want'>; packs: number; price: number }

export default function Compras() {
  const { list } = useDb()
  const [tab, setTab] = useState<Tab>('Por comprar')
  const [sec, setSec] = useState<Sec>('ya')
  const [checked, setChecked] = useState<string[]>([])
  const [price, setPrice] = useState<Record<string, number>>({})
  const [packs, setPacks] = useState<Record<string, number>>({})
  const [date, setDate] = useState(today())
  const [nName, setNName] = useState('')
  const [nPrice, setNPrice] = useState(0)
  const [open, setOpen] = useState('')
  const [msg, setMsg] = useState('')
  const supplies = list('supply'), moves = list('move'), sales = list('sale')

  const lines: Line[] = [
    ...supplies.flatMap((s): Line[] => {
      const n = stockOf(s.id, moves, sales)
      const k = n < s.min ? 'ya' : n <= s.min * 1.5 ? 'pronto' : null
      if (!k) return []
      const sug = Math.max(1, Math.ceil((s.min * 2 - n) / (s.pack || 1)))
      return [{ key: 's' + s.id, name: s.name, sub: `Quedan ${num(n)} ${s.unit} · ${num(s.pack)} ${s.unit} por compra`, sec: k, supply: s, packs: packs['s' + s.id] ?? sug, price: price['s' + s.id] ?? s.packPrice }]
    }),
    ...list('want').map((w): Line => ({ key: 'w' + w.id, name: w.name, sub: 'Agregado a mano', sec: 'mano', want: w, packs: 1, price: price['w' + w.id] ?? w.price })),
  ]
  const cost = (l: Line) => l.packs * l.price
  const inCart = lines.filter((l) => checked.includes(l.key))
  const counts = { ya: 0, pronto: 0, mano: 0 }
  lines.forEach((l) => counts[l.sec]++)
  const toggle = (k: string) => setChecked(checked.includes(k) ? checked.filter((x) => x !== k) : [...checked, k])

  const finish = () => {
    const items: BuyItem[] = inCart.map((l) => ({ name: l.name, supplyId: l.supply?.id, packs: l.packs, price: l.price }))
    const total = sum(inCart, cost)
    const pid = put('purchase', { date, items, total })
    put('expense', { date, concept: `Compra: ${items.map((i) => i.name).join(', ')}`.slice(0, 90), amount: total, category: 'Insumos', purchaseId: pid })
    inCart.forEach((l) => {
      if (l.supply) put('move', { supplyId: l.supply.id, qty: l.packs * l.supply.pack, reason: 'Compra', date })
      if (l.want) remove(l.want.id)
    })
    setChecked([]); setMsg(`Compra guardada: ${money(total)}. El stock y los gastos ya se actualizaron.`)
  }
  const purchases = [...list('purchase')].sort((a, b) => b.date.localeCompare(a.date))
  const month = today().slice(0, 7)

  return (
    <Page title="Lista de compras" back="/">
      <div className="seg" role="group" aria-label="Vista">
        {(['Por comprar', 'Compras hechas'] as Tab[]).map((t) => <button key={t} className={tab === t ? 'on' : ''} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Por comprar' ? (
        <>
          <div className="sumcard"><div><small>Estimado</small><b>{money(sum(lines.filter((l) => l.sec !== 'pronto'), cost))}</b></div><div><small>En el carro</small><b>{money(sum(inCart, cost))}</b></div></div>
          <div className="tabs3">
            {([['ya', 'Comprar ya'], ['pronto', 'Pronto'], ['mano', 'A mano']] as const).map(([k, l]) => (
              <button key={k} className={sec === k ? 'on' : ''} aria-pressed={sec === k} onClick={() => setSec(k)}><b>{counts[k]}</b>{l}</button>
            ))}
          </div>
          {lines.filter((l) => l.sec === sec).map((l) => (
            <div key={l.key} className={`buy ${checked.includes(l.key) ? 'on' : ''}`}>
              <input type="checkbox" aria-label={`Marcar ${l.name}`} checked={checked.includes(l.key)} onChange={() => toggle(l.key)} />
              <span className="grow"><b>{l.name}</b><small>{l.sub}</small></span>
              {checked.includes(l.key) ? (
                <>
                  {l.supply && <Stepper value={l.packs} min={1} onChange={(n) => setPacks({ ...packs, [l.key]: n })} />}
                  <Num className="mini" aria-label={`Precio ${l.name}`} value={l.price} onChange={(n) => setPrice({ ...price, [l.key]: n })} />
                </>
              ) : <b className="pr">{money(cost(l))}</b>}
              {l.want && <button className="round sm" aria-label="Quitar" onClick={() => remove(l.want!.id)}>×</button>}
            </div>
          ))}
          {sec === 'mano' && (
            <form className="addrow" onSubmit={(e) => { e.preventDefault(); if (nName.trim()) { put('want', { name: nName.trim(), price: nPrice }); setNName(''); setNPrice(0) } }}>
              <input value={nName} placeholder="Agregar algo…" aria-label="Nombre" onChange={(e) => setNName(e.target.value)} />
              <Num className="mini" aria-label="Precio" value={nPrice} onChange={setNPrice} />
              <button className="round big dark" aria-label="Agregar">+</button>
            </form>
          )}
          {!lines.some((l) => l.sec === sec) && <Empty>Nada en esta sección.</Empty>}
          {msg && <Card tone="green"><p className="center">{msg}</p></Card>}
          <div className="sticky">
            <label className="daterow"><span>Fecha de compra</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <button className="primary" disabled={!inCart.length} onClick={finish}>Terminar compra{inCart.length ? ` (${inCart.length})` : ''}</button>
          </div>
        </>
      ) : (
        <>
          <Card tone="peach"><div className="center"><small>Gastado este mes</small><h2 className="big">{money(sum(purchases.filter((p) => p.date.startsWith(month)), (p) => p.total))}</h2></div></Card>
          {!purchases.length && <Empty>Sin compras todavía.</Empty>}
          {purchases.map((p) => (
            <div key={p.id} className="card tight">
              <button className="item flat" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? '' : p.id)}>
                <span><b>{fdate(p.date)}</b><small>{p.items.length} producto{p.items.length === 1 ? '' : 's'}</small></span><b>{money(p.total)}</b>
              </button>
              {open === p.id && (
                <div className="detail">
                  {p.items.map((i, k) => <div className="line" key={k}><span>{i.name}{i.packs > 1 && <small>{i.packs} compras</small>}</span><b>{money(i.price * i.packs)}</b></div>)}
                  <button className="ghost" onClick={() => { p.items.forEach((i) => put('want', { name: i.name, price: i.price * i.packs })); setTab('Por comprar'); setSec('mano') }}>Volver a comprar esto</button>
                  <button className="link" onClick={() => { if (confirm('¿Eliminar este registro? El stock no se descuenta.')) { remove(p.id); list('expense').filter((e) => e.purchaseId === p.id).forEach((e) => remove(e.id)) } }}>Eliminar registro</button>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </Page>
  )
}