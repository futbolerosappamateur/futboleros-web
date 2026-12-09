'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { avisarALaApp } from '@/lib/torneos'
import styles from './torneos.module.css'

// El evento con el que la barra avisa que la app mandó una sesión nueva (lo escucha el aviso de «se cerró la sesión»)
export const EVENTO_SESION_APP = 'futboleros:sesion-app'

type VentanaApp = Window & { __futbolerosToken?: (token: string) => void }

// Cuánto se espera a que un enlace de Torneos cambie de página antes de cargarla entera
const ESPERA_ENLACE_MS = 8000

// Se llegó a esta página con «atrás» (la flecha o el botón del teléfono): queda anotado hasta que la página que
// aparece lo lee. Va afuera del componente porque cada página de Torneos monta su propia barra
let volvioAtras = false

// La barra de arriba dentro de la app: la flecha de volver (o el botón del menú, en el modo organizador) y el título.
// También recibe de la app el token de acceso renovado (screens/Torneos.js lo manda antes de que venza el que hay),
// para que la sesión de la página no se caiga mientras el organizador carga los resultados de toda una tarde
export default function BarraApp({ titulo, volver, menu }: { titulo: string; volver?: string; menu?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const [yendo, setYendo] = useState(false)

  // Al tocar un enlace a otra página de Torneos: la rayita de «cargando» en la barra y, si a los 8 segundos la
  // página no cambió, se carga entera. La página nueva se pide al servidor y hasta que llega no cambia nada en la
  // pantalla: con una respuesta lenta parece que el botón no anda, y si el pedido se cuelga no anda de verdad
  // (pasó una vez con «Ver la página» del panel, recién abierta la app: ronda por adb del 8/12/2026)
  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout> | undefined
    const alTocar = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const enlace = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!enlace || enlace.target === '_blank' || enlace.hasAttribute('download')) return
      let destino: URL
      try { destino = new URL(enlace.href, window.location.href) } catch { return }
      // Solo las páginas de Torneos: lo de afuera lo abre la app en el navegador y esta página queda como está
      if (destino.origin !== window.location.origin || !/^\/torneos(\/|$)/.test(destino.pathname)) return
      const desde = window.location.pathname + window.location.search
      if (destino.pathname + destino.search === desde) return
      setYendo(true)
      clearTimeout(reloj)
      reloj = setTimeout(() => {
        if (window.location.pathname + window.location.search === desde) window.location.assign(destino.href)
      }, ESPERA_ENLACE_MS)
    }
    document.addEventListener('click', alTocar, true)
    return () => {
      document.removeEventListener('click', alTocar, true)
      clearTimeout(reloj)
    }
  }, [])

  // Al volver atrás, Next muestra la página como estaba guardada: el listado del organizador seguía sin el torneo
  // recién creado, o con el estado viejo del que se acababa de cancelar. Se vuelve a pedir al servidor
  useEffect(() => {
    const alVolver = () => { volvioAtras = true }
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [])

  useEffect(() => {
    setYendo(false)
    if (!volvioAtras) return
    volvioAtras = false
    router.refresh()
  }, [pathname, router])

  useEffect(() => {
    const ventana = window as VentanaApp
    ventana.__futbolerosToken = (token: string) => {
      createClient().auth.setSession({ access_token: token, refresh_token: 'solo-desde-la-app' })
        .then(() => window.dispatchEvent(new Event(EVENTO_SESION_APP)))
        .catch(() => {})
    }
    return () => { delete ventana.__futbolerosToken }
  }, [])

  const atras = () => {
    if (!volver) {
      avisarALaApp({ tipo: 'cerrar' })
      return
    }
    // Si se llegó desde otra página de Torneos, se vuelve a esa; si se entró directo (un aviso), a la de arriba.
    // navigation.canGoBack (el WebView de Android) dice si de verdad hay una página antes; history.length no baja
    // al volver, así que solo queda para donde no existe
    const navegacion = (window as Window & { navigation?: { canGoBack?: boolean } }).navigation
    const hayAnterior = typeof navegacion?.canGoBack === 'boolean' ? navegacion.canGoBack : window.history.length > 1
    if (hayAnterior) router.back()
    else router.replace(volver)
  }

  return (
    <div className={styles.barraApp}>
      {menu ? (
        <button className={styles.barraBoton} aria-label="Menú" onClick={() => avisarALaApp({ tipo: 'menu' })}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      ) : (
        <button className={styles.barraBoton} aria-label="Volver" onClick={atras}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      )}
      <span className={styles.barraTitulo}>{titulo}</span>
      {yendo && <span className={styles.barraYendo} aria-hidden="true" />}
    </div>
  )
}
