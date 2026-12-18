import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { sum, money, type Rec, type Pay } from './store'

/* ---------- Router por hash: el botón "atrás" del celular funciona ---------- */
const sub = (l: () => void) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l) }
const hashNow = () => location.hash.slice(1) || '/'
export function useRoute() {
  const h = useSyncExternalStore(sub, hashNow)
  const [path, q = ''] = h.split('?')
  return { parts: path.split('/').filter(Boolean), query: new URLSearchParams(q) }
}
export const go = (to: string) => { location.hash = to }
export const back = (fallback = '/') => { if (history.length > 1) history.back(); else go(fallback) }

/* ---------- Piezas visuales ---------- */
export function Page({ title, back: b, children, action }: { title?: string; back?: string | boolean; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="page">
      {title && (
        <header className="ptitle">
          {b ? <button className="round" aria-label="Volver" onClick={() => back(typeof b === 'string' ? b : '/')}>‹</button> : <span />}
          <h1>{title}</h1>
          {action ?? <span />}
        </header>
      )}
      {title && <img className="bow" src="/bow.png" alt="" />}
      {children}
    </section>
  )
}
export const Card = ({ title, children, tone, className = '' }: { title?: string; children: ReactNode; tone?: 'peach' | 'pink' | 'green'; className?: string }) => (
  <div className={`card ${tone ?? ''} ${className}`}>{title && <h2>{title}</h2>}{children}</div>
)
export const Row = ({ label, value, sub, bold }: { label: ReactNode; value?: ReactNode; sub?: ReactNode; bold?: boolean }) => (
  <div className={`line ${bold ? 'b' : ''}`}><span>{label}{sub && <small>{sub}</small>}</span>{value !== undefined && <b>{value}</b>}</div>
)
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}
export function Num({ value, onChange, ...p }: { value: number; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input {...p} inputMode="decimal" value={value === 0 ? '' : String(value)} placeholder="0"
    onChange={(e) => onChange(Number(e.target.value.replace(',', '.').replace(/[^\d.]/g, '')) || 0)} />
}
export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (T | { v: T; l: string })[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.v, l = typeof o === 'string' ? o : o.l
        return <button type="button" key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>
      })}
    </div>
  )
}
export function Stepper({ value, onChange, min = 0, step = 1 }: { value: number; onChange: (n: number) => void; min?: number; step?: number }) {
  return (
    <div className="stepper">
      <button type="button" className="round big" aria-label="Menos" onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <output>{value}</output>
      <button type="button" className="round big" aria-label="Más" onClick={() => onChange(value + step)}>+</button>
    </div>
  )
}
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {title && <h2 className="sheet-title">{title}</h2>}
        {children}
      </div>
    </div>
  )
}
export function Confirm({ open, title, text, ok = 'Confirmar', danger, onOk, onClose }: { open: boolean; title: string; text?: string; ok?: string; danger?: boolean; onOk: () => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {text && <p className="muted center">{text}</p>}
      <button className={danger ? 'danger' : 'primary'} onClick={() => { onOk(); onClose() }}>{ok}</button>
      <button className="ghost" onClick={onClose}>Cancelar</button>
    </Sheet>
  )
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>
export const Dot = ({ name, photo }: { name: string; photo?: string }) => {
  const hues = [48, 12, 140, 270, 200, 340]
  const h = hues[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % hues.length]
  return photo ? <img className="thumb" src={photo} alt="" /> : <span className="thumb" style={{ background: `hsl(${h} 70% 85%)` }}>{name.replace(/^Waffle\s+/i, '').slice(0, 1).toUpperCase()}</span>
}

/* ---------- Gráfico de barras y calendario ---------- */
export function Bars({ data, two }: { data: { label: string; a: number; b?: number }[]; two?: boolean }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b ?? 0]))
  if (!data.length) return <Empty>Aún no hay datos este mes.</Empty>
  return (
    <div className="bars" role="img" aria-label="Gráfico de barras por día">
      {data.map((d) => (
        <div key={d.label}>
          <div className="cols">
            <i style={{ height: `${Math.max(3, (d.a / max) * 100)}%` }} title={money(d.a)} />
            {two && <i className="alt" style={{ height: `${Math.max(3, ((d.b ?? 0) / max) * 100)}%` }} title={money(d.b ?? 0)} />}
          </div>
          <small>{d.label}</small>
        </div>
      ))}
    </div>
  )
}
export function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const [y, m] = month.split('-').map(Number)
  const shift = (n: number) => onChange(new Date(y, m - 1 + n, 1).toLocaleDateString('sv-SE').slice(0, 7))
  const t = new Date(y, m - 1, 1).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })
  return (
    <div className="monthnav">
      <button className="round" aria-label="Mes anterior" onClick={() => shift(-1)}>‹</button>
      <b>{t[0].toUpperCase() + t.slice(1)}</b>
      <button className="round" aria-label="Mes siguiente" onClick={() => shift(1)}>›</button>
    </div>
  )
}
export function Calendar({ month, marked, selected, onPick }: { month: string; marked: Record<string, number>; selected?: string; onPick?: (d: string) => void }) {
  const [y, m] = month.split('-').map(Number)
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const n = new Date(y, m, 0).getDate()
  return (
    <div className="calendar">
      {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <small key={i}>{d}</small>)}
      {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
      {Array.from({ length: n }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`
        const on = marked[date] !== undefined
        return <button key={date} type="button" disabled={!on} className={`${on ? 'worked' : ''} ${selected === date ? 'sel' : ''}`} aria-label={`${i + 1}${on ? `, vendido ${money(marked[date])}` : ''}`} onClick={() => onPick?.(date)}>{i + 1}</button>
      })}
    </div>
  )
}

/* ---------- Utilidades de negocio ---------- */
export const PAYS: Pay[] = ['Efectivo', 'Transferencia', 'Tarjeta']
export const byPay = (sales: Rec<'sale'>[], p: Pay) => sum(sales.filter((s) => s.pay === p), (s) => s.total)
export const timeOf = (at: number) => new Date(at).toLocaleTimeString('es-CL', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ')
export const fdate = (d: string) => d.split('-').reverse().join('/')
export function usePersistent<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => { try { const s = sessionStorage.getItem(key); return s ? JSON.parse(s) : init } catch { return init } })
  return [v, (n: T) => { setV(n); try { sessionStorage.setItem(key, JSON.stringify(n)) } catch { /* sin almacenamiento */ } }] as const
}
export async function photoFrom(file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 520 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.78)
}
export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type }))
  a.download = name; a.click(); URL.revokeObjectURL(a.href)
}
export const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')