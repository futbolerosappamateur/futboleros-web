// Edad mínima para usar Futboleros (13) y mayoría de edad (18). Los menores de 18 no tienen perfil público (lo
// fuerza la base: futboleros/supabase/produccion_seguridad.sql) y en la app ven anuncios no personalizados.
// Igual que utils/edad.js de la app: si cambia un número, cambiarlo en los dos y en los textos legales
export const EDAD_MINIMA = 13
export const MAYORIA_DE_EDAD = 18

// Años cumplidos hoy desde 'AAAA-MM-DD' (como lo guarda el perfil y como lo da un <input type="date">), o null
export function edadDesde(fechaIso: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fechaIso ?? ''))
  if (!m) return null
  const hoy = new Date()
  let edad = hoy.getFullYear() - Number(m[1])
  const mes = hoy.getMonth() + 1
  const dia = hoy.getDate()
  if (mes < Number(m[2]) || (mes === Number(m[2]) && dia < Number(m[3]))) edad--
  return edad
}

// Una fecha de nacimiento posible: AAAA-MM-DD real, desde 1920 y no en el futuro
export function fechaNacimientoValida(fechaIso: string | null | undefined): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fechaIso ?? ''))
  if (!m) return false
  const [anio, mes, dia] = m.slice(1).map(Number)
  const f = new Date(anio, mes - 1, dia)
  return anio >= 1920 && f <= new Date() && f.getFullYear() === anio && f.getMonth() === mes - 1 && f.getDate() === dia
}
