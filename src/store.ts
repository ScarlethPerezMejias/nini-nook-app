import { createClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'

export type Pay = 'Efectivo' | 'Transferencia' | 'Tarjeta'
export type Use = { supplyId: string; qty: number }
export type Worker = { id: string; name: string; role: string; share: number; invest: number }
export type Account = { id: string; alias: string; holder: string; rut: string; bank: string; type: string; number: string; email: string }
export type BuyItem = { name: string; supplyId?: string; packs: number; price: number }
export type Kinds = {
  supply: { name: string; group: string; unit: string; pack: number; packPrice: number; min: number }
  product: { name: string; price: number; detail: string; photo?: string; extraCost: number; recipe: Use[] }
  day: { date: string; place: string; cash0: number; closed: boolean; menuIds: string[]; workerIds: string[]; counted?: number; notes?: string }
  sale: { dayId: string; productId: string; name: string; qty: number; total: number; pay: Pay; account?: string; uses: Use[]; at: number }
  move: { supplyId: string; qty: number; reason: string; date: string }
  expense: { date: string; concept: string; amount: number; category: string; dayId?: string; purchaseId?: string }
  purchase: { date: string; items: BuyItem[]; total: number }
  want: { name: string; price: number }
  profile: { biz: string; tagline: string; phone: string; phones?: string[]; instagram: string; city: string; budget0: number; budgetNote: string; reinvest: number; workers: Worker[]; accounts: Account[] }
}
export type Kind = keyof Kinds
export type Rec<K extends Kind = Kind> = Kinds[K] & { id: string }
type Row = { id: string; kind: Kind; data: any; deleted: boolean; updated_at: number; dirty?: boolean }

const KEY = 'nini-nook-v2'
const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabase = url && anon ? createClient(url, anon) : null

function load(): { rows: Record<string, Row>; cursor: string } {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return JSON.parse(saved)
  } catch { /* almacenamiento no disponible o dañado */ }
  return { rows: {}, cursor: '1970-01-01T00:00:00Z' }
}

let db = load()
let status = supabase ? 'Conectando' : 'Solo en este dispositivo'
let storageFailed = false
const shown = () => (storageFailed ? `${status} · No se pudo guardar en el dispositivo` : status)
let snapshot = { rows: db.rows, status: shown() }
const listeners = new Set<() => void>()

function emit() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); storageFailed = false } catch { storageFailed = true }
  snapshot = { rows: db.rows, status: shown() }
  listeners.forEach((l) => l())
}

export function useDb() {
  const { rows, status } = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => snapshot)
  const list = <K extends Kind>(kind: K): Rec<K>[] =>
    Object.values(rows).filter((r) => r.kind === kind && !r.deleted).map((r) => ({ ...r.data, id: r.id }))
  const pending = Object.values(rows).filter((r) => r.dirty).length
  return { list, status, pending }
}

export function uid(): string {
  const c = globalThis.crypto as Crypto | undefined
  if (c?.randomUUID) return c.randomUUID()
  const b = new Uint8Array(16)
  if (c?.getRandomValues) c.getRandomValues(b); else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`
}

export function put<K extends Kind>(kind: K, data: Kinds[K], id: string = uid()) {
  const { id: _, ...clean } = data as any
  db = { ...db, rows: { ...db.rows, [id]: { id, kind, data: clean, deleted: false, updated_at: Date.now(), dirty: true } } }
  emit()
  void sync()
  return id
}

export function remove(id: string) {
  const row = db.rows[id]
  if (!row) return
  db = { ...db, rows: { ...db.rows, [id]: { ...row, deleted: true, updated_at: Date.now(), dirty: true } } }
  emit()
  void sync()
}

let syncing = false
let again = false
export async function sync() {
  if (!supabase) return
  if (syncing) { again = true; return }
  syncing = true
  try {
    const { data: auth } = await supabase.auth.getSession()
    if (!auth.session) return
    const dirty = Object.values(db.rows).filter((r) => r.dirty)
    if (dirty.length) {
      const { error } = await supabase.from('records').upsert(dirty.map(({ dirty: _, ...r }) => r))
      if (error) throw error
      const rows = { ...db.rows }
      for (const sent of dirty) if (rows[sent.id].updated_at === sent.updated_at) rows[sent.id] = { ...rows[sent.id], dirty: false }
      db = { ...db, rows }
    }
    // Se retrocede un minuto para no saltarse escrituras que terminaron tarde
    const since = new Date(Math.max(0, Date.parse(db.cursor) - 60_000)).toISOString()
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('records').select('*').gt('server_at', since)
        .order('server_at').order('id').range(from, from + 999)
      if (error) throw error
      const rows = { ...db.rows }
      let cursor = db.cursor
      for (const { server_at, ...r } of data) {
        const mine = rows[r.id]
        if (!mine || !mine.dirty || r.updated_at >= mine.updated_at) rows[r.id] = r as Row
        if (Date.parse(server_at) > Date.parse(cursor)) cursor = server_at
      }
      db = { rows, cursor }
      if (data.length < 1000) break
    }
    status = 'Sincronizado'
  } catch (e) {
    const msg = e instanceof Error ? e.message : (e as { message?: string })?.message
    status = navigator.onLine ? `Error al sincronizar: ${msg ?? 'desconocido'}` : 'Sin conexión, guardado en el dispositivo'
  } finally {
    syncing = false
    emit()
    if (again) { again = false; void sync() }
  }
}

if (supabase) {
  window.addEventListener('online', () => void sync())
  setInterval(() => void sync(), 15_000)
}

const BK = 'nini-nook-last-backup'
export const lastBackup = () => { try { return Number(localStorage.getItem(BK)) || 0 } catch { return 0 } }
try { void navigator.storage?.persist?.() } catch { /* sin soporte */ }

export function exportData() {
  try { localStorage.setItem(BK, String(Date.now())) } catch { /* sin almacenamiento */ }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db.rows)], { type: 'application/json' }))
  a.download = `nini-nook-respaldo-${today()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

export async function importData(file: File) {
  const rows = JSON.parse(await file.text()) as Record<string, Row>
  if (!Object.values(rows).every((r) => r.id && r.kind && r.data)) throw new Error('Archivo no válido')
  const now = Date.now()
  db = { ...db, rows: { ...db.rows, ...Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, { ...r, updated_at: now, dirty: true }])) } }
  emit()
  void sync()
}

