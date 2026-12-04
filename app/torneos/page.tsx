import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { modoApp } from '@/lib/torneos-servidor'
import type { TorneoLista } from '@/lib/torneos'
import Marco from './Marco'
import Aviso from './Aviso'
import ListaTorneos from './ListaTorneos'
import styles from './torneos.module.css'

export const metadata: Metadata = {
  title: 'Torneos',
  description: 'Torneos de fútbol amateur de toda la Argentina: inscripción abierta, fixture, posiciones y goleadores.',
}

// Se arma en cada visita: mientras la llave está en prueba, que se vea depende de quién mira
export const dynamic = 'force-dynamic'

// El listado público. Lo prende la llave de la base (torneos_config, en supabase/torneos.sql): apagada, la página no
// existe; en prueba, la ven las cuentas del panel y las de torneos_probadores; abierta, cualquiera. El orden lo da la
// base: inscripción abierta, en juego y terminados, y en cada grupo primero los destacados con afiche
export default async function Torneos() {
  const [modo, supabase] = await Promise.all([modoApp(), createClient()])
  const { data, error } = await supabase.rpc('torneos_publicos')
  if (error || !data) {
    if (modo.enApp) return <Marco modo={modo} titulo="Torneos"><Aviso motivo="acceso" /></Marco>
    notFound()
  }
  const torneos = data as TorneoLista[]

  return (
    <Marco
      modo={modo}
      titulo="TORNEOS"
      etiqueta="COMPETENCIA"
      contador={`${torneos.length} torneo${torneos.length !== 1 ? 's' : ''}`}
      bajada="Torneos de fútbol amateur de toda la Argentina. Anotá a tu equipo desde la app o seguí el fixture, las posiciones y los goleadores."
      volver="/torneos/mios"
    >
      {torneos.length === 0
        ? <p className={styles.vacio}>Todavía no hay torneos publicados.</p>
        : <ListaTorneos torneos={torneos} />}

      {!modo.enApp && (
        <div className={styles.cta}>
          <p className={styles.ctaTexto}>¿Organizás un torneo?</p>
          <p className={styles.ctaBajada}>
            Crearlo es gratis con el Plan 10: inscripción de equipos, fixture, resultados, posiciones y goleadores.
          </p>
          <div className={styles.ctaBotones}>
            <Link href="/torneos/organizar" className={styles.boton}>Organizar un torneo</Link>
            <Link href="/torneos/mios" className={styles.botonSec}>Mis torneos</Link>
          </div>
        </div>
      )}
    </Marco>
  )
}
