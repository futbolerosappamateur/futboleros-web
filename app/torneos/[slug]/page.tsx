/* eslint-disable @next/next/no-img-element */
import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { modoApp } from '@/lib/torneos-servidor'
import { ESTADOS, FORMATOS, MODALIDADES, fechaLarga, zona, type DetallePublico } from '@/lib/torneos'
import Marco from '../Marco'
import Aviso from '../Aviso'
import { Escudo, Fixture, Goleadores, Llave, Planteles, TablaPosiciones } from '../Vistas'
import styles from '../torneos.module.css'

export const dynamic = 'force-dynamic'

// Una sola consulta para el título y para la página
const leer = cache(async (slug: string) => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('torneo_publico', { p_slug: slug })
  return error || !data ? null : (data as DetallePublico)
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const d = await leer((await params).slug)
  if (!d) return { title: 'Torneo', robots: { index: false } }
  const t = d.torneo
  const descripcion = `${MODALIDADES[t.modalidad] ?? t.modalidad} en ${zona(t)}. ${FORMATOS[t.formato]}: equipos, fixture, posiciones y goleadores.`
  return {
    title: t.nombre,
    description: descripcion,
    openGraph: { title: t.nombre, description: descripcion, ...(t.flyer ? { images: [t.flyer] } : {}) },
    // El borrador solo lo ve quien lo organiza
    ...(t.estado === 'borrador' || t.estado === 'cancelado' ? { robots: { index: false } } : {}),
  }
}

