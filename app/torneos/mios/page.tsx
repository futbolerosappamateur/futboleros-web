import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { modoApp } from '@/lib/torneos-servidor'
import type { MisTorneos as Datos } from '@/lib/torneos'
import Marco from '../Marco'
import Aviso from '../Aviso'
import MisTorneos from './MisTorneos'

export const metadata: Metadata = { title: 'Mis torneos', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

// La pantalla «Torneos» del jugador (en la app, el ítem del inicio): las listas que esperan su respuesta, los torneos
// que juega, los equipos que anotó como admin de un grupo, los torneos abiertos y su historial
export default async function MisTorneosPage() {
  const [modo, supabase] = await Promise.all([modoApp(), createClient()])
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    if (modo.enApp) return <Marco modo={modo} titulo="Torneos"><Aviso motivo="sesion" /></Marco>
    redirect('/login?next=/torneos/mios')
  }
  const { data, error } = await supabase.rpc('mis_torneos')
  const datos = data as Datos | null
  if (error || !datos?.visible) {
    if (modo.enApp) return <Marco modo={modo} titulo="Torneos"><Aviso motivo="acceso" /></Marco>
    notFound()
  }

  return (
    <Marco
      modo={modo}
      titulo={modo.enApp ? 'Torneos' : 'MIS TORNEOS'}
      etiqueta="TU CUENTA"
      bajada="Los torneos que jugás, las listas que esperan tu respuesta y los que tienen la inscripción abierta."
    >
      <MisTorneos datos={datos} enApp={modo.enApp} />
    </Marco>
  )
}
