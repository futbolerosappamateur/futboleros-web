'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

// Volver al juego desde la página del grupo. Si se llegó desde el juego (?desde=juego), vuelve atrás en el historial
// en lugar de abrir el juego otra vez: dentro de la app, abrirlo de nuevo dejaba la página del grupo detrás y el Atrás
// siguiente volvía a ella en vez de cerrar La Gambeta. Si no hay a dónde volver (la página se abrió sola), va al juego
export default function VolverAlJuego({ desdeJuego, className, children }: {
  desdeJuego: boolean
  className?: string
  children: ReactNode
}) {
  const router = useRouter()
  return (
    <Link
      href="/gambeta"
      className={className}
      onClick={(e) => {
        if (!desdeJuego || window.history.length < 2) return
        e.preventDefault()
        router.back()
      }}
    >
      {children}
    </Link>
  )
}
