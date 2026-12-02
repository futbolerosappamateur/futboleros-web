'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  COLORES, DISENIOS, SE_GENERAN, inicialesDe, miles, textoMotivo, type CanjesDelGrupo, type Premio,
} from '../../canjes'
import { titulo } from '../../letras'
import styles from './grupo.module.css'

// «uno cada 60 días» o «una cada…», según el premio
const CADA: Record<string, string> = { escudo: 'uno', camiseta: 'una', figurita: 'una', foto_equipo: 'una', trapo: 'uno' }
const HACIENDO: Record<string, string> = { escudo: 'el escudo', camiseta: 'la camiseta', trapo: 'el trapo' }

// Los errores de pedir_canje_gambeta, en palabras
function mensajeDe(error: string) {
  if (error.includes('solo_el_admin')) return 'Solo el admin del grupo puede canjear.'
  if (error.includes('faltan_puntos')) return 'Al grupo le faltan puntos.'
  if (error.includes('espera')) return 'Todavía no pasó la espera desde el último.'
  if (error.includes('en_curso')) return 'Ya hay uno en camino.'
  if (error.includes('falta_')) return 'Primero hay que tener el premio anterior.'
  return 'No se pudo canjear. Probá de nuevo en un rato.'
}

export default function CanjesGrupo({ canjes }: { canjes: CanjesDelGrupo }) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const nombre = canjes.grupo.nombre?.trim() || 'Tu grupo'
  const esAdmin = canjes.grupo.esAdmin

  const [abierto, setAbierto] = useState<string | null>(null)       // el premio con el editor abierto
  const [trabajando, setTrabajando] = useState<string | null>(null) // lo que se está haciendo
  const [error, setError] = useState<string | null>(null)
  const [colores, setColores] = useState<string[]>(['azul_marino', 'amarillo'])
  const [estilo, setEstilo] = useState<'clasico' | 'retro'>('clasico')
  const [texto, setTexto] = useState<'iniciales' | 'nombre'>('iniciales')
  const [disenio, setDisenio] = useState<string>('lisa')

  // Hasta tres colores, en el orden en que se eligen (el primero es el principal)
  const alternarColor = (codigo: string) =>
    setColores((cs) => (cs.includes(codigo) ? cs.filter((c) => c !== codigo) : cs.length < 3 ? [...cs, codigo] : cs))

  // Canjea (descuenta los puntos) y enseguida pide la imagen. Si la imagen falla, la base devuelve los puntos
  const canjear = async (p: Premio, opciones: Record<string, unknown>) => {
    if (!window.confirm(`¿Canjear ${p.nombre.toLowerCase()} por ${miles(p.precio)} puntos?`)) return
    setError(null)
    setTrabajando(`Haciendo ${HACIENDO[p.codigo] ?? 'la imagen'}: puede tardar un minuto…`)
    try {
      const { data, error: errorCanje } = await supabase.rpc('pedir_canje_gambeta', {
        p_grupo: canjes.grupo.id, p_premio: p.codigo, p_opciones: opciones,
      })
      if (errorCanje) throw new Error(mensajeDe(errorCanje.message))
      if (data?.estado === 'pendiente') {
        const { error: errorImagen } = await supabase.functions.invoke('generar-canje', { body: { canje_id: data.id } })
        if (errorImagen) throw new Error('No se pudo hacer la imagen. El grupo recuperó los puntos.')
      }
      setAbierto(null)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo canjear.')
    } finally {
      setTrabajando(null)
    }
  }

  // La persona acepta (o no) que el grupo haga su figurita con su foto; si acepta, se hace en el momento
  const responder = async (canjeId: number, acepta: boolean) => {
    setError(null)
    setTrabajando(acepta ? 'Haciendo tu figurita del grupo: puede tardar un minuto…' : 'Un momento…')
    try {
      const { data, error: errorRespuesta } = await supabase.rpc('responder_figurita_gambeta', {
        p_canje: canjeId, p_acepta: acepta,
      })
      if (errorRespuesta || !data?.ok) throw new Error('No se pudo responder. Probá de nuevo.')
      if (acepta) {
        const { error: errorImagen } = await supabase.functions.invoke('generar-canje', { body: { canje_id: canjeId } })
        if (errorImagen) throw new Error('No se pudo hacer la figurita. El grupo recuperó los puntos.')
      }
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo responder.')
    } finally {
      setTrabajando(null)
    }
  }

  const editor = (p: Premio) => {
    const boton = (opciones: Record<string, unknown>, listo = true) => (
      <div className={styles.acciones}>
        <button className={styles.canjear} disabled={!listo || !!trabajando} onClick={() => canjear(p, opciones)}>
          Canjear por {miles(p.precio)} puntos
        </button>
        <button className={styles.cancelar} disabled={!!trabajando} onClick={() => setAbierto(null)}>Cancelar</button>
      </div>
    )
    if (p.codigo === 'escudo') {
      return (
        <div className={styles.editor}>
          <p className={styles.etiqueta}>Colores: hasta tres (el primero es el principal)</p>
          <div className={styles.paleta}>
            {COLORES.map((c) => {
              const orden = colores.indexOf(c.codigo)
              return (
                <button
                  key={c.codigo}
                  type="button"
                  className={`${styles.color} ${orden >= 0 ? styles.colorElegido : ''}`}
                  style={{ background: c.hex }}
                  onClick={() => alternarColor(c.codigo)}
                  aria-pressed={orden >= 0}
                  aria-label={c.nombre}
                  title={c.nombre}
                >
                  {orden >= 0 ? orden + 1 : ''}
                </button>
              )
            })}
          </div>
          <p className={styles.etiqueta}>Estilo</p>
          <div className={styles.opciones}>
            <button type="button" aria-pressed={estilo === 'clasico'} onClick={() => setEstilo('clasico')}>Clásico</button>
            <button type="button" aria-pressed={estilo === 'retro'} onClick={() => setEstilo('retro')}>Retro</button>
          </div>
          <p className={styles.etiqueta}>Texto</p>
          <div className={styles.opciones}>
            <button type="button" aria-pressed={texto === 'iniciales'} onClick={() => setTexto('iniciales')}>
              Iniciales ({inicialesDe(nombre)})
            </button>
            <button type="button" aria-pressed={texto === 'nombre'} onClick={() => setTexto('nombre')}>Nombre completo</button>
          </div>
          {boton({ colores, estilo, texto }, colores.length > 0)}
        </div>
      )
    }
    if (p.codigo === 'camiseta') {
      return (
        <div className={styles.editor}>
          <p className={styles.etiqueta}>Diseño (con los colores y el escudo del grupo)</p>
          <div className={styles.opciones}>
            {DISENIOS.map((d) => (
              <button key={d.codigo} type="button" aria-pressed={disenio === d.codigo} onClick={() => setDisenio(d.codigo)}>
                {d.nombre}
              </button>
            ))}
          </div>
          {boton({ diseno: disenio })}
        </div>
      )
    }
    return (
      <div className={styles.editor}>
        <p className={styles.etiqueta}>Con el escudo, los colores y el nombre del grupo.</p>
        {boton({})}
      </div>
    )
  }

  return (
    <>
      {canjes.pedidosParaMi.map((pedido) => (
        <section key={pedido.id} className={`${styles.tarjeta} ${styles.pedido}`}>
          <p>
            El admin quiere hacer tu figurita del grupo con la camiseta del equipo, usando tu foto. ¿Aceptás? Si
            aceptás, no te lo vuelve a preguntar para este grupo.
          </p>
          <div className={styles.acciones}>
            <button className={styles.canjear} disabled={!!trabajando} onClick={() => responder(pedido.id, true)}>Acepto</button>
            <button className={styles.cancelar} disabled={!!trabajando} onClick={() => responder(pedido.id, false)}>No, gracias</button>
          </div>
        </section>
      ))}

      <section className={styles.tarjeta}>
        <h2 className={`${styles.subtitulo} ${titulo.className}`}>Canjes</h2>
        <p className={styles.nota}>Se destraban uno detrás de otro. {esAdmin ? 'Vos canjeás: sos el admin.' : 'Canjea el admin del grupo.'}</p>
        {trabajando && <p className={styles.trabajando} aria-live="polite">{trabajando}</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <ul className={styles.premios}>
          {canjes.premios.map((p) => (
            <li key={p.codigo} className={styles.premio}>
              <div className={styles.premioCabeza}>
                <h3>{p.nombre}</h3>
                <span className={styles.precio}>
                  {p.precio ? `${miles(p.precio)} puntos` : 'Sin costo'}
                  {p.esperaDias ? ` · ${CADA[p.codigo] ?? 'uno'} cada ${p.esperaDias} días` : ''}
                </span>
              </div>
              {p.listo?.imagen && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.listo.imagen} alt={p.nombre} className={styles.imagenPremio} />
              )}
              {!SE_GENERAN.has(p.codigo) ? (
                <p className={styles.estado}>Próximamente</p>
              ) : p.motivo ? (
                <p className={styles.estado}>{textoMotivo(p, canjes.puntos)}</p>
              ) : !esAdmin ? (
                <p className={styles.estado}>Disponible: lo canjea el admin del grupo</p>
              ) : abierto === p.codigo ? (
                editor(p)
              ) : (
                <button className={styles.canjear} disabled={!!trabajando} onClick={() => { setError(null); setAbierto(p.codigo) }}>
                  {p.listo ? 'Hacer uno nuevo' : 'Canjear'}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
