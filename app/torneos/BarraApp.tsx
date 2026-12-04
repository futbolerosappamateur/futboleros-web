'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { avisarALaApp } from '@/lib/torneos'
import styles from './torneos.module.css'

// El evento con el que la barra avisa que la app mandó una sesión nueva (lo escucha el aviso de «se cerró la sesión»)
export const EVENTO_SESION_APP = 'futboleros:sesion-app'

type VentanaApp = Window & { __futbolerosToken?: (token: string) => void }

// La barra de arriba dentro de la app: la flecha de volver (o el botón del menú, en el modo organizador) y el título.
// También recibe de la app el token de acceso renovado (screens/Torneos.js lo manda antes de que venza el que hay),
// para que la sesión de la página no se caiga mientras el organizador carga los resultados de toda una tarde
export default function BarraApp({ titulo, volver, menu }: { titulo: string; volver?: string; menu?: boolean }) {
  const router = useRouter()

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
    </div>
  )
}
