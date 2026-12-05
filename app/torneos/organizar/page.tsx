import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { modoApp } from '@/lib/torneos-servidor'
import { ESTADOS, FORMATOS, MODALIDADES, zona, type TorneosOrganizador } from '@/lib/torneos'
import Marco from '../Marco'
import Aviso from '../Aviso'
import styles from '../torneos.module.css'

export const metadata: Metadata = { title: 'Organizar torneos', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

// Pasó la fecha límite: dice «Inscripción cerrada», como el listado y la página del torneo (5/12/2026). El dato
// llega con supabase/torneos_inscripcion_cerrada.sql; sin correrlo no viene y la etiqueta queda como antes
const cerrada = (t: TorneosOrganizador['torneos'][number]) => t.estado === 'inscripcion' && t.inscripcionAbierta === false

// El modo organizador: los torneos que organiza (y los que ayuda a cargar) y el botón para crear uno.
// Crear y publicar es del Plan 10; sin el plan se siguen manejando los que ya están
export default async function OrganizarPage() {
  const [modo, supabase] = await Promise.all([modoApp(), createClient()])
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    if (modo.enApp) return <Marco modo={modo} titulo="Modo organizador" menu><Aviso motivo="sesion" /></Marco>
    redirect('/login?next=/torneos/organizar')
  }
  const { data, error } = await supabase.rpc('torneos_organizador')
  const datos = data as TorneosOrganizador | null
  if (error || !datos?.visible) {
    if (modo.enApp) return <Marco modo={modo} titulo="Modo organizador" menu><Aviso motivo="acceso" /></Marco>
    notFound()
  }

  return (
    <Marco
      modo={modo}
      titulo={modo.enApp ? 'Modo organizador' : 'ORGANIZAR'}
      etiqueta="TORNEOS"
      bajada="Creá tu torneo, aceptá a los equipos, armá el fixture y cargá los resultados desde el celular."
      menu
    >
      <div className={styles.angosto}>
        {datos.esPro ? (
          <Link href="/torneos/organizar/nuevo" className={`${styles.boton} ${styles.botonAncho}`}>Crear un torneo</Link>
        ) : (
          <div className={styles.aviso}>
            <span>Crear torneos es parte del Plan 10.{datos.torneos.length > 0 ? ' Los que ya tenés los seguís manejando.' : ''}</span>
            {!modo.enApp && <Link href="/plan10" className={styles.botonChico}>Ver el Plan 10</Link>}
          </div>
        )}

        {datos.creditos > 0 && (
          <p className={styles.ayuda}>
            Tenés {datos.creditos} destacado{datos.creditos !== 1 ? 's' : ''} sin usar: elegí el torneo y entrá a «Destacado».
          </p>
        )}

        <section className={styles.seccion}>
          <h2 className={styles.seccionTitulo}>Tus torneos</h2>
          {datos.torneos.length === 0 && <p className={styles.ayuda}>Todavía no organizaste ninguno.</p>}
          {datos.torneos.map(t => (
            <Link key={t.id} href={`/torneos/organizar/${t.id}`} className={`${styles.card} ${styles.cardLink}`}>
              <div className={styles.cardCabeza}>
                <div className={styles.listaTexto}>
                  <span className={styles.cardTitulo}>{t.nombre}</span>
                  <span>{zona(t)} · {MODALIDADES[t.modalidad] ?? t.modalidad} · {FORMATOS[t.formato]}</span>
                </div>
                <span className={`${styles.chip} ${t.estado === 'inscripcion' && !cerrada(t) ? styles.chipVerde : t.estado === 'en_juego' ? styles.chipOro : t.estado === 'cancelado' ? styles.chipRojo : styles.chipGris}`}>
                  {cerrada(t) ? 'Inscripción cerrada' : ESTADOS[t.estado]}
                </span>
              </div>
              <div className={styles.numeros}>
                <span><b>{t.equipos}</b> de {t.cupo} equipos</span>
                {t.postulaciones > 0 && (
                  <span className={styles.pendiente}><b>{t.postulaciones}</b> por responder</span>
                )}
                {t.partidos > 0 && <span><b>{t.jugados}</b> de {t.partidos} partidos</span>}
                {t.destacado && <span>Destacado</span>}
                {t.rol === 'colaborador' && <span>Colaborás</span>}
              </div>
            </Link>
          ))}
        </section>

        {!modo.enApp && (
          <p className={styles.pieLink}>
            <Link href="/torneos" className={styles.link}>Ver todos los torneos</Link>
            <Link href="/torneos/mios" className={styles.link}>Mis torneos como jugador</Link>
          </p>
        )}
      </div>
    </Marco>
  )
}
