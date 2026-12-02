/* eslint-disable @next/next/no-img-element */
import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { miles, type CanjesDelGrupo } from '../../canjes'
import { firma, serif, titulo } from '../../letras'
import CanjesGrupo from './CanjesGrupo'
import VolverAlJuego from './VolverAlJuego'
import styles from './grupo.module.css'

export const metadata: Metadata = {
  title: 'La Gambeta del grupo',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#0a1528' }

export const dynamic = 'force-dynamic'

type Fila = { usuario_id: string; nombre: string; puntos: number; foto?: string | null }
type Ranking = { semana: Fila[]; mes: Fila[]; mesAnterior: Fila | null }

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const LAUREL_IZQ = '/juego/app/laurel-izq.webp'
const LAUREL_DER = '/juego/app/laurel-der.webp'

// El mes anterior al de hoy en la Argentina
function mesAnterior() {
  const hoy = new Date(Date.now() - 3 * 3600 * 1000)
  return MESES[(hoy.getUTCMonth() + 11) % 12]
}

function Tabla({ filas, vacia }: { filas: Fila[]; vacia: string }) {
  if (!filas.length) return <p className={styles.vacio}>{vacia}</p>
  return (
    <ol className={styles.tabla}>
      {filas.slice(0, 10).map((f, i) => (
        <li key={f.usuario_id}>
          <span className={styles.puesto}>{i + 1}</span>
          <span className={styles.jugador}>{f.nombre || 'Sin nombre'}</span>
          <span className={styles.suma}>{miles(f.puntos)}</span>
        </li>
      ))}
    </ol>
  )
}

// La Gambeta de un grupo: los puntos que junta, lo que canjea (escudo, camiseta, trapo, figuritas, foto del equipo) y
// el ranking de la semana y del mes. La ven sus integrantes cuando La Gambeta está prendida para ellos (la llave de
// supabase/gambeta.sql); canjea el admin. Si no, la página no existe
export default async function GrupoGambeta({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ desde?: string }>
}) {
  const { id } = await params
  const desdeJuego = (await searchParams).desde === 'juego'
  const grupoId = Number(id)
  if (!Number.isInteger(grupoId) || grupoId <= 0) notFound()

  const supabase = await createClient()
  const [{ data, error }, { data: datosRanking }] = await Promise.all([
    supabase.rpc('canjes_gambeta', { p_grupo: grupoId }),
    supabase.rpc('ranking_gambeta', { p_grupo: grupoId }),
  ])
  if (error || !data) notFound()
  const canjes = data as CanjesDelGrupo
  const ranking = (datosRanking ?? { semana: [], mes: [], mesAnterior: null }) as Ranking
  const nombre = canjes.grupo.nombre?.trim() || 'Tu grupo'
  const escudo = canjes.grupo.foto

  return (
    <main className={styles.pagina}>
      <div className={styles.columna}>
        <header className={styles.encabezado}>
          <VolverAlJuego desdeJuego={desdeJuego} className={styles.volver}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Volver<span className={styles.volverLargo}> al juego</span>
          </VolverAlJuego>
          <span className={styles.logo} role="img" aria-label="Futboleros" />
        </header>

        <section className={`${styles.tarjeta} ${styles.cabeza} ${escudo ? '' : styles.cabezaSinEscudo}`}>
          {escudo && (
            <div className={styles.escudoMarco}>
              <img src={LAUREL_IZQ} alt="" className={styles.laurelEscudoIzq} />
              {/* El escudo que hizo La Gambeta (fondo blanco) se funde con el pergamino; una foto común va en un círculo */}
              <img src={escudo} alt="" className={`${styles.escudo} ${escudo.includes('_escudo_') ? styles.escudoGenerado : styles.escudoFoto}`} />
              <img src={LAUREL_DER} alt="" className={styles.laurelEscudoDer} />
            </div>
          )}
          <div className={styles.info}>
            <p className={`${styles.cintaAzul} ${styles.cintaGambeta} ${firma.className}`}>La Gambeta</p>
            <h1 className={`${styles.nombre} ${titulo.className}`}>{nombre}</h1>
            <div className={styles.placaFila}>
              <img src={LAUREL_IZQ} alt="" className={styles.laurelChico} />
              <span className={styles.placa}>{miles(canjes.puntos)}</span>
              <img src={LAUREL_DER} alt="" className={styles.laurelChico} />
            </div>
            <p className={styles.puntosTexto}>puntos para canjear</p>
          </div>
          <p className={styles.notaCabeza}>
            Los suman los del grupo que juegan La Gambeta con el Plan 10. El grupo junta hasta {miles(canjes.tope)}.
          </p>
        </section>

        <img src="/juego/app/filete-1.webp" alt="" className={styles.filete} />

        <CanjesGrupo canjes={canjes} />

        <img src="/juego/app/filete-1.webp" alt="" className={styles.filete} />

        <section className={styles.tarjeta}>
          <div className={styles.tituloRanking}>
            <img src={LAUREL_IZQ} alt="" />
            <h2 className={titulo.className}>Ranking</h2>
            <img src={LAUREL_DER} alt="" />
          </div>
          {ranking.mesAnterior && (
            <div className={styles.insignia}>
              <div className={styles.medalla}>
                {/* La foto del que ganó el mes; sin foto, Don Fulbio */}
                <img src={ranking.mesAnterior.foto || '/juego/cara-valio.webp'} alt="" className={styles.medallaFoto} />
                <img src={LAUREL_IZQ} alt="" className={styles.medallaLaurelIzq} />
                <img src={LAUREL_DER} alt="" className={styles.medallaLaurelDer} />
              </div>
              <p className={styles.insigniaTexto}>
                Mejor gambeteador de {mesAnterior()}:
                <strong className={`${styles.insigniaNombre} ${serif.className}`}>{ranking.mesAnterior.nombre || 'Sin nombre'}</strong>
                {miles(ranking.mesAnterior.puntos)} puntos
              </p>
            </div>
          )}
          <div className={styles.rankings}>
            <div>
              <p className={`${styles.cintaAzul} ${styles.cintaColumna} ${serif.className}`}>ESTA SEMANA</p>
              <Tabla filas={ranking.semana} vacia="Todavía nadie jugó esta semana." />
            </div>
            <div>
              <p className={`${styles.cintaAzul} ${styles.cintaColumna} ${serif.className}`}>ESTE MES</p>
              <Tabla filas={ranking.mes} vacia="Todavía nadie jugó este mes." />
            </div>
          </div>
        </section>

        <img src="/juego/app/borde-nav.webp" alt="" className={styles.guarda} />
      </div>
    </main>
  )
}
