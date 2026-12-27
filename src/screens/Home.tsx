import { useState } from 'react'
import { exportData, lastBackup, money, sum, supabase, today, useDb } from '../store'
import { Bars, Calendar, Card, MonthNav, go } from '../ui'

export default function Home() {
  const { list } = useDb()
  const [month, setMonth] = useState(today().slice(0, 7))
  const [, tick] = useState(0)
  const days = list('day').filter((d) => d.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date))
  const sales = list('sale')
  const tot = (id: string) => sum(sales.filter((s) => s.dayId === id), (s) => s.total)
  const income = sum(days, (d) => tot(d.id))
  const spent = sum(list('expense').filter((e) => e.date.startsWith(month)), (e) => e.amount)
  const open = list('day').find((d) => !d.closed)
  const marked = Object.fromEntries(days.map((d) => [d.date, tot(d.id)]))
  const hasData = list('day').length + list('supply').length + list('product').length > 0
  const days7 = (Date.now() - lastBackup()) / 86_400_000
  const needBackup = !supabase && hasData && days7 > 7
  return (
    <div className="page home">
      <h1 className="hero">Nini Nook</h1>
      <img className="ferret" src="/ferret.png" alt="" />
      <img className="bow" src="/bow.png" alt="" />
      <button className="primary xl" onClick={() => go(open ? `/vender/${open.id}` : '/iniciar')}>
        {open ? 'Seguir vendiendo' : 'Iniciar ventas'}
      </button>
      {needBackup && (
        <button className="ghost" onClick={() => { exportData(); tick((n) => n + 1) }}>
          {lastBackup() ? `Sin respaldo hace ${Math.floor(days7)} días · Descargar` : 'Sin respaldo · Descargar'}
        </button>
      )}
      <MonthNav month={month} onChange={setMonth} />
      <div className="stats">
        <div><small>Ventas</small><b>{money(income)}</b></div>
        <div><small>Gastos</small><b>{money(spent)}</b></div>
        <div className="dark"><small>Ganancia</small><b>{money(income - spent)}</b></div>
      </div>
      <div className="two">
        <Card title="Calendario"><Calendar month={month} marked={marked} onPick={(d) => go(`/detalle/${days.find((x) => x.date === d)!.id}?h=1`)} /></Card>
        <Card title="Ventas por día"><Bars data={days.map((d) => ({ label: d.date.slice(8), a: tot(d.id) }))} /></Card>
      </div>
    </div>
  )
}