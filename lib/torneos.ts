// Torneos: lo que comparten las páginas de /torneos. La base está en supabase/torneos.sql: todo se lee y se
// escribe por sus funciones, que devuelven lo que describen estos tipos
import type { SupabaseClient } from '@supabase/supabase-js'

export type Formato = 'liga' | 'eliminacion'
export type EstadoTorneo = 'borrador' | 'inscripcion' | 'en_juego' | 'terminado' | 'cancelado'

// Un jugador como lo deja ver la base: los menores llegan con el nombre de pila y la inicial, sin foto ni perfil
export type JugadorT = {
  id?: string
  nombre: string
  foto?: string
  username?: string
  estado?: 'invitado' | 'aceptado' | 'rechazado'
  menor?: boolean
}

export type TorneoT = {
  id: number
  slug: string
  nombre: string
  descripcion: string | null
  formato: Formato
  idaYVuelta: boolean
  modalidad: string
  provincia: string
  localidad: string
  fechaInicio: string | null
  inscripcionHasta: string | null
  cupo: number
  jugadoresMin: number
  jugadoresMax: number
  inscripcion: string | null
  premios: string | null
  reglas: string | null
  contacto: string | null
  admiteMenores: boolean
  estado: EstadoTorneo
  campeon: number | null
  inscripcionAbierta: boolean
  destacado: boolean
  flyer: string | null
  flyerIntentos: number | null
  creado: string
  organizador: string | null
}

export type SedeT = { id: number; nombre: string; direccion: string | null; mapa: string | null; canchas: number }

export type EquipoT = {
  id: number
  nombre: string
  escudo: string | null
  grupo: number | null
  estado: 'postulado' | 'aceptado' | 'rechazado' | 'retirado'
  motivo: string | null
  creado: string
  jugadores: JugadorT[]
}

export type StatT = JugadorT & { equipo: number; goles: number; amarillas: number; rojas: number }

export type PartidoT = {
  id: number
  fase: Formato
  ronda: number
  orden: number
  local: number | null
  visitante: number | null
  fecha: string | null
  hora: string | null
  sede: number | null
  cancha: number | null
  estado: 'pendiente' | 'jugado'
  golesLocal: number | null
  golesVisitante: number | null
  penalesLocal: number | null
  penalesVisitante: number | null
  ganador: number | null
  sigueEn: number | null
  sigueComo: 'local' | 'visitante' | null
  stats: StatT[]
}

export type FilaTabla = {
  equipo: number; pj: number; pg: number; pe: number; pp: number; gf: number; gc: number; pts: number; puesto: number
}

export type GoleadorT = JugadorT & { equipo: number; goles: number; pj: number }

export type Detalle = {
  torneo: TorneoT
  sedes: SedeT[]
  equipos: EquipoT[]
  partidos: PartidoT[]
  tabla: FilaTabla[]
  goleadores: GoleadorT[]
}

// torneo_publico: el detalle más qué es quien mira
export type DetallePublico = Detalle & {
  yo: { sesion: boolean; organiza: boolean; dueno: boolean; equipo: number | null }
}

export type FlyerT = {
  id: number
  estado: 'pendiente' | 'generando' | 'listo' | 'fallido'
  imagen: string | null
  opciones: { colores?: string[]; estilo?: string } | null
  creado: string
}

// torneo_organizador: el detalle completo más lo del que lo maneja
export type DetalleOrganizador = Detalle & {
  rol: 'organizador' | 'colaborador'
  esPro: boolean
  creditos: number
  colaboradores: { id: string; nombre: string; username: string | null }[]
  flyers: FlyerT[]
}

// torneos_publicos
export type TorneoLista = {
  slug: string
  nombre: string
  formato: Formato
  modalidad: string
  provincia: string
  localidad: string
  fechaInicio: string | null
  inscripcionHasta: string | null
  cupo: number
  estado: EstadoTorneo
  inscripcionAbierta: boolean
  equipos: number
  flyer: string | null
  campeon: string | null
  creado: string
}

