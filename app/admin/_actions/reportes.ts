'use server'

import { revalidatePath } from 'next/cache'
import { clienteAdmin } from '@/lib/supabase/admin'
import type { Resultado } from './usuarios'

// Cerrar una denuncia con lo que se hizo (queda como constancia)
export async function cerrarReporte(id: string, estado: 'resuelto' | 'descartado', nota: string): Promise<Resultado> {
  if (estado !== 'resuelto' && estado !== 'descartado') return { ok: false, error: 'Estado no válido' }
  const supabase = await clienteAdmin()
  const { error } = await supabase
    .from('reportes')
    .update({ estado, nota: nota.trim().slice(0, 500) || null, resuelto_en: new Date().toISOString() })
    .eq('id', id)
    .eq('estado', 'pendiente')
  if (error) return { ok: false, error: error.message }
  revalidatePath('/admin/reportes')
  return { ok: true }
}

// Sacar una figurita denunciada: deja de estar en el perfil y en su galería (app y web). Con eso se libera la del
// mes y el jugador puede hacer otra. El archivo queda en el bucket por si hace falta como constancia
export async function quitarFigurita(usuarioId: string, url: string): Promise<Resultado> {
  if (!url) return { ok: false, error: 'La denuncia no tiene la figurita' }
  const supabase = await clienteAdmin()
  const [perfil, guardada, galeria] = await Promise.all([
    supabase.from('perfiles').update({ imagen_ia: null }).eq('id', usuarioId).eq('imagen_ia', url),
    supabase.from('perfiles').update({ imagen_ia_guardada: null }).eq('id', usuarioId).eq('imagen_ia_guardada', url),
    supabase.from('figuritas_generadas').delete().eq('user_id', usuarioId).eq('url', url),
  ])
  const error = perfil.error || galeria.error || (guardada.error && !/imagen_ia_guardada/.test(guardada.error.message) ? guardada.error : null)
  if (error) return { ok: false, error: error.message }
  revalidatePath('/admin/reportes')
  return { ok: true }
}
