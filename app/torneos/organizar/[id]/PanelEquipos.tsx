'use client'

import { useState } from 'react'
import { LARGO_T, llamar, type EquipoT } from '@/lib/torneos'
import { Escudo } from '../../Vistas'
import type { Contexto } from './Panel'
import styles from '../../torneos.module.css'

const ESTADO_JUGADOR = { aceptado: 'aceptó', invitado: 'falta que acepte', rechazado: 'no juega' }

// Los equipos: las postulaciones por responder, los aceptados con su lista y los que quedaron afuera
export default function PanelEquipos({ ctx }: { ctx: Contexto }) {
  const { d, supabase, hacer, trabajando } = ctx
  const [rechazando, setRechazando] = useState<number | null>(null)
  const [motivo, setMotivo] = useState('')
  const t = d.torneo
  const enInscripcion = t.estado === 'inscripcion'
  const postulados = d.equipos.filter(e => e.estado === 'postulado')
  const aceptados = d.equipos.filter(e => e.estado === 'aceptado')
  const afuera = d.equipos.filter(e => e.estado === 'rechazado' || e.estado === 'retirado')

  const responder = async (equipo: number, acepta: boolean) => {
    const bien = await hacer(() => llamar(supabase, 'responder_postulacion_torneo', {
      p_equipo: equipo, p_acepta: acepta, p_motivo: acepta ? null : motivo,
    }))
    if (bien) {
      setRechazando(null)
      setMotivo('')
    }
  }

  const lista = (e: EquipoT) => {
    const confirmados = e.jugadores.filter(j => j.estado === 'aceptado').length
    return (
      <>
        <p className={`${styles.ayuda} ${confirmados < t.jugadoresMin ? styles.falta : ''}`}>
          {confirmados} de {e.jugadores.length} aceptaron estar en la lista (mínimo {t.jugadoresMin}).
        </p>
        <div className={styles.listaChica}>
          {e.jugadores.map((j, i) => (
            <span key={j.id ?? i} className={j.estado === 'aceptado' ? styles.si : j.estado === 'rechazado' ? styles.no : ''}>
              {j.nombre}{j.menor ? ' (menor)' : ''}: {ESTADO_JUGADOR[j.estado ?? 'invitado']}
            </span>
          ))}
        </div>
      </>
    )
  }

  const paraRechazar = (e: EquipoT, texto: string) => rechazando === e.id ? (
    <div className={styles.form}>
      <label className={styles.campo}>
        <span className={styles.etiqueta}>Motivo (opcional, se lo ve el admin del equipo)</span>
        <input className={styles.input} value={motivo} maxLength={LARGO_T.motivo} onChange={ev => setMotivo(ev.target.value)} />
      </label>
      <div className={styles.acciones}>
        <button className={styles.botonPeligro} disabled={trabajando} onClick={() => responder(e.id, false)}>{texto}</button>
        <button className={styles.botonSec} disabled={trabajando} onClick={() => setRechazando(null)}>Cancelar</button>
      </div>
    </div>
  ) : null

  return (
    <>
      {t.estado === 'borrador' && (
        <p className={styles.ayuda}>Cuando publiques el torneo, acá van a aparecer los equipos que se anoten.</p>
      )}

      {postulados.length > 0 && (
        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Por responder</h2>
          {postulados.map(e => (
            <div key={e.id} className={`${styles.card} ${styles.cardOro}`}>
              <div className={styles.cardCabeza}>
                <Escudo equipo={e} grande />
                <span className={styles.cardTitulo}>{e.nombre}</span>
              </div>
              {lista(e)}
              {paraRechazar(e, 'No aceptarlo') ?? (
                <div className={styles.acciones}>
                  <button className={styles.boton} disabled={trabajando || !enInscripcion} onClick={() => responder(e.id, true)}>Aceptar</button>
                  <button className={styles.botonSec} disabled={trabajando || !enInscripcion} onClick={() => { setMotivo(''); setRechazando(e.id) }}>
                    No aceptar
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      <section className={styles.seccion}>
        <h2 className={styles.seccionTitulo}>Aceptados ({aceptados.length} de {t.cupo})</h2>
        {aceptados.length === 0 && <p className={styles.ayuda}>Todavía no aceptaste a ningún equipo.</p>}
        {aceptados.map(e => (
          <div key={e.id} className={styles.card}>
            <div className={styles.cardCabeza}>
              <Escudo equipo={e} grande />
              <span className={styles.cardTitulo}>{e.nombre}</span>
            </div>
            {lista(e)}
            {enInscripcion && (paraRechazar(e, 'Sacarlo del torneo') ?? (
              <button className={styles.linkBoton} disabled={trabajando} onClick={() => { setMotivo(''); setRechazando(e.id) }}>
                Sacarlo del torneo
              </button>
            ))}
          </div>
        ))}
      </section>

      {afuera.length > 0 && (
        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Quedaron afuera</h2>
          <div className={styles.lista}>
            {afuera.map(e => (
              <div key={e.id} className={styles.listaFila}>
                <Escudo equipo={e} />
                <div className={styles.listaTexto}>
                  <b>{e.nombre}</b>
                  <span>{e.estado === 'retirado' ? 'Se bajó' : `No aceptado${e.motivo ? `: ${e.motivo}` : ''}`}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
