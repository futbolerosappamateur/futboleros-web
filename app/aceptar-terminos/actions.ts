'use server'

import { createClient } from '@/lib/supabase/server'
import { TERMINOS_VERSION } from '@/lib/terminos'
import { EDAD_MINIMA, edadDesde, fechaNacimientoValida } from '@/lib/edad'

// Guarda la versión aceptada con la sesión del usuario; la fecha la pone la base (trigger perfiles_terminos).
// fechaNacimiento (AAAA-MM-DD): la de las cuentas que no la tienen (Google); mínimo 13 años
export async function aceptarTerminos(fechaNacimiento?: string): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Tu sesión venció. Volvé a ingresar.' }

  if (fechaNacimiento !== undefined) {
    if (!fechaNacimientoValida(fechaNacimiento)) return { error: 'Ingresá tu fecha de nacimiento.' }
    if ((edadDesde(fechaNacimiento) ?? 0) < EDAD_MINIMA) return { error: `Futboleros es para mayores de ${EDAD_MINIMA} años.` }
  }
  const cambios = { terminos_version: TERMINOS_VERSION, ...(fechaNacimiento ? { fecha_nacimiento: fechaNacimiento } : {}) }

  const { data, error } = await supabase
    .from('perfiles').update(cambios).eq('id', user.id).select('id')
  if (error) return { error: 'No se pudo guardar. Probá de nuevo.' }
  if (data.length) return { ok: true }

  // Sin perfil todavía (una cuenta de email que nunca lo completó): se crea como al entrar con Google
  const { error: errorAlta } = await supabase.from('perfiles').insert({
    id: user.id,
    nombre: user.user_metadata?.nombre_completo || user.user_metadata?.nombre || user.user_metadata?.full_name || '',
    siguiendo: [],
    disponible_invitaciones: true,
    ...cambios,
  })
  return errorAlta ? { error: 'No se pudo guardar. Probá de nuevo.' } : { ok: true }
}
