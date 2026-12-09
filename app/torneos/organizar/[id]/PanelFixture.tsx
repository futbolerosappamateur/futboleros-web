'use client'

import { useMemo, useState } from 'react'
import { llamar, type Formato, type PartidoT } from '@/lib/torneos'
import { choquesDeHorario, fixtureEliminacion, fixtureLiga, mezclar, type PartidoFixture } from '@/lib/torneos-fixture'
import { Fixture } from '../../Vistas'
import type { Contexto } from './Panel'
import styles from '../../torneos.module.css'

// Lo que se carga de un jugador en un partido
type Fila = { juega: boolean; goles: number; amarillas: number; roja: boolean }

type Edicion =
  | { tipo: 'horario'; id: number; fecha: string; hora: string; sede: string; cancha: string }
  | { tipo: 'resultado'; id: number; gl: string; gv: string; pl: string; pv: string; filas: Record<string, Fila> }

// El fixture del sorteo, con la forma de los partidos ya guardados, para mostrarlo antes de confirmarlo
const comoPartidos = (fixture: PartidoFixture[], fase: Formato): PartidoT[] => fixture.map((p, i) => ({
  id: -(i + 1), fase, ronda: p.ronda, orden: p.orden, local: p.local, visitante: p.visitante, fecha: null, hora: null,
  sede: null, cancha: null, estado: 'pendiente', golesLocal: null, golesVisitante: null, penalesLocal: null,
  penalesVisitante: null, ganador: null, sigueEn: null, sigueComo: null, stats: [],
}))

const soloNumero = (texto: string, largo = 2) => texto.replace(/\D/g, '').slice(0, largo)

