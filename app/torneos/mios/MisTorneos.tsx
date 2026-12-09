'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  ESTADOS, MODALIDADES, cuandoSeJuega, fechaLarga, mensajeDeError, mensajeDeMotivo, zona,
  type MisTorneos as Datos,
} from '@/lib/torneos'
import { useConfirmar } from '../../components/Confirmar'
import { TarjetaTorneo } from '../ListaTorneos'
import { Escudo } from '../Vistas'
import styles from '../torneos.module.css'

type TorneoParaLista = { id: number; nombre: string; jugadoresMin: number; jugadoresMax: number; admiteMenores: boolean }
type Editor = { torneo: TorneoParaLista; grupo: number; elegidos: string[]; esNueva: boolean }

const ESTADO_JUGADOR = { aceptado: 'Aceptó', invitado: 'Falta que acepte', rechazado: 'No juega' }

export default function MisTorneos({ datos, enApp }: { datos: Datos; enApp: boolean }) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [declaro, setDeclaro] = useState(false)
  const { confirmar, dialogo } = useConfirmar({ aceptar: styles.boton, cancelar: styles.botonSec, peligro: styles.botonPeligro })

  // Hace algo en la base y vuelve a pedir la página; lo que devuelve la función es el error, si hubo
  const hacer = async (accion: () => Promise<string | null>) => {
    setError(null)
    setTrabajando(true)
    try {
      const problema = await accion()
      if (problema) setError(problema)
      else router.refresh()
      return !problema
    } finally {
      setTrabajando(false)
    }
  }

  const responder = (equipo: number, acepta: boolean) => hacer(async () => {
    const { data, error: e } = await supabase.rpc('responder_lista_torneo', { p_equipo: equipo, p_acepta: acepta })
    if (e) return mensajeDeError(e.message)
    return data?.ok ? null : mensajeDeMotivo(data)
  })

  const retirar = async (equipo: number, nombre: string) => {
    if (!(await confirmar(`¿Bajar a ${nombre} del torneo?`, { aceptar: 'Sí, bajarlo', peligro: true }))) return
    hacer(async () => {
      const { data, error: e } = await supabase.rpc('retirar_equipo_torneo', { p_equipo: equipo })
      if (e) return mensajeDeError(e.message)
      return data?.ok ? null : mensajeDeMotivo(data)
    })
  }

  const bajarme = async (equipo: number) => {
    if (!(await confirmar('¿Bajarte de la lista de este torneo?', { aceptar: 'Sí, bajarme', peligro: true }))) return
    responder(equipo, false)
  }

  const guardarLista = async () => {
    if (!editor) return
    const bien = await hacer(async () => {
      const { data, error: e } = await supabase.rpc('postular_grupo_torneo', {
        p_torneo: editor.torneo.id, p_grupo: editor.grupo, p_jugadores: editor.elegidos,
      })
      if (e) return mensajeDeError(e.message)
      return data?.ok ? null : mensajeDeMotivo(data)
    })
    if (bien) setEditor(null)
  }

  const abrirEditor = (torneo: TorneoParaLista, grupo: number, elegidos: string[], esNueva: boolean) => {
    setError(null)
    setDeclaro(false)
    setEditor({ torneo, grupo, elegidos, esNueva })
  }

  // Los grupos que todavía puede anotar en un torneo (los que no tienen un equipo esperando o aceptado)
  const gruposLibres = (torneoId: number) => datos.grupos.filter(g =>
    !datos.equipos.some(e => e.grupo === g.id && e.torneo.id === torneoId && e.estado !== 'rechazado'))

  const jugando = datos.torneos.filter(t => t.estado !== 'terminado')
  const historial = datos.torneos.filter(t => t.estado === 'terminado')
  const grupoDelEditor = editor ? datos.grupos.find(g => g.id === editor.grupo) : null

  // ── El editor de la lista de buena fe ──
  if (editor && grupoDelEditor) {
    const { torneo } = editor
    const cuantos = editor.elegidos.length
    const enRango = cuantos >= torneo.jugadoresMin && cuantos <= torneo.jugadoresMax
    const alternar = (id: string) => setEditor({
      ...editor,
      elegidos: editor.elegidos.includes(id) ? editor.elegidos.filter(x => x !== id) : [...editor.elegidos, id],
    })
    return (
      <div className={styles.angosto}>
        <h2 className={styles.seccionTitulo}>{editor.esNueva ? 'Anotar equipo' : 'Lista de buena fe'}</h2>
        <p className={styles.texto}>
          <b>{grupoDelEditor.nombre}</b> en <b>{torneo.nombre}</b>. Elegí entre {torneo.jugadoresMin} y {torneo.jugadoresMax} jugadores
          del grupo: a cada uno le llega un aviso y tiene que aceptar para quedar en la lista.
        </p>

        {editor.esNueva && gruposLibres(torneo.id).length > 1 && (
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Grupo</span>
            <select
              className={styles.select}
              value={editor.grupo}
              onChange={e => setEditor({ ...editor, grupo: Number(e.target.value), elegidos: [] })}
            >
              {gruposLibres(torneo.id).map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </select>
          </label>
        )}

        <div className={styles.lista}>
          {grupoDelEditor.integrantes.map(j => {
            const puede = torneo.admiteMenores || j.mayor
            return (
              <label key={j.id} className={`${styles.listaFila} ${styles.elegible} ${!puede ? styles.apagado : ''}`}>
                <input
                  type="checkbox"
                  checked={editor.elegidos.includes(j.id)}
                  disabled={!puede || trabajando}
                  onChange={() => alternar(j.id)}
                />
                <div className={styles.listaTexto}>
                  <b>{j.nombre}</b>
                  {!puede && <span>Torneo de mayores de 18: tiene que tener cargada la fecha de nacimiento en su perfil</span>}
                </div>
              </label>
            )
          })}
        </div>

        <p className={`${styles.ayuda} ${!enRango ? styles.falta : ''}`}>
          {cuantos} elegido{cuantos !== 1 ? 's' : ''} (entre {torneo.jugadoresMin} y {torneo.jugadoresMax}).
        </p>

        <label className={styles.check}>
          <input type="checkbox" checked={declaro} onChange={e => setDeclaro(e.target.checked)} />
          <span>
            Declaro que los jugadores de la lista quieren participar y están en condiciones de jugar
            {torneo.admiteMenores ? ', y que los menores de 18 tienen la autorización de su madre, padre o tutor.' : '.'}
          </span>
        </label>

        {error && <p className={styles.error}>{error}</p>}
        <div className={styles.acciones}>
          <button className={styles.boton} disabled={!enRango || !declaro || trabajando} onClick={guardarLista}>
            {trabajando ? 'Guardando…' : editor.esNueva ? 'Anotar equipo' : 'Guardar lista'}
          </button>
          <button className={styles.botonSec} disabled={trabajando} onClick={() => setEditor(null)}>Cancelar</button>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.angosto}>
      {error && <p className={styles.error}>{error}</p>}

      {datos.invitaciones.length > 0 && (
        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Te anotaron</h2>
          {datos.invitaciones.map(i => (
            <div key={i.equipo} className={`${styles.card} ${styles.cardOro}`}>
              <p className={styles.texto}>
                <b>{i.equipoNombre}</b> te sumó a su lista para <Link href={`/torneos/${i.slug}`} className={styles.link}>{i.torneo}</Link> ({zona(i)}).
              </p>
              <div className={styles.acciones}>
                <button className={styles.boton} disabled={trabajando} onClick={() => responder(i.equipo, true)}>Juego</button>
                <button className={styles.botonSec} disabled={trabajando} onClick={() => responder(i.equipo, false)}>No juego</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {jugando.length > 0 && (
        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Estoy jugando</h2>
          {jugando.map(t => (
            <div key={`${t.slug}-${t.equipo.id}`} className={styles.card}>
              <div className={styles.cardCabeza}>
                <Escudo equipo={t.equipo} grande />
                <div className={styles.listaTexto}>
                  <Link href={`/torneos/${t.slug}`} className={styles.cardTitulo}>{t.nombre}</Link>
                  <span>{t.equipo.nombre} · {MODALIDADES[t.modalidad] ?? t.modalidad} · {zona(t)}</span>
                </div>
                <span className={`${styles.chip} ${t.estado === 'en_juego' ? styles.chipOro : styles.chipVerde}`}>
                  {t.estado === 'inscripcion' ? (t.equipo.estado === 'aceptado' ? 'Equipo aceptado' : 'Equipo postulado') : ESTADOS[t.estado]}
                </span>
              </div>
              {t.proximo && (
                <p className={styles.proximo}>
                  <b>Próximo partido:</b> {t.proximo.rival ? `contra ${t.proximo.rival}` : 'rival a definir'}
                  {cuandoSeJuega(t.proximo.fecha, t.proximo.hora) ? ` · ${cuandoSeJuega(t.proximo.fecha, t.proximo.hora)}` : ' · sin fecha todavía'}
                  {t.proximo.sede ? ` · ${t.proximo.sede}${t.proximo.cancha ? `, cancha ${t.proximo.cancha}` : ''}` : ''}
                </p>
              )}
              {t.estado === 'en_juego' && (
                <div className={styles.numeros}>
                  {t.puesto != null && <span><b>{t.puesto}°</b> puesto</span>}
                  <span><b>{t.pj}</b> PJ</span>
                  <span><b>{t.goles}</b> goles</span>
                  {t.amarillas > 0 && <span><b>{t.amarillas}</b> amarillas</span>}
                  {t.rojas > 0 && <span><b>{t.rojas}</b> rojas</span>}
                </div>
              )}
              {t.estado === 'inscripcion' && (
                <button
                  className={styles.linkBoton}
                  disabled={trabajando}
                  onClick={() => bajarme(t.equipo.id)}
                >
                  Bajarme de la lista
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {datos.equipos.length > 0 && (
        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Los equipos que anoté</h2>
          {datos.equipos.map(e => {
            const grupo = datos.grupos.find(g => g.id === e.grupo)
            const enInscripcion = e.torneo.estado === 'inscripcion'
            // Pasada la fecha límite el torneo sigue en inscripción, pero la base ya no deja cambiar la lista ni volver a
            // anotar al equipo (postular_grupo_torneo contesta inscripcion_cerrada): antes el botón seguía ahí y el aviso
            // salía recién al guardar (ronda del 8/12/2026). El dato viene de supabase/torneos_lista_cerrada.sql; hasta que
            // se corre, se saca de los torneos con la inscripción abierta, que es la misma cuenta
            const listaAbierta = enInscripcion
              && (e.torneo.inscripcionAbierta ?? datos.abiertos.some(a => a.id === e.torneo.id))
            return (
              <div key={e.id} className={styles.card}>
                <div className={styles.cardCabeza}>
                  <div className={styles.listaTexto}>
                    <span className={styles.cardTitulo}>{e.nombre}</span>
                    <span>en <Link href={`/torneos/${e.torneo.slug}`} className={styles.link}>{e.torneo.nombre}</Link></span>
                  </div>
                  <span className={`${styles.chip} ${e.estado === 'aceptado' ? styles.chipVerde : e.estado === 'rechazado' ? styles.chipRojo : styles.chipGris}`}>
                    {e.estado === 'aceptado' ? 'Aceptado' : e.estado === 'rechazado' ? 'No entró' : 'Esperando al organizador'}
                  </span>
                </div>
                {e.estado === 'rechazado' && e.motivo && <p className={styles.ayuda}>Motivo: {e.motivo}</p>}
                {e.jugadores.length > 0 && (
                  <div className={styles.listaChica}>
                    {e.jugadores.map(j => (
                      <span key={j.id} className={j.estado === 'aceptado' ? styles.si : j.estado === 'rechazado' ? styles.no : ''}>
                        {j.nombre}: {ESTADO_JUGADOR[j.estado]}
                      </span>
                    ))}
                  </div>
                )}
                {enInscripcion && !listaAbierta && (
                  <p className={styles.ayuda}>
                    La inscripción cerró{e.torneo.inscripcionHasta ? ` el ${fechaLarga(e.torneo.inscripcionHasta)}` : ''}:
                    {e.estado === 'rechazado' ? ' ya no se puede volver a anotar al equipo.' : ' la lista ya no se puede cambiar.'}
                  </p>
                )}
                {enInscripcion && grupo && (listaAbierta || e.estado !== 'rechazado') && (
                  <div className={styles.acciones}>
                    {listaAbierta && (
                      <button
                        className={styles.botonChico}
                        disabled={trabajando}
                        onClick={() => abrirEditor(e.torneo, e.grupo, e.jugadores.filter(j => j.estado !== 'rechazado').map(j => j.id), e.estado === 'rechazado')}
                      >
                        {e.estado === 'rechazado' ? 'Volver a anotarlo' : 'Cambiar la lista'}
                      </button>
                    )}
                    {e.estado !== 'rechazado' && (
                      <button className={styles.linkBoton} disabled={trabajando} onClick={() => retirar(e.id, e.nombre)}>
                        Bajar al equipo
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      <section className={styles.seccion}>
        <h2 className={styles.seccionTitulo}>Inscripción abierta</h2>
        {datos.abiertos.length === 0 && <p className={styles.ayuda}>Ahora no hay torneos con la inscripción abierta.</p>}
        {datos.abiertos.length > 0 && datos.grupos.length === 0 && (
          <p className={styles.ayuda}>A un torneo lo anota el admin del grupo. Si administrás uno, acá vas a poder anotarlo.</p>
        )}
        <div className={styles.grid}>
          {datos.abiertos.map(t => {
            const libres = gruposLibres(t.id)
            return (
              <div key={t.id} className={styles.tConBoton}>
                <TarjetaTorneo
                  t={t}
                  pie={
                    <span className={styles.tDetalle}>
                      {t.equipos} de {t.cupo} equipos
                      {t.inscripcionHasta ? ` · Hasta el ${fechaLarga(t.inscripcionHasta)}` : ''}
                      {t.inscripcion ? ` · ${t.inscripcion}` : ''}
                    </span>
                  }
                />
                {libres.length > 0 && (
                  <button className={styles.boton} disabled={trabajando} onClick={() => abrirEditor(t, libres[0].id, [], true)}>
                    Anotar a mi equipo
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {historial.length > 0 && (
        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Historial</h2>
          <div className={styles.lista}>
            {historial.map(t => (
              <Link key={`${t.slug}-${t.equipo.id}`} href={`/torneos/${t.slug}`} className={styles.listaFila}>
                <Escudo equipo={t.equipo} />
                <div className={styles.listaTexto}>
                  <b>{t.nombre}</b>
                  <span>{t.equipo.nombre} · {t.pj} PJ · {t.goles} gol{t.goles !== 1 ? 'es' : ''}</span>
                </div>
                {t.campeon
                  ? <span className={`${styles.chip} ${styles.chipOro}`}>Campeón</span>
                  : t.puesto != null && <span className={styles.chip}>{t.puesto}° puesto</span>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className={styles.pieLink}>
        <Link href="/torneos" className={styles.link}>Ver todos los torneos</Link>
        {!enApp && <Link href="/torneos/organizar" className={styles.link}>Organizar un torneo</Link>}
      </p>
      {enApp && (
        <p className={styles.ayuda}>
          ¿Organizás torneos? Con el Plan 10 podés crearlos: prendé el Modo organizador en el menú de la app.
        </p>
      )}
      {dialogo}
    </div>
  )
}