// mis_torneos
export type MisTorneos = {
  visible: boolean
  sesion?: boolean
  esPro: boolean
  organiza: number
  invitaciones: { equipo: number; equipoNombre: string; torneo: string; slug: string; localidad: string; provincia: string }[]
  torneos: {
    slug: string
    nombre: string
    estado: EstadoTorneo
    formato: Formato
    modalidad: string
    localidad: string
    provincia: string
    flyer: string | null
    equipo: { id: number; nombre: string; escudo: string | null; estado: string }
    campeon: boolean
    puesto: number | null
    pj: number
    goles: number
    amarillas: number
    rojas: number
    proximo: {
      ronda: number; fecha: string | null; hora: string | null; rival: string | null
      sede: string | null; direccion: string | null; cancha: number | null
    } | null
  }[]
  grupos: {
    id: number
    nombre: string
    foto: string | null
    integrantes: { id: string; nombre: string; foto: string | null; mayor: boolean }[]
  }[]
  equipos: {
    id: number
    grupo: number
    nombre: string
    estado: 'postulado' | 'aceptado' | 'rechazado'
    motivo: string | null
    torneo: {
      id: number; slug: string; nombre: string; estado: EstadoTorneo
      jugadoresMin: number; jugadoresMax: number; admiteMenores: boolean
      // Llegan desde supabase/torneos_lista_cerrada.sql: hasta que se corre, no vienen (MisTorneos.tsx lo resuelve)
      inscripcionAbierta?: boolean
      inscripcionHasta?: string | null
    }
    jugadores: { id: string; nombre: string; estado: 'invitado' | 'aceptado' | 'rechazado' }[]
  }[]
  abiertos: {
    id: number
    slug: string
    nombre: string
    formato: Formato
    modalidad: string
    provincia: string
    localidad: string
    fechaInicio: string | null
    inscripcionHasta: string | null
    cupo: number
    equipos: number
    jugadoresMin: number
    jugadoresMax: number
    admiteMenores: boolean
    inscripcion: string | null
    flyer: string | null
  }[]
}

// torneos_organizador
export type TorneosOrganizador = {
  visible: boolean
  sesion?: boolean
  esPro: boolean
  creditos: number
  torneos: {
    id: number
    slug: string
    nombre: string
    estado: EstadoTorneo
    formato: Formato
    modalidad: string
    localidad: string
    provincia: string
    cupo: number
    // Llega desde supabase/torneos_inscripcion_cerrada.sql: hasta que se corre, no viene y se toma como abierta
    inscripcionAbierta?: boolean
    rol: 'organizador' | 'colaborador'
    destacado: boolean
    flyer: string | null
    equipos: number
    postulaciones: number
    partidos: number
    jugados: number
  }[]
}

// Lo que se carga de un torneo (guardar_torneo)
export type DatosTorneo = {
  nombre: string
  descripcion: string
  formato: Formato
  idaYVuelta: boolean
  modalidad: string
  provincia: string
  localidad: string
  fechaInicio: string
  inscripcionHasta: string
  cupo: number
  jugadoresMin: number
  jugadoresMax: number
  inscripcion: string
  premios: string
  reglas: string
  contacto: string
  admiteMenores: boolean
}

// ── Palabras ─────────────────────────────────────────────────────────────────────

export const FORMATOS: Record<Formato, string> = { liga: 'Liga', eliminacion: 'Eliminación directa' }

export const MODALIDADES: Record<string, string> = {
  futbol5: 'Fútbol 5', futbol6: 'Fútbol 6', futbol7: 'Fútbol 7', futbol8: 'Fútbol 8', futbol11: 'Fútbol 11',
}

// Cuántos entran a la cancha en cada modalidad: lo mínimo de una lista
export const EN_CANCHA: Record<string, number> = { futbol5: 5, futbol6: 6, futbol7: 7, futbol8: 8, futbol11: 11 }

export const ESTADOS: Record<EstadoTorneo, string> = {
  borrador: 'Borrador',
  inscripcion: 'Inscripción abierta',
  en_juego: 'En juego',
  terminado: 'Terminado',
  cancelado: 'Cancelado',
}

export const PROVINCIAS = [
  'Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy',
  'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis',
  'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
]

// Los topes de cada campo: los mismos que recorta la base
export const LARGO_T = {
  nombre: 60, descripcion: 600, localidad: 60, inscripcion: 120, premios: 200, reglas: 2000, contacto: 100,
  sede: 60, direccion: 120, mapa: 300, motivo: 200, usuario: 40,
} as const

