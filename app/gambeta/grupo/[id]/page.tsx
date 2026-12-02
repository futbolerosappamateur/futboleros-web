import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { miles, type CanjesDelGrupo } from '../../canjes'
import { firma, titulo } from '../../letras'
import CanjesGrupo from './CanjesGrupo'
import styles from './grupo.module.css'

export const metadata: Metadata = {
  title: 'La Gambeta del grupo',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#0a1528' }

export const dynamic = 'force-dynamic'

type Fila = { usuario_id: string; nombre: string; puntos: number }
type Ranking = { semana: Fila[]; mes: Fila[]; mesAnterior: Fila | null }

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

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
export default async function GrupoGambeta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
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

  return (
    <main className={styles.pagina}>
      <div className={styles.columna}>
        <Link href="/gambeta" className={styles.volver}>← Volver al juego</Link>

        <section className={`${styles.tarjeta} ${styles.cabeza}`}>
          {canjes.grupo.foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={canjes.grupo.foto} alt="" className={styles.foto} />
          ) : null}
          <p className={`${styles.cinta} ${firma.className}`}>La Gambeta</p>
          <h1 className={`${styles.titulo} ${titulo.className}`}>{nombre}</h1>
          <p className={styles.puntos}><strong>{miles(canjes.puntos)}</strong> puntos para canjear</p>
          <p className={styles.nota}>
            Los suman los del grupo que juegan La Gambeta con el Plan 10. El grupo junta hasta {miles(canjes.tope)}.
          </p>
        </section>

        <CanjesGrupo canjes={canjes} />

        <section className={styles.tarjeta}>
          <h2 className={`${styles.subtitulo} ${titulo.className}`}>Ranking</h2>
          {ranking.mesAnterior && (
            <p className={styles.insignia}>
              Mejor gambeteador de {mesAnterior()}: <strong>{ranking.mesAnterior.nombre || 'Sin nombre'}</strong>{' '}
              ({miles(ranking.mesAnterior.puntos)} puntos)
            </p>
          )}
          <div className={styles.rankings}>
            <div>
              <h3 className={styles.periodo}>Esta semana</h3>
              <Tabla filas={ranking.semana} vacia="Todavía nadie jugó esta semana." />
            </div>
            <div>
              <h3 className={styles.periodo}>Este mes</h3>
              <Tabla filas={ranking.mes} vacia="Todavía nadie jugó este mes." />
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