// La página pública de un torneo: datos, sedes, posiciones o llave, fixture, goleadores y equipos. La base ya
// manda a cada jugador como se puede mostrar (los menores, con nombre de pila e inicial, sin foto ni perfil)
export default async function TorneoPage({ params }: { params: Promise<{ slug: string }> }) {
  const [modo, d] = await Promise.all([modoApp(), leer((await params).slug)])
  if (!d) {
    if (modo.enApp) return <Marco modo={modo} titulo="Torneo" volver="/torneos/mios"><Aviso motivo="torneo" /></Marco>
    notFound()
  }
  const t = d.torneo
  const conLink = !modo.enApp
  const campeon = d.equipos.find(e => e.id === t.campeon)
  const hayPartidos = d.partidos.length > 0
  const datos: [string, string | null][] = [
    ['Empieza', t.fechaInicio ? fechaLarga(t.fechaInicio) : null],
    ['Inscripción hasta', t.estado === 'inscripcion' && t.inscripcionHasta ? fechaLarga(t.inscripcionHasta) : null],
    ['Equipos', `${d.equipos.length} de ${t.cupo}`],
    ['Lista', `${t.jugadoresMin} a ${t.jugadoresMax} jugadores`],
    ['Edad', t.admiteMenores ? 'Desde 13 años' : 'Mayores de 18'],
    ['Inscripción', t.inscripcion],
    ['Premios', t.premios],
    ['Contacto', t.contacto],
    ['Organiza', t.organizador],
  ]

  return (
    <Marco
      modo={modo}
      titulo={t.nombre}
      etiqueta="TORNEO"
      bajada={`${zona(t)} · ${MODALIDADES[t.modalidad] ?? t.modalidad} · ${FORMATOS[t.formato]}`}
      volver="/torneos/mios"
    >
      <div className={styles.angosto}>
        {d.yo.organiza && (
          <div className={styles.aviso}>
            <span>{t.estado === 'borrador' ? 'Borrador: todavía solo lo ves vos.' : 'Organizás este torneo.'}</span>
            <Link href={`/torneos/organizar/${t.id}`} className={styles.botonChico}>Administrar</Link>
          </div>
        )}

        <section className={styles.cabecera}>
          {t.flyer && <img src={t.flyer} alt={`Afiche de ${t.nombre}`} className={styles.flyerGrande} />}
          <div className={styles.cabeceraInfo}>
            <div className={styles.chips}>
              <span className={`${styles.chip} ${t.inscripcionAbierta ? styles.chipVerde : t.estado === 'en_juego' ? styles.chipOro : styles.chipGris}`}>
                {t.estado === 'inscripcion' && !t.inscripcionAbierta ? 'Inscripción cerrada' : ESTADOS[t.estado]}
              </span>
              <span className={styles.chip}>{MODALIDADES[t.modalidad] ?? t.modalidad}</span>
              <span className={styles.chip}>{FORMATOS[t.formato]}{t.formato === 'liga' && t.idaYVuelta ? ', ida y vuelta' : ''}</span>
            </div>
            {modo.enApp && <h1 className={styles.nombreTorneo}>{t.nombre}</h1>}
            {modo.enApp && <p className={styles.ayuda}>{zona(t)}</p>}
            {campeon && (
              <p className={styles.campeon}><Escudo equipo={campeon} grande /> Campeón: {campeon.nombre}</p>
            )}
            <dl className={styles.datos}>
              {datos.filter(([, valor]) => valor).map(([nombre, valor]) => (
                <div key={nombre} className={styles.dato}><dt>{nombre}</dt><dd>{valor}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        {t.inscripcionAbierta && (
          <div className={styles.aviso}>
            <span>
              {d.yo.equipo != null
                ? 'Tu equipo ya está anotado en este torneo.'
                : '¿Querés jugarlo? El admin de tu grupo anota al equipo y arma la lista.'}
            </span>
            <Link href="/torneos/mios" className={styles.botonChico}>{d.yo.equipo != null ? 'Mis torneos' : 'Anotar a mi equipo'}</Link>
          </div>
        )}

        {t.descripcion && (
          <section className={styles.seccion}>
            <p className={styles.texto}>{t.descripcion}</p>
          </section>
        )}

        {d.sedes.length > 0 && (
          <section className={styles.seccion}>
            <h2 className={styles.seccionTitulo}>{d.sedes.length === 1 ? 'Sede' : 'Sedes'}</h2>
            <div className={styles.lista}>
              {d.sedes.map(s => (
                <div key={s.id} className={styles.listaFila}>
                  <div className={styles.listaTexto}>
                    <b>{s.nombre}</b>
                    <span>{[s.direccion, `${s.canchas} cancha${s.canchas !== 1 ? 's' : ''}`].filter(Boolean).join(' · ')}</span>
                  </div>
                  {s.mapa && /^https?:\/\//.test(s.mapa) && (
                    <a href={s.mapa} target="_blank" rel="noopener noreferrer nofollow" className={styles.link}>Ver en el mapa</a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {hayPartidos && t.formato === 'liga' && (
          <section className={styles.seccion}>
            <h2 className={styles.seccionTitulo}>Posiciones</h2>
            <TablaPosiciones tabla={d.tabla} equipos={d.equipos} miEquipo={d.yo.equipo} />
          </section>
        )}

        {hayPartidos && t.formato === 'eliminacion' && (
          <section className={styles.seccion}>
            <h2 className={styles.seccionTitulo}>Llave</h2>
            <Llave detalle={d} />
          </section>
        )}

        {hayPartidos && (
          <section className={styles.seccion}>
            <h2 className={styles.seccionTitulo}>Fixture</h2>
            <Fixture detalle={d} miEquipo={d.yo.equipo} />
          </section>
        )}

        {d.goleadores.length > 0 && (
          <section className={styles.seccion}>
            <h2 className={styles.seccionTitulo}>Goleadores</h2>
            <Goleadores goleadores={d.goleadores} equipos={d.equipos} conLink={conLink} />
          </section>
        )}

        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Equipos</h2>
          {d.equipos.length === 0
            ? <p className={styles.ayuda}>Todavía no hay equipos aceptados.</p>
            : <Planteles equipos={d.equipos} conLink={conLink} campeon={t.campeon} />}
          {t.admiteMenores && (
            <p className={styles.ayuda}>
              En este torneo juegan menores de 18: sus nombres se muestran abreviados, sin foto ni perfil.
            </p>
          )}
        </section>

        {t.reglas && (
          <section className={styles.seccion}>
            <h2 className={styles.seccionTitulo}>Reglamento</h2>
            <p className={styles.texto}>{t.reglas}</p>
          </section>
        )}

        {!modo.enApp && (
          <p className={styles.pieLink}><Link href="/torneos" className={styles.link}>Ver todos los torneos</Link></p>
        )}
      </div>
    </Marco>
  )
}
