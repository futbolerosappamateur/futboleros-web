import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Juego, { type EstadoGambeta } from './Juego'
import Aviso from './Aviso'

export const metadata: Metadata = {
  title: 'Gambeta',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#0a1528' }

// Se arma en cada visita: el recorrido sale de la fecha de hoy y quién puede jugar se pregunta cada vez
export const dynamic = 'force-dynamic'

type Bloqueo = { puede: false; motivo: 'sin_sesion' | 'sin_acceso'; abierta: boolean }

// La Gambeta es del Plan 10, con una vida por día, y se prende con la llave de la base (gambeta_config, en
// supabase/gambeta.sql): apagada, la página no existe para nadie; en prueba, solo la juegan las cuentas del panel;
// abierta, la juega el Plan 10 y a los demás se les dice qué les falta. Sin el SQL corrido (o con cualquier error de
// la base), como apagada
// Dentro de la app (?app=1, desde /gambeta/entrar) la app ya decidió que se puede jugar: si igual no entra, es la sesión,
// y se avisa sin links (Google Play no deja llevar al Plan 10 desde la app)
export default async function GambetaPage({ searchParams }: { searchParams: Promise<{ app?: string }> }) {
  const enApp = (await searchParams).app === '1'
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('estado_gambeta')
  if (error || !data) {
    if (enApp) return <Aviso motivo="app" />
    notFound()
  }
  const estado = data as EstadoGambeta | Bloqueo
  if (!estado.puede) {
    if (enApp) return <Aviso motivo="app" />
    if (!estado.abierta) notFound()
    return <Aviso motivo={estado.motivo} />
  }
  return <Juego estado={estado} />
}
