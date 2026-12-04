'use client'
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from 'react'
import {
  COLORES_FLYER, ESTILOS_FLYER, avisarALaApp, llamar, mensajeDeError, mensajeDeMotivo,
} from '@/lib/torneos'
import type { Contexto } from './Panel'
import styles from '../../torneos.module.css'

// Lo que la app contesta por el puente (screens/Torneos.js)
type InfoTienda = { disponible?: boolean; precio?: string | null }
type ResultadoCompra = { estado?: 'comprado' | 'cancelado' | 'error'; mensaje?: string }
type VentanaApp = Window & {
  __futbolerosDestacado?: (info: InfoTienda) => void
  __futbolerosCompra?: (resultado: ResultadoCompra) => void
}

const espera = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// El torneo destacado: va primero en el listado (dentro de su estado) y lleva un afiche hecho con IA con el nombre
// del torneo. Es lo único que se cobra de Torneos, y se compra solo dentro de la app, por la tienda (Google Play):
// la página le pide la compra a la app y la app le avisa cómo salió. La compra queda como un «destacado sin usar»
// (la acredita el servidor: supabase/functions/acreditar-destacado y el aviso de RevenueCat) y acá se usa en el torneo.
// Cada destacado trae 3 afiches para elegir
export default function PanelDestacado({ ctx }: { ctx: Contexto }) {
  const { d, supabase, hacer, recargar, trabajando, enApp } = ctx
  const t = d.torneo
  const [tienda, setTienda] = useState<InfoTienda | null>(null)
  const [sinPuente, setSinPuente] = useState(false)
  const [haciendo, setHaciendo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [colores, setColores] = useState<string[]>(['azul_marino', 'amarillo'])
  const [estilo, setEstilo] = useState('clasico')
  const despuesDeComprar = useRef<(r: ResultadoCompra) => void>(() => {})

  const usar = () => hacer(() => llamar(supabase, 'usar_destacado_torneo', { p_torneo: t.id }))

  // La compra ya está hecha en la tienda: se espera a que el servidor la acredite y se usa en este torneo
  despuesDeComprar.current = async (r: ResultadoCompra) => {
    if (r?.estado === 'cancelado') {
      setHaciendo(null)
      return
    }
    if (r?.estado !== 'comprado') {
      setHaciendo(null)
      setError(r?.mensaje || 'No se pudo hacer la compra. No se cobró nada.')
      return
    }
    setHaciendo('Acreditando la compra…')
    let acreditado = false
    for (let intento = 0; intento < 8 && !acreditado; intento++) {
      await supabase.functions.invoke('acreditar-destacado').catch(() => null)
      const nuevo = await recargar()
      // Solo cuenta el destacado sin usar: el torneo puede estar destacado de antes (esta compra suma 3 afiches)
      acreditado = !!nuevo && nuevo.creditos > 0
      if (!acreditado) await espera(3000)
    }
    setHaciendo(null)
    if (!acreditado) {
      setError('La compra se hizo, pero todavía no se acreditó. En unos minutos va a aparecer acá como un destacado sin usar.')
      return
    }
    await usar()
  }

  // Dentro de la app: le pregunta el precio a la tienda y deja las funciones por las que la app contesta
  useEffect(() => {
    if (!enApp) return
    const ventana = window as VentanaApp
    ventana.__futbolerosDestacado = info => setTienda(info ?? {})
    ventana.__futbolerosCompra = resultado => despuesDeComprar.current(resultado)
    const hayPuente = avisarALaApp({ tipo: 'destacado_info' })
    // Una versión vieja de la app no contesta
    const reloj = setTimeout(() => setSinPuente(true), 5000)
    if (!hayPuente) setSinPuente(true)
    return () => {
      clearTimeout(reloj)
      delete ventana.__futbolerosDestacado
      delete ventana.__futbolerosCompra
    }
  }, [enApp])

  const comprar = () => {
    setError(null)
    setHaciendo('Abriendo la tienda…')
    if (!avisarALaApp({ tipo: 'comprar_destacado' })) {
      setHaciendo(null)
      setError('Para destacar el torneo, actualizá la app.')
    }
  }

  // Hasta tres colores, en el orden en que se eligen (el primero es el principal)
  const alternarColor = (codigo: string) =>
    setColores(cs => (cs.includes(codigo) ? cs.filter(c => c !== codigo) : cs.length < 3 ? [...cs, codigo] : cs))

  // Pide el afiche (gasta uno de los tres) y enseguida lo manda a hacer. Si la imagen falla, la base lo devuelve
  const hacerAfiche = async () => {
    setError(null)
    setHaciendo('Haciendo el afiche: puede tardar un minuto…')
    try {
      const { data, error: e } = await supabase.rpc('pedir_flyer_torneo', { p_torneo: t.id, p_opciones: { colores, estilo } })
      if (e) throw new Error(mensajeDeError(e.message))
      if (!data?.ok) throw new Error(mensajeDeMotivo(data))
      const { error: eImagen } = await supabase.functions.invoke('generar-flyer', { body: { flyer_id: data.id } })
      if (eImagen) throw new Error('No se pudo hacer el afiche. No se descontó: probá de nuevo.')
    } catch (x) {
      setError(x instanceof Error ? x.message : 'No se pudo hacer el afiche.')
    } finally {
      await recargar()
      setHaciendo(null)
    }
  }

  const ocupado = trabajando || !!haciendo
  const intentos = t.flyerIntentos ?? 0
  const listos = d.flyers.filter(f => f.estado === 'listo' && f.imagen)

  // Cómo se consigue un destacado (el primero, u otro para tener 3 afiches más)
  const conseguir = (texto: string) => {
    if (d.creditos > 0) {
      return (
        <div className={styles.acciones}>
          <button className={styles.boton} disabled={ocupado} onClick={usar}>
            {texto} (tenés {d.creditos} sin usar)
          </button>
        </div>
      )
    }
    if (!enApp) {
      return (
        <p className={styles.aviso}>
          <span>
            El destacado se compra desde la app de Futboleros: abrí el menú, prendé el Modo organizador, entrá a este
            torneo y tocá «Destacado».
          </span>
        </p>
      )
    }
    if (tienda?.disponible) {
      return (
        <div className={styles.acciones}>
          <button className={styles.boton} disabled={ocupado} onClick={comprar}>
            {texto}{tienda.precio ? ` · ${tienda.precio}` : ''}
          </button>
        </div>
      )
    }
    if (tienda) return <p className={styles.ayuda}>La compra no está disponible en este dispositivo.</p>
    return <p className={styles.ayuda}>{sinPuente ? 'Para destacar el torneo, actualizá la app.' : 'Consultando la tienda…'}</p>
  }

  return (
    <section className={styles.seccion}>
      {haciendo && <p className={styles.ok}>{haciendo}</p>}
      {error && <p className={styles.error}>{error}</p>}

      {!t.destacado ? (
        <>
          <h2 className={styles.seccionTitulo}>Destacá tu torneo</h2>
          <p className={styles.texto}>
            Un torneo destacado aparece primero en el listado de Torneos y lleva un afiche hecho con inteligencia
            artificial con el nombre del torneo, para compartir. Incluye 3 afiches: elegís los colores y el estilo, y
            te quedás con el que más te guste.
          </p>
          {conseguir('Destacar el torneo')}
          <p className={styles.ayuda}>Es opcional: organizar el torneo es gratis con el Plan 10.</p>
        </>
      ) : (
        <>
          <h2 className={styles.seccionTitulo}>El afiche</h2>
          {t.flyer
            ? <img src={t.flyer} alt={`Afiche de ${t.nombre}`} className={styles.flyerGrande} />
            : <p className={styles.ayuda}>El torneo ya está destacado. Hacé el afiche para que aparezca en el listado.</p>}

          {intentos > 0 ? (
            <>
              <p className={styles.etiqueta}>Colores: hasta tres (el primero es el principal)</p>
              <div className={styles.paleta}>
                {COLORES_FLYER.map(c => (
                  <button
                    key={c.codigo}
                    type="button"
                    title={c.nombre}
                    aria-label={c.nombre}
                    aria-pressed={colores.includes(c.codigo)}
                    className={`${styles.color} ${colores.includes(c.codigo) ? styles.colorActivo : ''}`}
                    style={{ background: c.hex }}
                    onClick={() => alternarColor(c.codigo)}
                  >
                    {colores.includes(c.codigo) && <span>{colores.indexOf(c.codigo) + 1}</span>}
                  </button>
                ))}
              </div>
              <p className={styles.etiqueta}>Estilo</p>
              <div className={styles.estilos}>
                {ESTILOS_FLYER.map(e => (
                  <button
                    key={e.codigo}
                    type="button"
                    aria-pressed={estilo === e.codigo}
                    className={`${styles.estilo} ${estilo === e.codigo ? styles.estiloActivo : ''}`}
                    onClick={() => setEstilo(e.codigo)}
                  >
                    <b>{e.nombre}</b>
                    <span>{e.detalle}</span>
                  </button>
                ))}
              </div>
              <div className={styles.acciones}>
                <button className={styles.boton} disabled={ocupado || colores.length === 0} onClick={hacerAfiche}>
                  {t.flyer ? 'Hacer otro afiche' : 'Hacer el afiche'} ({intentos === 1 ? 'queda 1' : `quedan ${intentos}`})
                </button>
              </div>
              <p className={styles.ayuda}>
                El afiche lleva el nombre del torneo y un dibujo: la fecha, la sede y los equipos se ven en la página.
              </p>
            </>
          ) : (
            <>
              <p className={styles.ayuda}>Ya usaste los 3 afiches de este destacado. Con otro destacado tenés 3 más.</p>
              {conseguir('Sumar 3 afiches')}
            </>
          )}

          {listos.length > 1 && (
            <>
              <p className={styles.etiqueta}>Los que hiciste: tocá uno para que sea el del torneo</p>
              <div className={styles.flyers}>
                {listos.map(f => (
                  <button
                    key={f.id}
                    type="button"
                    disabled={ocupado}
                    className={`${styles.flyerMini} ${f.imagen === t.flyer ? styles.flyerElegido : ''}`}
                    onClick={() => f.imagen !== t.flyer && hacer(() => llamar(supabase, 'elegir_flyer_torneo', { p_flyer: f.id }))}
                  >
                    <img src={f.imagen as string} alt="Afiche" loading="lazy" />
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