// Los colores y estilos del afiche (los que acepta pedir_flyer_torneo)
export const COLORES_FLYER: { codigo: string; nombre: string; hex: string }[] = [
  { codigo: 'azul_marino', nombre: 'Azul marino', hex: '#12264d' },
  { codigo: 'azul', nombre: 'Azul', hex: '#1e5bc6' },
  { codigo: 'celeste', nombre: 'Celeste', hex: '#6cb4ee' },
  { codigo: 'rojo', nombre: 'Rojo', hex: '#d62828' },
  { codigo: 'bordo', nombre: 'Bordó', hex: '#7b1e2b' },
  { codigo: 'verde', nombre: 'Verde', hex: '#1f8a4c' },
  { codigo: 'amarillo', nombre: 'Amarillo', hex: '#f2c400' },
  { codigo: 'naranja', nombre: 'Naranja', hex: '#f07f1a' },
  { codigo: 'violeta', nombre: 'Violeta', hex: '#6f3fb5' },
  { codigo: 'negro', nombre: 'Negro', hex: '#151515' },
  { codigo: 'blanco', nombre: 'Blanco', hex: '#ffffff' },
  { codigo: 'gris', nombre: 'Gris', hex: '#8a8f98' },
]

export const ESTILOS_FLYER: { codigo: string; nombre: string; detalle: string }[] = [
  { codigo: 'clasico', nombre: 'Clásico', detalle: 'Afiche de club, con escudo y laureles' },
  { codigo: 'moderno', nombre: 'Moderno', detalle: 'Formas limpias y mucho contraste' },
  { codigo: 'barrio', nombre: 'De barrio', detalle: 'Pintado a mano, fileteado y potrero' },
]

// ── Fechas ───────────────────────────────────────────────────────────────────────

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
  'noviembre', 'diciembre']

// 'AAAA-MM-DD' sin pasar por zonas horarias
function partes(iso: string | null | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  if (!m) return null
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  return { anio, mes, dia, semana: new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() }
}

// «9 de enero de 2027»
export function fechaLarga(iso: string | null | undefined) {
  const p = partes(iso)
  return p ? `${p.dia} de ${MESES[p.mes - 1]} de ${p.anio}` : ''
}

// «sáb 9/1»
export function fechaCorta(iso: string | null | undefined) {
  const p = partes(iso)
  return p ? `${DIAS[p.semana]} ${p.dia}/${p.mes}` : ''
}

// «sáb 9/1 · 20:30», o lo que haya
export function cuandoSeJuega(fecha: string | null, hora: string | null) {
  return [fechaCorta(fecha), hora ?? ''].filter(Boolean).join(' · ')
}

export const zona = (t: { localidad: string; provincia: string }) => `${t.localidad}, ${t.provincia}`

// ── Errores de la base, en palabras ──────────────────────────────────────────────

const ERRORES: [string, string][] = [
  ['solo_plan10', 'Para esto hace falta el Plan 10.'],
  ['solo_mayores', 'Los torneos los organiza un mayor de 18 años.'],
  ['demasiados_torneos', 'Ya tenés 10 torneos abiertos: terminá o cancelá alguno antes de crear otro.'],
  ['datos_invalidos', 'Revisá los datos: falta algo o hay un número fuera de lo permitido.'],
  ['torneo_cerrado', 'El torneo ya terminó o se canceló: no se puede cambiar.'],
  ['ya_hay_fixture', 'Con el fixture armado no se cambia el formato.'],
  ['cupo_menor_que_equipos', 'Ya hay más equipos aceptados que ese cupo.'],
  ['ya_hay_equipos', 'Ya hay equipos anotados: eso no se puede cambiar ahora.'],
  ['ya_hay_resultados', 'Ya hay resultados cargados: primero hay que borrarlos.'],
  ['estado_invalido', 'El torneo no está en un estado que permita eso.'],
  ['demasiadas_sedes', 'Un torneo puede tener hasta 10 sedes.'],
  ['sin_sede', 'Esa sede ya no existe.'],
  ['sede_invalida', 'La sede o la cancha no son de este torneo.'],
  ['faltan_equipos', 'Faltan equipos para eso.'],
  ['fixture_invalido', 'El fixture no se pudo guardar. Probá armarlo de nuevo.'],
  ['resultado_invalido', 'Revisá el resultado.'],
  ['faltan_penales', 'En la eliminación no hay empate: cargá los penales (no pueden quedar iguales).'],
  ['siguiente_ya_jugado', 'El partido que sigue ya se jugó: primero hay que borrar ese resultado.'],
  ['stats_invalidas', 'Revisá los goles y las tarjetas: un jugador no puede tener más goles que su equipo.'],
  ['torneo_no_en_juego', 'El torneo no se está jugando.'],
  ['sin_permiso', 'No tenés permiso para cargar resultados en este torneo.'],
  ['solo_el_admin', 'Solo el admin del grupo puede hacer eso.'],
  ['no_es_tu_torneo', 'Solo el organizador del torneo puede hacer eso.'],
  ['opciones_invalidas', 'Elegí entre uno y tres colores y un estilo.'],
  ['sin_flyer', 'Ese afiche ya no está.'],
  ['sin_acceso', 'Tu cuenta todavía no tiene acceso a Torneos.'],
  ['sin_sesion', 'Se cerró la sesión. Volvé a entrar.'],
]

