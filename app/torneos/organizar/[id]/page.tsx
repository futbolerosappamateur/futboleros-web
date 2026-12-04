import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { modoApp } from '@/lib/torneos-servidor'
import type { DetalleOrganizador } from '@/lib/torneos'
import Marco from '../../Marco'
import Aviso from '../../Aviso'
import Panel from './Panel'

export const metadata: Metadata = { title: 'Administrar torneo', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

// El panel de un torneo para quien lo organiza o ayuda a cargar los resultados
export default async function PanelTorneoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [modo, supabase] = await Promise.all([modoApp(), createClient()])
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    if (modo.enApp) return <Marco modo={modo} titulo="Torneo" volver="/torneos/organizar"><Aviso motivo="sesion" /></Marco>
    redirect(`/login?next=/torneos/organizar/${id}`)
  }
  const { data, error } = /^\d{1,15}$/.test(id)
    ? await supabase.rpc('torneo_organizador', { p_torneo: Number(id) })
    : { data: null, error: null }
  if (error || !data) {
    if (modo.enApp) return <Marco modo={modo} titulo="Torneo" volver="/torneos/organizar"><Aviso motivo="torneo" /></Marco>
    notFound()
  }
  const detalle = data as DetalleOrganizador

  return (
    <Marco
      modo={modo}
      titulo={detalle.torneo.nombre}
      etiqueta={detalle.rol === 'organizador' ? 'ORGANIZÁS' : 'COLABORÁS'}
      volver="/torneos/organizar"
    >
      <Panel inicial={detalle} enApp={modo.enApp} />
    </Marco>
  )
}
