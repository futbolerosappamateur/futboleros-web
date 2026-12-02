// Lo que comparten la página de La Gambeta del grupo y su editor de canjes (supabase/gambeta_canjes.sql).

// Los colores del editor del escudo: los mismos códigos que gambeta_color_valido (base) y COLORES de generar-canje
export const COLORES = [
  { codigo: 'azul_marino', nombre: 'Azul marino', hex: '#13284a' },
  { codigo: 'azul', nombre: 'Azul', hex: '#1f5fbf' },
  { codigo: 'celeste', nombre: 'Celeste', hex: '#6cb4ee' },
  { codigo: 'rojo', nombre: 'Rojo', hex: '#c8102e' },
  { codigo: 'bordo', nombre: 'Bordó', hex: '#7a1f2b' },
  { codigo: 'verde', nombre: 'Verde', hex: '#1e7a3c' },
  { codigo: 'amarillo', nombre: 'Amarillo', hex: '#f2c200' },
  { codigo: 'naranja', nombre: 'Naranja', hex: '#f07c00' },
  { codigo: 'violeta', nombre: 'Violeta', hex: '#5b2a86' },
  { codigo: 'negro', nombre: 'Negro', hex: '#111111' },
  { codigo: 'blanco', nombre: 'Blanco', hex: '#ffffff' },
  { codigo: 'gris', nombre: 'Gris', hex: '#8a8d91' },
] as const

export const DISENIOS = [
  { codigo: 'lisa', nombre: 'Lisa' },
  { codigo: 'bastones', nombre: 'Bastones' },
  { codigo: 'banda', nombre: 'Banda' },
  { codigo: 'mitades', nombre: 'Mitad y mitad' },
] as const

// «Los Pibes del Jueves» → «LPJ» (igual que iniciales de generar-canje)
export function inicialesDe(nombre: string) {
  const vacias = new Set(['DE', 'DEL', 'Y', 'E', 'A', 'EN', 'AL'])
  const palabras = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean)
  const letras = palabras.filter((p) => !vacias.has(p)).map((p) => p[0]).join('').slice(0, 4)
  return letras.length >= 2 ? letras : (palabras.join('') || 'FUT').slice(0, 3)
}

// 120.000 con el punto de los miles, igual en el servidor y en el navegador
export const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

// «2026-12-02T…» → «2/12» (la fecha de la Argentina)
export function diaMes(fecha: string) {
  const d = new Date(new Date(fecha).getTime() - 3 * 3600 * 1000)
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`
}

// Los premios que ya se pueden generar (la figurita con la camiseta y la foto del equipo vienen después)
export const SE_GENERAN = new Set(['escudo', 'camiseta', 'trapo'])

export interface Premio {
  codigo: string
  nombre: string
  precio: number
  esperaDias: number
  requiere: string | null
  motivo: string | null      // null: se puede canjear ahora (gambeta_motivo_canje)
  ultimo: { id: number; estado: string; imagen: string | null; creado: string } | null
  listo: { imagen: string | null; creado: string; opciones: Record<string, unknown> } | null
  desde: string | null       // cuándo termina la espera desde el último
}

export interface Integrante {
  id: string
  nombre: string
  foto: string | null
  figurita: string | null
  permiso: boolean
  puedeRecibir: boolean
}

// Lo que devuelve canjes_gambeta
export interface CanjesDelGrupo {
  grupo: { id: number; nombre: string | null; foto: string | null; esAdmin: boolean }
  puntos: number
  tope: number
  premios: Premio[]
  integrantes: Integrante[]
  pedidosParaMi: { id: number; creado: string }[]
}

const NOMBRE_CORTO: Record<string, string> = {
  escudo: 'el escudo', camiseta: 'la camiseta', figurita: 'una figurita', foto_equipo: 'la foto del equipo', trapo: 'el trapo',
}

// Por qué todavía no se puede canjear, en palabras
export function textoMotivo(p: Premio, puntos: number): string {
  if (!p.motivo) return ''
  if (p.motivo.startsWith('falta_')) return `Primero, ${NOMBRE_CORTO[p.motivo.slice(6)] ?? 'el anterior'}`
  switch (p.motivo) {
    case 'faltan_figuritas': return 'Cuando todos tengan su figurita del grupo'
    case 'en_curso': return p.ultimo?.estado === 'esperando_ok' ? 'Esperando que la persona acepte' : 'En camino'
    case 'espera': return p.desde ? `El próximo, desde el ${diaMes(p.desde)}` : 'Hay que esperar'
    case 'faltan_puntos': return `Faltan ${miles(Math.max(0, p.precio - puntos))} Gambetas`
    default: return 'Todavía no'
  }
}
