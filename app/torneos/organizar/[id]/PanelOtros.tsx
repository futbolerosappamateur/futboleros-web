'use client'

import { useState } from 'react'
import { LARGO_T, llamar, type SedeT } from '@/lib/torneos'
import type { Contexto } from './Panel'
import styles from '../../torneos.module.css'

type SedeEnForm = { id: number | null; nombre: string; direccion: string; mapa: string; canchas: string }
const SEDE_NUEVA: SedeEnForm = { id: null, nombre: '', direccion: '', mapa: '', canchas: '1' }

// Las sedes del torneo: dónde se juega y cuántas canchas tiene cada una. Las carga el organizador; no hay reservas
// ni cobros: sirven para decir en qué cancha va cada partido y avisar si dos se pisan
export function Sedes({ ctx }: { ctx: Contexto }) {
  const { d, supabase, hacer, trabajando } = ctx
  const [form, setForm] = useState<SedeEnForm | null>(null)
  const cerrado = d.torneo.estado === 'terminado' || d.torneo.estado === 'cancelado'

  const guardar = async () => {
    if (!form) return
    const bien = await hacer(() => llamar(supabase, 'guardar_sede_torneo', {
      p_torneo: d.torneo.id, p_id: form.id,
      p_datos: { nombre: form.nombre, direccion: form.direccion, mapa: form.mapa, canchas: Number(form.canchas) || 1 },
    }))
    if (bien) setForm(null)
  }

  const borrar = async (s: SedeT) => {
    if (!(await ctx.confirmar(`¿Borrar la sede ${s.nombre}? Los partidos que la tenían quedan sin sede.`, { aceptar: 'Sí, borrarla', peligro: true }))) return
    hacer(() => llamar(supabase, 'borrar_sede_torneo', { p_sede: s.id }))
  }

  return (
    <section className={styles.seccion}>
      <p className={styles.texto}>
        Cargá los lugares donde se juega y cuántas canchas tiene cada uno. Después, en el fixture, le ponés a cada
        partido el día, la hora, la sede y la cancha.
      </p>
      <div className={styles.lista}>
        {d.sedes.map(s => (
          <div key={s.id} className={styles.listaFila}>
            <div className={styles.listaTexto}>
              <b>{s.nombre}</b>
              <span>{[s.direccion, `${s.canchas} cancha${s.canchas !== 1 ? 's' : ''}`].filter(Boolean).join(' · ')}</span>
            </div>
            {!cerrado && (
              <div className={styles.accionesPartido}>
                <button className={styles.botonChico} disabled={trabajando}
                  onClick={() => setForm({ id: s.id, nombre: s.nombre, direccion: s.direccion ?? '', mapa: s.mapa ?? '', canchas: String(s.canchas) })}>
                  Editar
                </button>
                <button className={styles.linkBoton} disabled={trabajando} onClick={() => borrar(s)}>Borrar</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {d.sedes.length === 0 && <p className={styles.ayuda}>Todavía no cargaste ninguna sede.</p>}

      {form ? (
        <div className={styles.form}>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Nombre</span>
            <input className={styles.input} value={form.nombre} maxLength={LARGO_T.sede} placeholder="Complejo El Potrero"
              onChange={e => setForm({ ...form, nombre: e.target.value })} />
          </label>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Dirección (opcional)</span>
            <input className={styles.input} value={form.direccion} maxLength={LARGO_T.direccion}
              onChange={e => setForm({ ...form, direccion: e.target.value })} />
          </label>
          <div className={styles.dosCol}>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Link del mapa (opcional)</span>
              <input className={styles.input} value={form.mapa} maxLength={LARGO_T.mapa} placeholder="https://maps.app.goo.gl/…"
                onChange={e => setForm({ ...form, mapa: e.target.value })} />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Canchas (1 a 20)</span>
              <input className={styles.input} inputMode="numeric" value={form.canchas}
                onChange={e => setForm({ ...form, canchas: e.target.value.replace(/\D/g, '').slice(0, 2) })} />
            </label>
          </div>
          <div className={styles.acciones}>
            <button className={styles.boton} disabled={trabajando || !form.nombre.trim()} onClick={guardar}>Guardar sede</button>
            <button className={styles.botonSec} disabled={trabajando} onClick={() => setForm(null)}>Cancelar</button>
          </div>
        </div>
      ) : !cerrado && d.sedes.length < 10 && (
        <div className={styles.acciones}>
          <button className={styles.botonSec} disabled={trabajando} onClick={() => setForm(SEDE_NUEVA)}>Agregar una sede</button>
        </div>
      )}
    </section>
  )
}

// Los colaboradores: cuentas que pueden cargar los resultados (planilleros, árbitros). Se suman por su @usuario
export function Colaboradores({ ctx }: { ctx: Contexto }) {
  const { d, supabase, hacer, trabajando } = ctx
  const [usuario, setUsuario] = useState('')

  const sumar = async () => {
    const bien = await hacer(() => llamar(supabase, 'sumar_colaborador_torneo', { p_torneo: d.torneo.id, p_username: usuario }))
    if (bien) setUsuario('')
  }

  return (
    <section className={styles.seccion}>
      <h2 className={styles.seccionTitulo}>Quién carga los resultados</h2>
      <p className={styles.ayuda}>Además de vos, las cuentas que sumes acá pueden cargar los resultados (un planillero, un árbitro).</p>
      <div className={styles.lista}>
        {d.colaboradores.map(c => (
          <div key={c.id} className={styles.listaFila}>
            <div className={styles.listaTexto}>
              <b>{c.nombre}</b>
              {c.username && <span>@{c.username}</span>}
            </div>
            <button className={styles.linkBoton} disabled={trabajando}
              onClick={() => hacer(() => llamar(supabase, 'quitar_colaborador_torneo', { p_torneo: d.torneo.id, p_usuario: c.id }))}>
              Quitar
            </button>
          </div>
        ))}
      </div>
      {d.torneo.estado !== 'cancelado' && d.colaboradores.length < 10 && (
        <div className={styles.filaForm}>
          <input className={styles.input} value={usuario} maxLength={LARGO_T.usuario} placeholder="@usuario" autoCapitalize="none"
            autoCorrect="off" onChange={e => setUsuario(e.target.value)} />
          <button className={styles.botonSec} disabled={trabajando || usuario.replace('@', '').trim().length < 2} onClick={sumar}>Sumar</button>
        </div>
      )}
    </section>
  )
}
