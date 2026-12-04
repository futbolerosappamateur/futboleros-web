'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { COOKIE_APP } from '@/lib/torneos'

// La entrada desde la app (screens/Torneos.js), como la de La Gambeta: la app abre
// /torneos/entrar?tema=oscuro&destino=/torneos/mios#a=<token de acceso> en su WebView. El token va después del #
// para que no llegue al servidor ni quede en ningún registro; con él se arma la sesión de la web dentro del WebView.
// Solo viaja el token de acceso: el de refresco no se comparte, porque Supabase invalida los que se usan dos veces y
// cerraría la sesión de la app. Mientras la pantalla está abierta, la app manda el token renovado (BarraApp.tsx).
// La cookie les dice a las páginas de /torneos que están dentro de la app (sin encabezado ni pie, sin links a pagos)
// y con qué tema
export default function EntrarDesdeLaApp() {
  useEffect(() => {
    const consulta = new URLSearchParams(window.location.search)
    const tema = consulta.get('tema') === 'claro' ? 'claro' : 'oscuro'
    const pedido = consulta.get('destino') ?? ''
    // Solo se sigue a páginas de Torneos
    const destino = /^\/torneos(\/[a-z0-9-]+){0,3}$/.test(pedido) ? pedido : '/torneos/mios'
    const seguir = () => window.location.replace(destino)
    // Fuera de la app (alguien abrió este link en un navegador) no se arma nada: ni el modo app ni una sesión con
    // un token que vino en un link. El WebView de la app deja window.ReactNativeWebView antes de cargar la página
    if (!('ReactNativeWebView' in window)) {
      seguir()
      return
    }
    document.cookie = `${COOKIE_APP}=${tema}; path=/torneos; max-age=31536000; samesite=lax`

    const token = new URLSearchParams(window.location.hash.slice(1)).get('a')
    if (!token) {
      seguir()
      return
    }
    createClient().auth.setSession({ access_token: token, refresh_token: 'solo-desde-la-app' })
      .catch(() => {})
      .finally(seguir)
  }, [])

  return <div style={{ position: 'fixed', inset: 0, background: '#1a0f03' }} />
}
