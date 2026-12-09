'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { ESTADOS, fechaLarga, llamar, type DetalleOrganizador, type EstadoTorneo } from '@/lib/torneos'
import { useConfirmar } from '../../../components/Confirmar'
import FormTorneo from '../FormTorneo'
import PanelEquipos from './PanelEquipos'
import PanelFixture from './PanelFixture'
import PanelDestacado from './PanelDestacado'
import { Colaboradores, Sedes } from './PanelOtros'
import styles from '../../torneos.module.css'

// Lo que comparten las pestañas del panel
export type Contexto = {
  d: DetalleOrganizador
  supabase: SupabaseClient
  enApp: boolean
  trabajando: boolean
  // Hace algo en la base (la función devuelve el error, o null) y vuelve a leer el torneo
  hacer: (accion: () => Promise<string | null>) => Promise<boolean>
  recargar: () => Promise<DetalleOrganizador | null>
  // La pregunta de «¿seguro?» con el cartel de la página (components/Confirmar.tsx)
  confirmar: (texto: string, opciones?: { aceptar?: string; cancelar?: string; peligro?: boolean }) => Promise<boolean>
}

type Pestania = 'resumen' | 'equipos' | 'fixture' | 'sedes' | 'destacado' | 'datos'

const NOMBRES: Record<Pestania, string> = {
  resumen: 'Resumen', equipos: 'Equipos', fixture: 'Fixture', sedes: 'Sedes', destacado: 'Destacado', datos: 'Datos',
}

// Qué pasa en cada estado, dicho en una línea
const QUE_SIGUE: Record<EstadoTorneo, string> = {
  borrador: 'Todavía solo lo ves vos. Cuando lo publiques, aparece en Torneos y los equipos se pueden anotar.',
  inscripcion: 'Los admins de los grupos anotan a sus equipos y vos los aceptás. Con los equipos listos, sorteá el fixture para empezar.',
  en_juego: 'Cargá los resultados de cada partido: la tabla, la llave y los goleadores se actualizan solos.',
  terminado: 'El torneo terminó y queda publicado con todos sus números.',
  cancelado: 'El torneo se canceló y ya no aparece en el listado.',
}

// Con la fecha límite vencida el torneo sigue en inscripción, pero ya no se anotan equipos ni se cambian las listas
// (la base lo frena en postular_grupo_torneo). Lo del organizador sigue igual: responder, sacar y sortear
const QUE_SIGUE_CERRADA = 'Ya no se pueden anotar equipos nuevos ni cambiar las listas. Respondé a los que se anotaron y, con los equipos listos, sorteá el fixture para empezar.'

