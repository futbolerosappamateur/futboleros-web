'use client'
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  COLORES, DISENIOS, SE_GENERAN, inicialesDe, miles, textoMotivo, type CanjesDelGrupo, type Premio,
} from '../../canjes'
import { serif, titulo } from '../../letras'
import { useConfirmar } from '../../../components/Confirmar'
import styles from './grupo.module.css'

// «uno cada 60 días» o «una cada…», según el premio
const CADA: Record<string, string> = { escudo: 'uno', camiseta: 'una', figurita: 'una', foto_equipo: 'una', trapo: 'uno' }
const HACIENDO: Record<string, string> = { escudo: 'el escudo', camiseta: 'la camiseta', trapo: 'el trapo' }

// Íconos de línea para los premios que todavía no se hicieron (como los íconos del inicio de la app)
function Icono({ codigo }: { codigo: string }) {
  const trazos: Record<string, React.ReactNode> = {
    escudo: <><path d="M12 3l7 3v5c0 5-3.2 8.3-7 10-3.8-1.7-7-5-7-10V6l7-3z" /><path d="M12 8.2l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" /></>,
    camiseta: <><path d="M8 3L4 6l2 4 2-1v12h8V9l2 1 2-4-4-3c-.6 1.5-2.1 2.5-4 2.5S8.6 4.5 8 3z" /><path d="M11 6v15M13 6v15" /></>,
    figurita: <><rect x="5" y="3" width="14" height="18" rx="2" /><circle cx="12" cy="10" r="3" /><path d="M7.5 18c.8-2.5 2.5-3.5 4.5-3.5s3.7 1 4.5 3.5" /></>,
    foto_equipo: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8" cy="11" r="1.8" /><circle cx="12" cy="10.5" r="1.8" /><circle cx="16" cy="11" r="1.8" /><path d="M5.5 17c.5-2 1.4-3 2.5-3s2 1 2.5 3M9.5 17c.5-2 1.4-3 2.5-3s2 1 2.5 3M13.5 17c.5-2 1.4-3 2.5-3s2 1 2.5 3" /></>,
    trapo: <><path d="M5 3v18" /><path d="M5 4c3-1.5 5 1.5 8 0s4-1 6 0v8c-2-1-3-1.5-6 0s-5-1.5-8 0" /><path d="M5 8c3-1.5 5 1.5 8 0s4-1 6 0" /></>,
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {trazos[codigo] ?? trazos.escudo}
    </svg>
  )
}

