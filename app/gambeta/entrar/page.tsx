'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

// La entrada desde la app (screens/LaGambeta.js): la app abre /gambeta/entrar?app=1#a=<token de acceso> en su WebView.
// El token va después del # para que no llegue al servidor ni quede en ningún registro. Acá se arma con él la sesión de
// la web dentro del WebView y se sigue al juego. Solo viaja el token de acceso (dura una hora): el de refresco no se
// comparte, porque Supabase invalida los que se usan dos veces y cerraría la sesión de la app. Cuando el de acceso
// vence, la sesión del WebView se cae sola; la próxima vez que se abre La Gambeta, la app manda uno nuevo
export default function EntrarDesdeLaApp() {
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('a')
    const seguir = () => window.location.replace('/gambeta?app=1')
    if (!token) {
      seguir()
      return
    }
    createClient().auth.setSession({ access_token: token, refresh_token: 'solo-desde-la-app' })
      .catch(() => {})
      .finally(seguir)
  }, [])

  return <div style={{ position: 'fixed', inset: 0, background: '#0a1528' }} />
}