export default function Panel({ inicial, enApp }: { inicial: DetalleOrganizador; enApp: boolean }) {
  const supabase = useMemo(() => createClient(), [])
  const [d, setD] = useState(inicial)
  const dueno = d.rol === 'organizador'
  const [pestania, setPestania] = useState<Pestania>(dueno ? 'resumen' : 'fixture')
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const { confirmar, dialogo } = useConfirmar({ aceptar: styles.boton, cancelar: styles.botonSec, peligro: styles.botonPeligro })
  const t = d.torneo
  const id = t.id

  // Al volver a esta pantalla desde otra (BarraApp vuelve a pedir la página), se toma lo que trae el servidor
  useEffect(() => { setD(inicial) }, [inicial])

  const recargar = useCallback(async () => {
    const { data } = await supabase.rpc('torneo_organizador', { p_torneo: id })
    if (data) setD(data as DetalleOrganizador)
    return (data as DetalleOrganizador | null) ?? null
  }, [supabase, id])

  const hacer = useCallback(async (accion: () => Promise<string | null>) => {
    setError(null)
    setTrabajando(true)
    try {
      const problema = await accion()
      if (problema) setError(problema)
      await recargar()
      return !problema
    } catch {
      setError('No se pudo hacer. Revisá la conexión y probá de nuevo.')
      return false
    } finally {
      setTrabajando(false)
    }
  }, [recargar])

  const ctx: Contexto = { d, supabase, enApp, trabajando, hacer, recargar, confirmar }

  const cambiarEstado = async (estado: EstadoTorneo, pregunta?: { texto: string; aceptar: string; peligro?: boolean }) => {
    if (pregunta && !(await confirmar(pregunta.texto, { aceptar: pregunta.aceptar, peligro: pregunta.peligro }))) return
    hacer(() => llamar(supabase, 'cambiar_estado_torneo', { p_torneo: id, p_estado: estado }))
  }

  const aceptados = d.equipos.filter(e => e.estado === 'aceptado').length
  const postulados = d.equipos.filter(e => e.estado === 'postulado').length
  const jugados = d.partidos.filter(p => p.estado === 'jugado').length
  const campeon = d.equipos.find(e => e.id === t.campeon)
  const cerrado = t.estado === 'terminado' || t.estado === 'cancelado'
  // Pasó la fecha límite: la página pública y el listado ya dicen «Inscripción cerrada» (pedido del usuario, 5/12/2026,
  // al ver que acá seguía diciendo «abierta»)
  const inscripcionCerrada = t.estado === 'inscripcion' && !t.inscripcionAbierta
  const direccion = typeof window !== 'undefined' ? `${window.location.origin}/torneos/${t.slug}` : `/torneos/${t.slug}`

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(direccion)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {}
  }

  const pestanias: Pestania[] = dueno
    ? ['resumen', 'equipos', 'fixture', 'sedes', ...(t.estado !== 'cancelado' ? ['destacado' as const] : []), ...(!cerrado ? ['datos' as const] : [])]
    : ['fixture']

  return (
    <div className={styles.angosto}>
      {enApp && <h1 className={styles.nombreTorneo}>{t.nombre}</h1>}
      <div className={styles.chips}>
        <span className={`${styles.chip} ${t.estado === 'inscripcion' && !inscripcionCerrada ? styles.chipVerde : t.estado === 'en_juego' ? styles.chipOro : t.estado === 'cancelado' ? styles.chipRojo : styles.chipGris}`}>
          {inscripcionCerrada ? 'Inscripción cerrada' : ESTADOS[t.estado]}
        </span>
        {t.destacado && <span className={`${styles.chip} ${styles.chipOro}`}>Destacado</span>}
        {!dueno && <span className={styles.chip}>Cargás resultados</span>}
      </div>

      {pestanias.length > 1 && (
        <div className={styles.tabs} role="tablist">
          {pestanias.map(p => (
            <button
              key={p}
              role="tab"
              aria-selected={pestania === p}
              className={`${styles.tab} ${pestania === p ? styles.tabActiva : ''}`}
              onClick={() => { setError(null); setPestania(p) }}
            >
              {NOMBRES[p]}
              {p === 'equipos' && postulados > 0 && <span className={styles.tabNumero}>{postulados}</span>}
            </button>
          ))}
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      {pestania === 'resumen' && (
        <>
          <section className={styles.seccion}>
            <p className={styles.texto}>{inscripcionCerrada ? QUE_SIGUE_CERRADA : QUE_SIGUE[t.estado]}</p>
            {inscripcionCerrada && (
              <p className={styles.ayuda}>
                La inscripción cerró porque pasó la fecha límite ({fechaLarga(t.inscripcionHasta)}). Para reabrirla,
                cambiá «Inscripción hasta el» en Datos o dejala vacía.
              </p>
            )}
            {campeon && <p className={styles.campeon}>Campeón: {campeon.nombre}</p>}
            <div className={styles.numeros}>
              <span><b>{aceptados}</b> de {t.cupo} equipos</span>
              {postulados > 0 && <span className={styles.pendiente}><b>{postulados}</b> por responder</span>}
              {d.partidos.length > 0 && <span><b>{jugados}</b> de {d.partidos.length} partidos</span>}
            </div>

            <div className={styles.acciones}>
              {t.estado === 'borrador' && (
                d.esPro
                  ? <button className={styles.boton} disabled={trabajando} onClick={() => cambiarEstado('inscripcion')}>Publicar y abrir la inscripción</button>
                  : <p className={styles.ayuda}>Para publicarlo hace falta el Plan 10.</p>
              )}
              {t.estado === 'inscripcion' && postulados > 0 && (
                <button className={styles.boton} disabled={trabajando} onClick={() => setPestania('equipos')}>Responder postulaciones</button>
              )}
              {t.estado === 'inscripcion' && aceptados >= 2 && (
                <button className={postulados > 0 ? styles.botonSec : styles.boton} disabled={trabajando} onClick={() => setPestania('fixture')}>
                  Sortear el fixture
                </button>
              )}
              {inscripcionCerrada && (
                <button className={styles.botonSec} disabled={trabajando} onClick={() => { setError(null); setPestania('datos') }}>
                  Cambiar la fecha límite
                </button>
              )}
              {t.estado === 'inscripcion' && aceptados === 0 && postulados === 0 && (
                <button className={styles.botonSec} disabled={trabajando} onClick={() => cambiarEstado('borrador')}>Volver a borrador</button>
              )}
              {t.estado === 'en_juego' && (
                <>
                  <button className={styles.boton} disabled={trabajando} onClick={() => setPestania('fixture')}>Cargar resultados</button>
                  <button
                    className={styles.botonSec}
                    disabled={trabajando}
                    onClick={() => cambiarEstado('terminado', {
                      texto: jugados < d.partidos.length
                        ? `Faltan ${d.partidos.length - jugados} partidos por cargar. ¿Terminar el torneo igual?`
                        : '¿Terminar el torneo? Queda publicado con el campeón.',
                      aceptar: 'Sí, terminarlo',
                    })}
                  >
                    Terminar el torneo
                  </button>
                </>
              )}
              {t.estado === 'terminado' && (
                <button className={styles.botonSec} disabled={trabajando} onClick={() => cambiarEstado('en_juego')}>
                  Reabrir para corregir algo
                </button>
              )}
            </div>
          </section>

          {t.estado !== 'cancelado' && (
            <section className={styles.seccion}>
              <h2 className={styles.seccionTitulo}>La página del torneo</h2>
              <p className={styles.direccion}>{direccion}</p>
              <div className={styles.acciones}>
                <Link href={`/torneos/${t.slug}`} className={styles.botonChico}>Ver la página</Link>
                <button className={styles.botonChico} onClick={copiar}>{copiado ? 'Copiado' : 'Copiar el link'}</button>
              </div>
              {t.estado === 'borrador' && <p className={styles.ayuda}>Mientras es un borrador, solo la ves vos.</p>}
            </section>
          )}

          <Colaboradores ctx={ctx} />

          {!cerrado && (
            <section className={styles.seccion}>
              <button
                className={styles.linkBoton}
                disabled={trabajando}
                onClick={() => cambiarEstado('cancelado', {
                  texto: '¿Cancelar el torneo? Deja de aparecer en el listado y se les avisa a los equipos anotados. No se puede deshacer.',
                  aceptar: 'Sí, cancelarlo', peligro: true,
                })}
              >
                Cancelar el torneo
              </button>
            </section>
          )}
        </>
      )}

      {pestania === 'equipos' && <PanelEquipos ctx={ctx} />}
      {pestania === 'fixture' && <PanelFixture ctx={ctx} />}
      {pestania === 'sedes' && <Sedes ctx={ctx} />}
      {pestania === 'destacado' && <PanelDestacado ctx={ctx} />}
      {pestania === 'datos' && (
        <section className={styles.seccion}>
          <FormTorneo
            torneo={t}
            fijos={{
              formato: t.estado === 'en_juego',
              menores: d.equipos.some(e => e.estado === 'postulado' || e.estado === 'aceptado'),
            }}
            onGuardado={async () => { await recargar() }}
          />
        </section>
      )}
      {dialogo}
    </div>
  )
}