// Los errores de pedir_canje_gambeta, en palabras
function mensajeDe(error: string) {
  if (error.includes('solo_el_admin')) return 'Solo el admin del grupo puede canjear.'
  if (error.includes('faltan_puntos')) return 'Al grupo le faltan Gambetas.'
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
  const { confirmar, dialogo } = useConfirmar({ aceptar: styles.canjear, cancelar: styles.cancelar })

  // Hasta tres colores, en el orden en que se eligen (el primero es el principal)
  const alternarColor = (codigo: string) =>
    setColores((cs) => (cs.includes(codigo) ? cs.filter((c) => c !== codigo) : cs.length < 3 ? [...cs, codigo] : cs))

  // Canjea (descuenta las Gambetas) y enseguida pide la imagen. Si la imagen falla, la base las devuelve
  const canjear = async (p: Premio, opciones: Record<string, unknown>) => {
    if (!(await confirmar(`¿Canjear ${p.nombre.toLowerCase()} por ${miles(p.precio)} Gambetas?`, { aceptar: 'Sí, canjear' }))) return
    setError(null)
    setTrabajando(`Haciendo ${HACIENDO[p.codigo] ?? 'la imagen'}: puede tardar un minuto…`)
    try {
      const { data, error: errorCanje } = await supabase.rpc('pedir_canje_gambeta', {
        p_grupo: canjes.grupo.id, p_premio: p.codigo, p_opciones: opciones,
      })
      if (errorCanje) throw new Error(mensajeDe(errorCanje.message))
      if (data?.estado === 'pendiente') {
        const { error: errorImagen } = await supabase.functions.invoke('generar-canje', { body: { canje_id: data.id } })
        if (errorImagen) throw new Error('No se pudo hacer la imagen. El grupo recuperó las Gambetas.')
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
        if (errorImagen) throw new Error('No se pudo hacer la figurita. El grupo recuperó las Gambetas.')
      }
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo responder.')
    } finally {
      setTrabajando(null)
    }
  }

  const acciones = (p: Premio, opciones: Record<string, unknown>, listo = true) => (
    <div className={styles.acciones}>
      <button className={styles.canjear} disabled={!listo || !!trabajando} onClick={() => canjear(p, opciones)}>
        Canjear por {miles(p.precio)} Gambetas
      </button>
      <button className={styles.cancelar} disabled={!!trabajando} onClick={() => setAbierto(null)}>Cancelar</button>
    </div>
  )

  // Lo que va adentro del panel del editor, según el premio
  const editor = (p: Premio) => {
    if (p.codigo === 'escudo') {
      return (
        <>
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
          {acciones(p, { colores, estilo, texto }, colores.length > 0)}
        </>
      )
    }
    if (p.codigo === 'camiseta') {
      return (
        <>
          <p className={styles.etiqueta}>Diseño (con los colores y el escudo del grupo)</p>
          <div className={styles.opciones}>
            {DISENIOS.map((d) => (
              <button key={d.codigo} type="button" aria-pressed={disenio === d.codigo} onClick={() => setDisenio(d.codigo)}>
                {d.nombre}
              </button>
            ))}
          </div>
          {acciones(p, { diseno: disenio })}
        </>
      )
    }
    return (
      <>
        <p className={styles.etiqueta}>Con el escudo, los colores y el nombre del grupo.</p>
        {acciones(p, {})}
      </>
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
        <div className={styles.cintaSeccion}>
          <img src="/juego/app/pelota.png" alt="" />
          <span className={styles.lineaSeccion} />
          <h2 className={`${styles.tituloSeccion} ${titulo.className}`}>Canjes</h2>
          <span className={styles.lineaSeccion} />
          <img src="/juego/app/pelota.png" alt="" />
        </div>
        <p className={`${styles.bajada} ${serif.className}`}>
          Se destraban uno detrás de otro. <strong>{esAdmin ? 'Vos canjeás: sos el admin.' : 'Canjea el admin del grupo.'}</strong>
        </p>
        {trabajando && <p className={styles.trabajando} aria-live="polite">{trabajando}</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}

        <ul className={styles.premios}>
          {canjes.premios.map((p) => {
            const miniatura = (
              <div className={styles.miniatura}>
                {p.listo?.imagen
                  ? <img src={p.listo.imagen} alt={p.nombre} style={{ objectFit: p.codigo === 'trapo' ? 'cover' : 'contain' }} />
                  : <Icono codigo={p.codigo} />}
              </div>
            )
            const nombrePremio = <h3 className={`${styles.premioNombre} ${serif.className}`}>{p.nombre}</h3>
            const precio = (
              <>
                <span className={styles.precio}>{p.precio ? `${miles(p.precio)} Gambetas` : 'Sin costo'}</span>
                {p.esperaDias ? <span className={styles.cada}>{CADA[p.codigo] ?? 'uno'} cada {p.esperaDias} días</span> : null}
              </>
            )

            // Abierto: el editor se despliega dentro de la fila
            if (abierto === p.codigo) {
              return (
                <li key={p.codigo} className={`${styles.premio} ${styles.premioAbierto}`}>
                  <div className={styles.premioCabeza}>
                    {miniatura}
                    <div>{nombrePremio}{precio}</div>
                    <button className={styles.plegar} onClick={() => setAbierto(null)} disabled={!!trabajando} aria-label="Cerrar">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                  <div className={styles.panelEditor}>{editor(p)}</div>
                </li>
              )
            }

            return (
              <li key={p.codigo} className={styles.premio}>
                {miniatura}
                <div>
                  {nombrePremio}
                  {precio}
                  {!SE_GENERAN.has(p.codigo) ? (
                    <p className={`${styles.estado} ${styles.estadoProximo}`}>Próximamente</p>
                  ) : p.motivo ? (
                    <p className={styles.estado}>{textoMotivo(p, canjes.puntos)}</p>
                  ) : !esAdmin ? (
                    <p className={styles.estado}>Disponible: lo canjea el admin del grupo</p>
                  ) : (
                    <button
                      className={`${styles.canjear} ${styles.canjearChico}`}
                      disabled={!!trabajando}
                      onClick={() => { setError(null); setAbierto(p.codigo) }}
                    >
                      {p.listo ? 'Hacer uno nuevo' : 'Canjear'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
      {dialogo}
    </>
  )
}
