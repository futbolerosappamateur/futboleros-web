'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

// Los sellos de las páginas de Torneos que ya se mostraron desde que se cargó el sitio. Va afuera del componente
// porque cada página monta el suyo
const vistos = new Set<string>()

// Mantiene al día las páginas de Torneos cuando se vuelve atrás (la flecha de la app, el botón del teléfono o el del
// navegador). Al volver, Next muestra la página como la tenía guardada: el listado del organizador seguía sin el
// torneo recién creado, o con el estado viejo del que se acababa de cancelar.
// `sello` es un valor que el servidor inventa cada vez que arma la página (Marco.tsx). Si llega uno que ya se había
// mostrado, lo que se ve salió de la memoria y se vuelve a pedir al servidor; la página recién pedida trae un sello
// nuevo, así que se pide una sola vez.
// No se usa el evento popstate: al volver, React monta la página que aparece antes de que les llegue el turno a las
// escuchas de la página que se va, y la que aparece todavía no escucha (visto en el celular el 9/12/2026: con una
// escucha de popstate en la barra, el listado seguía viejo)
export default function AlDia({ sello }: { sello: string }) {
  const router = useRouter()
  const anotado = useRef<string | null>(null)

  useEffect(() => {
    if (anotado.current === sello) return // el mismo componente con el efecto corrido dos veces (modo estricto)
    anotado.current = sello
    if (vistos.has(sello)) router.refresh()
    else vistos.add(sello)
  }, [sello, router])

  return null
}
