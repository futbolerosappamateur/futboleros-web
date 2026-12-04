'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { EVENTO_SESION_APP } from './BarraApp'
import styles from './torneos.module.css'

const TEXTOS = {
  sesion: {
    titulo: 'Se cerró la sesión',
    texto: 'Cerrá esta pantalla y volvé a entrar a Torneos desde el inicio de la app.',
  },
  acceso: {
    titulo: 'Torneos todavía no está disponible',
    texto: 'Tu cuenta todavía no tiene acceso a esta parte.',
  },
  torneo: {
    titulo: 'No encontramos ese torneo',
    texto: 'Puede que lo hayan borrado o que no sea tuyo.',
  },
}

// Lo que se ve dentro de la app cuando la página no se puede mostrar (en el sitio, eso mismo es un 404 o el login).
// Sin links: desde la app no se sale a otras partes del sitio. Si la app manda una sesión nueva, prueba de nuevo
export default function Aviso({ motivo }: { motivo: keyof typeof TEXTOS }) {
  const router = useRouter()
  useEffect(() => {
    const reintentar = () => router.refresh()
    window.addEventListener(EVENTO_SESION_APP, reintentar)
    return () => window.removeEventListener(EVENTO_SESION_APP, reintentar)
  }, [router])

  return (
    <div className={styles.vacio}>
      <p className={styles.vacioTitulo}>{TEXTOS[motivo].titulo}</p>
      <p>{TEXTOS[motivo].texto}</p>
    </div>
  )
}