export default function PanelFixture({ ctx }: { ctx: Contexto }) {
  const { d, supabase, hacer, trabajando, confirmar } = ctx
  const t = d.torneo
  const dueno = d.rol === 'organizador'
  const [orden, setOrden] = useState<number[] | null>(null)
  const [edicion, setEdicion] = useState<Edicion | null>(null)
  const [errorLocal, setErrorLocal] = useState<string | null>(null)

  const aceptados = useMemo(() => d.equipos.filter(e => e.estado === 'aceptado'), [d.equipos])
  const postulados = d.equipos.filter(e => e.estado === 'postulado').length
  const jugados = d.partidos.filter(p => p.estado === 'jugado').length
  const choques = useMemo(() => choquesDeHorario(d.partidos), [d.partidos])

  // El sorteo vale mientras los equipos sean los mismos
  const sorteo = orden && orden.length === aceptados.length && orden.every(id => aceptados.some(e => e.id === id)) ? orden : null
  const fixture = useMemo(
    () => (sorteo ? (t.formato === 'liga' ? fixtureLiga(sorteo, t.idaYVuelta) : fixtureEliminacion(sorteo)) : null),
    [sorteo, t.formato, t.idaYVuelta],
  )

  const sortear = () => setOrden(mezclar(aceptados.map(e => e.id)))

  const empezar = async () => {
    if (!fixture) return
    const aviso = `Se cierra la inscripción y empieza el torneo con ${aceptados.length} equipos.`
      + (postulados > 0 ? ` Las postulaciones sin responder (${postulados}) quedan afuera.` : '')
    if (!(await confirmar(`${aviso} ¿Seguimos?`, { aceptar: 'Sí, empezar' }))) return
    const bien = await hacer(() => llamar(supabase, 'guardar_fixture_torneo', { p_torneo: t.id, p_partidos: fixture }))
    if (bien) setOrden(null)
  }

  const deshacer = async () => {
    if (!(await confirmar('¿Deshacer el sorteo? Se borra el fixture y el torneo vuelve a la inscripción.', { aceptar: 'Sí, deshacerlo', peligro: true }))) return
    hacer(() => llamar(supabase, 'cambiar_estado_torneo', { p_torneo: t.id, p_estado: 'inscripcion' }))
  }

  // ── Antes de empezar ──
  if (t.estado === 'borrador') {
    return <p className={styles.ayuda}>Primero publicá el torneo y aceptá a los equipos: después se sortea el fixture.</p>
  }
  if (t.estado === 'cancelado') return <p className={styles.ayuda}>El torneo se canceló.</p>

  if (t.estado === 'inscripcion') {
    if (!dueno) return <p className={styles.ayuda}>El torneo todavía no empezó.</p>
    if (aceptados.length < 2) {
      return <p className={styles.ayuda}>Para sortear el fixture hacen falta al menos 2 equipos aceptados (hay {aceptados.length}).</p>
    }
    return (
      <section className={styles.seccion}>
        <p className={styles.texto}>
          {t.formato === 'liga'
            ? `Liga con ${aceptados.length} equipos, todos contra todos${t.idaYVuelta ? ', ida y vuelta' : ''}.`
            : `Eliminación directa con ${aceptados.length} equipos.${(aceptados.length & (aceptados.length - 1)) !== 0 ? ' Como no son 2, 4, 8, 16 o 32, algunos pasan de largo la primera ronda (sale del sorteo).' : ''}`}
          {' '}El sorteo define el orden; se puede repetir hasta que lo confirmes.
        </p>
        <div className={styles.acciones}>
          <button className={fixture ? styles.botonSec : styles.boton} disabled={trabajando} onClick={sortear}>
            {fixture ? 'Sortear de nuevo' : 'Sortear'}
          </button>
          {fixture && (
            <button className={styles.boton} disabled={trabajando} onClick={empezar}>
              {trabajando ? 'Guardando…' : 'Confirmar y empezar el torneo'}
            </button>
          )}
        </div>
        {fixture && <Fixture detalle={{ ...d, partidos: comoPartidos(fixture, t.formato) }} />}
      </section>
    )
  }

  // ── Con el torneo en juego (o terminado) ──
  const enJuego = t.estado === 'en_juego'
  const plantel = (equipo: number | null) =>
    (d.equipos.find(e => e.id === equipo)?.jugadores ?? []).filter(j => j.estado === 'aceptado' && j.id)

  const abrirHorario = (p: PartidoT) => {
    setErrorLocal(null)
    setEdicion({
      tipo: 'horario', id: p.id, fecha: p.fecha ?? '', hora: p.hora ?? '',
      sede: p.sede != null ? String(p.sede) : d.sedes.length === 1 ? String(d.sedes[0].id) : '',
      cancha: p.cancha != null ? String(p.cancha) : '',
    })
  }

  const abrirResultado = (p: PartidoT) => {
    setErrorLocal(null)
    const filas: Record<string, Fila> = {}
    // Un resultado nuevo arranca con toda la lista jugando; al corregir, con lo que ya estaba cargado
    for (const j of [...plantel(p.local), ...plantel(p.visitante)]) {
      filas[j.id as string] = { juega: p.estado !== 'jugado', goles: 0, amarillas: 0, roja: false }
    }
    for (const s of p.stats) {
      if (s.id && filas[s.id]) filas[s.id] = { juega: true, goles: s.goles, amarillas: s.amarillas, roja: s.rojas > 0 }
    }
    setEdicion({
      tipo: 'resultado', id: p.id, gl: p.golesLocal != null ? String(p.golesLocal) : '',
      gv: p.golesVisitante != null ? String(p.golesVisitante) : '',
      pl: p.penalesLocal != null ? String(p.penalesLocal) : '', pv: p.penalesVisitante != null ? String(p.penalesVisitante) : '',
      filas,
    })
  }

  const guardarHorario = async (e: Extract<Edicion, { tipo: 'horario' }>) => {
    const bien = await hacer(() => llamar(supabase, 'programar_partido_torneo', {
      p_partido: e.id, p_fecha: e.fecha || null, p_hora: e.hora || null,
      p_sede: e.sede ? Number(e.sede) : null, p_cancha: e.sede && e.cancha ? Number(e.cancha) : null,
    }))
    if (bien) setEdicion(null)
  }

  const guardarResultado = async (e: Extract<Edicion, { tipo: 'resultado' }>, p: PartidoT) => {
    if (e.gl === '' || e.gv === '') {
      setErrorLocal('Cargá los goles de los dos equipos.')
      return
    }
    const [gl, gv] = [Number(e.gl), Number(e.gv)]
    const conPenales = p.fase === 'eliminacion' && gl === gv
    if (conPenales && (e.pl === '' || e.pv === '' || e.pl === e.pv)) {
      setErrorLocal('En la eliminación no hay empate: cargá los penales (no pueden quedar iguales).')
      return
    }
    const golesDe = (equipo: number | null) =>
      plantel(equipo).reduce((suma, j) => suma + (e.filas[j.id as string]?.juega ? e.filas[j.id as string].goles : 0), 0)
    if (golesDe(p.local) > gl || golesDe(p.visitante) > gv) {
      setErrorLocal('Los goles de los jugadores no pueden pasar los del equipo.')
      return
    }
    setErrorLocal(null)
    const stats = Object.entries(e.filas).filter(([, f]) => f.juega)
      .map(([usuario, f]) => ({ usuario, goles: f.goles, amarillas: f.amarillas, rojas: f.roja ? 1 : 0 }))
    const bien = await hacer(() => llamar(supabase, 'cargar_resultado_torneo', {
      p_partido: e.id, p_goles_local: gl, p_goles_visitante: gv,
      p_penales_local: conPenales ? Number(e.pl) : null, p_penales_visitante: conPenales ? Number(e.pv) : null,
      p_stats: stats,
    }))
    if (bien) setEdicion(null)
  }

  const borrarResultado = async (p: PartidoT) => {
    if (!(await confirmar('¿Borrar el resultado de este partido? Vuelve a quedar pendiente.', { aceptar: 'Sí, borrarlo', peligro: true }))) return
    hacer(() => llamar(supabase, 'borrar_resultado_torneo', { p_partido: p.id }))
  }

  // La lista de un equipo dentro del formulario del resultado
  const filasDe = (e: Extract<Edicion, { tipo: 'resultado' }>, equipo: number | null) => {
    const nombre = d.equipos.find(x => x.id === equipo)?.nombre ?? 'Equipo'
    const jugadores = plantel(equipo)
    const poner = (id: string, cambio: Partial<Fila>) => setEdicion({
      ...e, filas: { ...e.filas, [id]: { ...e.filas[id], ...cambio, ...(cambio.juega === undefined ? { juega: true } : {}) } },
    })
    return (
      <div className={styles.planilla}>
        <p className={styles.planillaTitulo}>{nombre}</p>
        {jugadores.length === 0 && <p className={styles.ayuda}>Nadie de la lista aceptó todavía.</p>}
        {jugadores.length > 0 && (
          <div className={styles.planillaCabeza}><span>Jugó</span><span>Goles</span><span>Amar.</span><span>Roja</span></div>
        )}
        {jugadores.map(j => {
          const id = j.id as string
          const f = e.filas[id] ?? { juega: false, goles: 0, amarillas: 0, roja: false }
          return (
            <div key={id} className={styles.planillaFila}>
              <label className={styles.planillaNombre}>
                <input type="checkbox" checked={f.juega}
                  onChange={ev => poner(id, ev.target.checked ? { juega: true } : { juega: false, goles: 0, amarillas: 0, roja: false })} />
                <span>{j.nombre}</span>
              </label>
              <input className={styles.inputChico} inputMode="numeric" aria-label={`Goles de ${j.nombre}`} value={f.goles || ''}
                placeholder="0" onChange={ev => poner(id, { goles: Math.min(30, Number(soloNumero(ev.target.value)) || 0) })} />
              <select className={styles.inputChico} aria-label={`Amarillas de ${j.nombre}`} value={f.amarillas}
                onChange={ev => poner(id, { amarillas: Number(ev.target.value) })}>
                <option value={0}>0</option><option value={1}>1</option><option value={2}>2</option>
              </select>
              <input type="checkbox" aria-label={`Roja a ${j.nombre}`} checked={f.roja} onChange={ev => poner(id, { roja: ev.target.checked })} />
            </div>
          )
        })}
      </div>
    )
  }

  const accion = (p: PartidoT) => {
    const completo = p.local != null && p.visitante != null
    const choque = choques.get(p.id)
    const e = edicion?.id === p.id ? edicion : null

    if (e?.tipo === 'horario') {
      const sede = d.sedes.find(s => String(s.id) === e.sede)
      return (
        <div className={styles.form}>
          <div className={styles.dosCol}>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Día</span>
              <input className={styles.input} type="date" value={e.fecha} onChange={ev => setEdicion({ ...e, fecha: ev.target.value })} />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Hora</span>
              <input className={styles.input} type="time" value={e.hora} onChange={ev => setEdicion({ ...e, hora: ev.target.value })} />
            </label>
          </div>
          {d.sedes.length === 0 ? (
            <p className={styles.ayuda}>Para ponerle sede y cancha, cargá las sedes en la pestaña «Sedes».</p>
          ) : (
            <div className={styles.dosCol}>
              <label className={styles.campo}>
                <span className={styles.etiqueta}>Sede</span>
                <select className={styles.select} value={e.sede} onChange={ev => setEdicion({ ...e, sede: ev.target.value, cancha: '' })}>
                  <option value="">Sin sede</option>
                  {d.sedes.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
              </label>
              <label className={styles.campo}>
                <span className={styles.etiqueta}>Cancha</span>
                <select className={styles.select} value={e.cancha} disabled={!sede} onChange={ev => setEdicion({ ...e, cancha: ev.target.value })}>
                  <option value="">Sin cancha</option>
                  {Array.from({ length: sede?.canchas ?? 0 }, (_, i) => <option key={i + 1} value={i + 1}>Cancha {i + 1}</option>)}
                </select>
              </label>
            </div>
          )}
          <div className={styles.acciones}>
            <button className={styles.boton} disabled={trabajando} onClick={() => guardarHorario(e)}>Guardar</button>
            <button className={styles.botonSec} disabled={trabajando} onClick={() => setEdicion(null)}>Cancelar</button>
          </div>
        </div>
      )
    }

    if (e?.tipo === 'resultado') {
      const empate = p.fase === 'eliminacion' && e.gl !== '' && e.gl === e.gv
      const nombres = [d.equipos.find(x => x.id === p.local)?.nombre ?? 'Local', d.equipos.find(x => x.id === p.visitante)?.nombre ?? 'Visitante']
      return (
        <div className={styles.form}>
          <div className={styles.dosCol}>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Goles de {nombres[0]}</span>
              <input className={styles.input} inputMode="numeric" value={e.gl} onChange={ev => setEdicion({ ...e, gl: soloNumero(ev.target.value) })} />
            </label>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Goles de {nombres[1]}</span>
              <input className={styles.input} inputMode="numeric" value={e.gv} onChange={ev => setEdicion({ ...e, gv: soloNumero(ev.target.value) })} />
            </label>
          </div>
          {empate && (
            <div className={styles.dosCol}>
              <label className={styles.campo}>
                <span className={styles.etiqueta}>Penales de {nombres[0]}</span>
                <input className={styles.input} inputMode="numeric" value={e.pl} onChange={ev => setEdicion({ ...e, pl: soloNumero(ev.target.value) })} />
              </label>
              <label className={styles.campo}>
                <span className={styles.etiqueta}>Penales de {nombres[1]}</span>
                <input className={styles.input} inputMode="numeric" value={e.pv} onChange={ev => setEdicion({ ...e, pv: soloNumero(ev.target.value) })} />
              </label>
            </div>
          )}
          <p className={styles.ayuda}>Quiénes jugaron, con sus goles y tarjetas (los goles en contra no se le anotan a nadie).</p>
          {filasDe(e, p.local)}
          {filasDe(e, p.visitante)}
          {errorLocal && <p className={styles.error}>{errorLocal}</p>}
          <div className={styles.acciones}>
            <button className={styles.boton} disabled={trabajando} onClick={() => guardarResultado(e, p)}>
              {trabajando ? 'Guardando…' : 'Guardar resultado'}
            </button>
            <button className={styles.botonSec} disabled={trabajando} onClick={() => setEdicion(null)}>Cancelar</button>
          </div>
        </div>
      )
    }

    return (
      <>
        {choque && p.estado !== 'jugado' && <p className={styles.falta}>{choque}</p>}
        {enJuego && (
          <div className={styles.accionesPartido}>
            {completo && (
              <button className={styles.botonChico} disabled={trabajando} onClick={() => abrirResultado(p)}>
                {p.estado === 'jugado' ? 'Corregir' : 'Cargar resultado'}
              </button>
            )}
            {dueno && p.estado !== 'jugado' && (
              <button className={styles.botonChico} disabled={trabajando} onClick={() => abrirHorario(p)}>
                {p.fecha || p.hora || p.sede ? 'Cambiar día y cancha' : 'Poner día y cancha'}
              </button>
            )}
            {p.estado === 'jugado' && (
              <button className={styles.linkBoton} disabled={trabajando} onClick={() => borrarResultado(p)}>Borrar resultado</button>
            )}
          </div>
        )}
      </>
    )
  }

  return (
    <section className={styles.seccion}>
      {enJuego && d.partidos.length > 0 && jugados === d.partidos.length && (
        <p className={styles.ok}>Ya están todos los resultados{dueno ? ': podés terminar el torneo desde «Resumen».' : '.'}</p>
      )}
      {enJuego && choques.size > 0 && (
        <p className={styles.falta}>Hay partidos que se pisan de horario: están marcados abajo.</p>
      )}
      <Fixture detalle={d} accion={accion} />
      {enJuego && dueno && jugados === 0 && (
        <button className={styles.linkBoton} disabled={trabajando} onClick={deshacer}>Deshacer el sorteo y volver a la inscripción</button>
      )}
    </section>
  )
}