export function mensajeDeError(error: string | null | undefined) {
  const texto = error ?? ''
  for (const [codigo, mensaje] of ERRORES) if (texto.includes(codigo)) return mensaje
  if (/JWT|permission denied/i.test(texto)) return 'Se cerró la sesión. Volvé a entrar.'
  return 'No se pudo hacer. Probá de nuevo en un rato.'
}

// Las respuestas { ok: false, motivo } de las funciones
export function mensajeDeMotivo(r: { motivo?: string; min?: number; max?: number; jugadores?: string[] } | null | undefined) {
  const quienes = (r?.jugadores ?? []).join(', ')
  switch (r?.motivo) {
    case 'inscripcion_cerrada': return 'La inscripción ya cerró.'
    case 'cantidad': return `La lista tiene que tener entre ${r.min} y ${r.max} jugadores.`
    case 'no_son_del_grupo': return 'Alguno de la lista ya no está en el grupo.'
    case 'edad': return `Este torneo es para mayores de 18 con la fecha de nacimiento cargada en su perfil. No pueden anotarse: ${quienes}.`
    case 'otro_equipo': return `Ya están en la lista de otro equipo de este torneo: ${quienes}.`
    case 'cupo_completo': return 'El torneo ya tiene el cupo completo: para aceptar a otro, agrandá el cupo.'
    case 'no_se_puede': return 'Eso ya no se puede hacer.'
    case 'sin_invitacion': return 'Esa invitación ya no está.'
    case 'sin_usuario': return 'No hay ninguna cuenta con ese usuario.'
    case 'demasiados': return 'Un torneo puede tener hasta 10 colaboradores.'
    case 'sin_credito': return 'No tenés ningún destacado sin usar.'
    case 'sin_destacado': return 'El torneo todavía no está destacado.'
    case 'en_curso': return 'Ya hay un afiche haciéndose: esperá a que termine.'
    case 'sin_intentos': return 'Ya usaste los afiches de este destacado.'
    default: return 'No se pudo hacer. Probá de nuevo en un rato.'
  }
}

// Llama a una función de la base y devuelve el error en palabras, o null si salió bien
export async function llamar(supabase: SupabaseClient, funcion: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(funcion, args)
  if (error) return mensajeDeError(error.message)
  if (data && typeof data === 'object' && (data as { ok?: boolean }).ok === false) return mensajeDeMotivo(data)
  return null
}

// ── La app ───────────────────────────────────────────────────────────────────────

// Dentro de la app (screens/Torneos.js), las páginas van sin el encabezado ni el pie del sitio y con los colores de
// la app. La entrada (/torneos/entrar) deja esta cookie con el tema: 'oscuro' o 'claro'
export const COOKIE_APP = 'fut_app'

// Lo que la página le pide a la app (la app escucha en el onMessage del WebView)
export function avisarALaApp(mensaje: Record<string, unknown>) {
  const puente = (window as unknown as { ReactNativeWebView?: { postMessage: (m: string) => void } }).ReactNativeWebView
  if (!puente) return false
  puente.postMessage(JSON.stringify(mensaje))
  return true
}