export const today = () => new Date().toLocaleDateString('sv-SE')
export const money = (n: number) => (n < 0 ? '-' : '') + new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(Math.abs(n))
export const num = (n: number) => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 }).format(n)
export const niceDate = (d: string) => new Date(d + 'T12:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })
export const sum = <T,>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + f(x), 0)

export function stockOf(supplyId: string, moves: Rec<'move'>[], sales: Rec<'sale'>[]) {
  return sum(moves.filter((m) => m.supplyId === supplyId), (m) => m.qty)
    - sum(sales.flatMap((s) => s.uses).filter((u) => u.supplyId === supplyId), (u) => u.qty)
}

export function costOf(p: Kinds['product'], supplies: Rec<'supply'>[]) {
  return p.extraCost + sum(p.recipe, (u) => {
    const s = supplies.find((x) => x.id === u.supplyId)
    return s ? (s.packPrice / s.pack) * u.qty : 0
  })
}

export const PROFILE_ID = 'profile'
export const emptyProfile: Kinds['profile'] = { biz: 'Nini Nook', tagline: 'Waffles personalizados', phone: '', phones: [], instagram: '', city: '', budget0: 0, budgetNote: '', reinvest: 20, workers: [], accounts: [] }
export function profileOf(rows: Rec<'profile'>[]) { return { ...emptyProfile, ...(rows[0] ?? {}) } as Kinds['profile'] }
export const saveProfile = (p: Kinds['profile']) => put('profile', p, PROFILE_ID)

export function resetAll() {
  db = { rows: Object.fromEntries(Object.entries(db.rows).map(([k, r]) => [k, { ...r, deleted: true, updated_at: Date.now(), dirty: true }])), cursor: db.cursor }
  emit(); void sync()
}

export function loadExamples() {
  const d = today()
  const add = (name: string, group: string, unit: string, pack: number, packPrice: number, min: number, stock: number) => {
    const id = put('supply', { name, group, unit, pack, packPrice, min })
    put('move', { supplyId: id, qty: stock, reason: 'Stock inicial', date: d })
    return id
  }
  const mix = add('Mezcla', 'Ingredientes', 'g', 1000, 2200, 1500, 4000)
  const choco = add('Chocolate', 'Ingredientes', 'g', 1000, 8900, 500, 800)
  const box = add('Cajas', 'Envases y papel', 'u', 100, 6000, 50, 45)
  add('Servilletas', 'Envases y papel', 'u', 500, 2500, 100, 300)
  add('Gas', 'Gas y otros', '%', 100, 12000, 25, 60)
  for (const [name, price, detail] of [['Waffle Hello Kitty', 3500, 'Moño de chocolate'], ['Waffle Kuromi', 3500, 'Chocolate y frutilla'], ['Waffle Mymelody', 4000, 'Crema y frutilla'], ['Waffle Cinnamoroll', 4000, 'Nube de crema']] as const)
    put('product', { name, price, detail, extraCost: 350, recipe: [{ supplyId: mix, qty: 120 }, { supplyId: choco, qty: 20 }, { supplyId: box, qty: 1 }] })
}