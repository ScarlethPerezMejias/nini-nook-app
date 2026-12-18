import { useState } from 'react'
import { money, sum, today, useDb } from '../store'
import { Bars, Calendar, Card, Empty, MonthNav, Page, fdate, go } from '../ui'

export default function Ventas() {
  const { list } = useDb()
  const [month, setMonth] = useState(today().slice(0, 7))
  const days = list('day').filter((d) => d.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date))
  const sales = list('sale')
  const tot = (id: string) => sum(sales.filter((s) => s.dayId === id), (s) => s.total)
  const marked: Record<string, number> = {}
  days.forEach((d) => { marked[d.date] = (marked[d.date] ?? 0) + tot(d.id) })
  return (
    <Page title="Ventas" back>
      <MonthNav month={month} onChange={setMonth} />
      <Card tone="pink"><div className="center"><small>Total del mes</small><h2 className="big">{money(sum(days, (d) => tot(d.id)))}</h2></div></Card>
      <div className="two">
        <Card><Calendar month={month} marked={marked} onPick={(d) => go(`/detalle/${days.find((x) => x.date === d)!.id}?h=1`)} /></Card>
        <Card title="Ventas por día"><Bars data={days.map((d) => ({ label: d.date.slice(8), a: tot(d.id) }))} /></Card>
      </div>
      <h2 className="sec">Historial</h2>
      {!days.length && <Empty>No hay días registrados en este mes.</Empty>}
      {[...days].reverse().map((d) => (
        <button key={d.id} className="item" onClick={() => go(`/detalle/${d.id}?h=1`)}>
          <span><b>{fdate(d.date)}</b><small>{d.place || 'Sin lugar'}{d.closed ? '' : ' · abierto'}</small></span><b>{money(tot(d.id))}</b>
        </button>
      ))}
    </Page>
  )
}
