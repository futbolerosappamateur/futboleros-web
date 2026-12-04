import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { modoApp } from '@/lib/torneos-servidor'
import Marco from '../../Marco'
import Aviso from '../../Aviso'
import Nuevo from './Nuevo'
import styles from '../../torneos.module.css'

export const metadata: Metadata = { title: 'Crear torneo', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

// Crear un torneo: queda en borrador hasta que el organizador lo publica
export default async function NuevoTorneoPage() {
  const [modo, supabase] = await Promise.all([modoApp(), createClient()])
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    if (modo.enApp) return <Marco modo={modo} titulo="Crear torneo" volver="/torneos/organizar"><Aviso motivo="sesion" /></Marco>
    redirect('/login?next=/torneos/organizar/nuevo')
  }
  const { data, error } = await supabase.rpc('estado_torneos')
  const estado = data as { visible: boolean; esPro?: boolean } | null
  if (error || !estado?.visible) {
    if (modo.enApp) return <Marco modo={modo} titulo="Crear torneo" volver="/torneos/organizar"><Aviso motivo="acceso" /></Marco>
    notFound()
  }

  return (
    <Marco
      modo={modo}
      titulo={modo.enApp ? 'Crear torneo' : 'CREAR TORNEO'}
      etiqueta="ORGANIZAR"
      bajada="Cargá los datos: queda en borrador hasta que lo publiques."
      volver="/torneos/organizar"
    >
      <div className={styles.angosto}>
        {estado.esPro ? <Nuevo /> : (
          <div className={styles.aviso}>
            <span>Crear torneos es parte del Plan 10.</span>
            {!modo.enApp && <Link href="/plan10" className={styles.botonChico}>Ver el Plan 10</Link>}
          </div>
        )}
      </div>
    </Marco>
  )
}
