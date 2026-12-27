import { useState } from 'react'
import { costOf, money, num, put, remove, sum, useDb, type Kinds, type Rec } from '../store'
import { Card, Confirm, Dot, Empty, Field, Num, Page, Row, back, go, photoFrom } from '../ui'

export function Menus({ id, edit }: { id?: string; edit: boolean }) {
  const { list } = useDb()
  const products = list('product')
  const supplies = list('supply')
  if (id === 'nuevo') return <Editor key="n" supplies={supplies} />
  const p = products.find((x) => x.id === id)
  if (!id) return <Entrada />
  if (id && p && edit) return <Editor key={p.id} p={p} supplies={supplies} />
  if (id && p) return <Detalle p={p} supplies={supplies} />
  return (
    <Page title="Menús" back="/menus">
      {!products.length && <Empty>Aún no hay menús.</Empty>}
      {products.map((x) => (
        <button key={x.id} className="item" onClick={() => go(`/menus/${x.id}`)}>
          <Dot name={x.name} photo={x.photo} />
          <span><b>{x.name}</b><small>{x.detail || x.recipe.map((u) => supplies.find((s) => s.id === u.supplyId)?.name).filter(Boolean).join(', ')}</small></span><b>{money(x.price)}</b>
        </button>
      ))}
    </Page>
  )
}

function Entrada() {
  return (
    <Page title="Menús" back="/">
      <div className="entrada">
        <button className="ghost white" onClick={() => go('/menus/lista')}>Ver menú</button>
        <button className="pinkbtn" onClick={() => go('/menus/nuevo')}>+ Crear menú</button>
      </div>
    </Page>
  )
}

function Detalle({ p, supplies }: { p: Rec<'product'>; supplies: Rec<'supply'>[] }) {
  const cost = costOf(p, supplies)
  return (
    <Page title="Menú" back="/menus/lista">
      <div className="photo">{p.photo ? <img src={p.photo} alt={p.name} /> : <span>imagen producto</span>}</div>
      <h2 className="big left">{p.name}</h2>
      <h3 className="price">{money(p.price)}</h3>
      {p.detail && <p className="muted">{p.detail}</p>}
      <Card title="Ingredientes">
        {p.recipe.map((u) => { const s = supplies.find((x) => x.id === u.supplyId); return <Row key={u.supplyId} label={s?.name ?? 'Insumo eliminado'} value={`${num(u.qty)} ${s?.unit ?? ''}`} /> })}
        {p.extraCost > 0 && <Row label="Otros costos" value={money(p.extraCost)} />}
        <hr />
        <Row label="Cuesta hacerlo" value={money(Math.round(cost))} />
        <Row label="Ganancia por unidad" value={`${money(Math.round(p.price - cost))} (${p.price ? Math.round(((p.price - cost) / p.price) * 100) : 0}%)`} bold />
      </Card>
      <button className="ghost" onClick={() => go(`/menus/${p.id}/editar`)}>Editar</button>
    </Page>
  )
}

function Editor({ p, supplies }: { p?: Rec<'product'>; supplies: Rec<'supply'>[] }) {
  const [v, setV] = useState<Kinds['product']>(p ? { ...p } : { name: '', price: 0, detail: '', extraCost: 0, recipe: [] })
  const [del, setDel] = useState(false)
  const set = (k: Partial<Kinds['product']>) => setV({ ...v, ...k })
  const upd = (i: number, k: Partial<Kinds['product']['recipe'][0]>) => set({ recipe: v.recipe.map((u, j) => (j === i ? { ...u, ...k } : u)) })
  const ok = v.name.trim() && v.price > 0
  return (
    <Page title={p ? 'Editar menú' : 'Crear menú'} back>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); const { id: _i, ...data } = v as any; const nid = put('product', { ...data, name: v.name.trim(), recipe: v.recipe.filter((u) => u.supplyId && u.qty > 0) }, p?.id); go(`/menus/${nid}`) }}>
        <label className="photo edit">
          {v.photo ? <img src={v.photo} alt="Foto del menú" /> : <span>Agregar foto</span>}
          <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ photo: await photoFrom(f).catch(() => v.photo) }) }} />
        </label>
        {v.photo && <button type="button" className="link" onClick={() => set({ photo: undefined })}>Quitar foto</button>}
        <Card>
          <Field label="Nombre"><input value={v.name} placeholder="Ej: Waffle Luna" onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Precio"><Num value={v.price} onChange={(n) => set({ price: n })} /></Field>
          <Field label="Detalle"><input value={v.detail} placeholder="Salsas, decoración…" onChange={(e) => set({ detail: e.target.value })} /></Field>
        </Card>
        <Card title="Ingredientes">
          {!supplies.length && <p className="muted small">Primero agrega insumos en <a href="#/insumos">Insumos</a>.</p>}
          {v.recipe.map((u, i) => {
            const s = supplies.find((x) => x.id === u.supplyId)
            return (
              <div className="ing" key={i}>
                <select value={u.supplyId} aria-label="Ingrediente" onChange={(e) => upd(i, { supplyId: e.target.value })}>
                  <option value="">Elegir…</option>{supplies.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <Num value={u.qty} aria-label="Cantidad" onChange={(n) => upd(i, { qty: n })} /><em>{s?.unit ?? ''}</em>
                <button type="button" className="round sm" aria-label="Quitar" onClick={() => set({ recipe: v.recipe.filter((_, j) => j !== i) })}>×</button>
              </div>
            )
          })}
          <button type="button" className="ghost" onClick={() => set({ recipe: [...v.recipe, { supplyId: '', qty: 0 }] })}>+ Agregar ingrediente</button>
          <Field label="Otros costos por unidad"><Num value={v.extraCost} onChange={(n) => set({ extraCost: n })} /></Field>
          <Row label="Costo estimado" value={money(Math.round(costOf(v, supplies)))} bold />
        </Card>
        <button className="primary" disabled={!ok}>Guardar menú</button>
        {p && <button type="button" className="danger-ghost" onClick={() => setDel(true)}>Eliminar menú</button>}
        <button type="button" className="ghost" onClick={() => back('/menus')}>Cancelar</button>
      </form>
      <Confirm open={del} danger title="¿Eliminar este menú?" text="Las ventas ya hechas se mantienen." ok="Eliminar" onOk={() => { remove(p!.id); go('/menus/lista') }} onClose={() => setDel(false)} />
    </Page>
  )
}