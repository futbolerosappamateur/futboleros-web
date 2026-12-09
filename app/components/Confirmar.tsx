'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import estilos from './Confirmar.module.css'

type Opciones = { aceptar?: string; cancelar?: string; peligro?: boolean }
type Pedido = { texto: string; aceptar: string; cancelar: string; peligro: boolean }

// Las clases de los botones las pone cada pantalla, para que el cartel use los suyos
type Clases = { aceptar: string; cancelar: string; peligro?: string }

// Una pregunta de «¿seguro?» con un cartel de la página, en lugar de window.confirm. Dentro de la app, el WebView
// muestra el de Android, con el título «La página "https://futboleros.com.ar" dice:» y sin los colores de la app
// (visto en la ronda por adb del 8/12/2026).
//   const { confirmar, dialogo } = useConfirmar({ aceptar: styles.boton, cancelar: styles.botonSec })
//   if (!(await confirmar('¿Borrar la sede?', { aceptar: 'Sí, borrarla', peligro: true }))) return
//   … y {dialogo} en lo que devuelve el componente
export function useConfirmar(clases: Clases) {
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const resolver = useRef<((si: boolean) => void) | null>(null)

  const responder = useCallback((si: boolean) => {
    resolver.current?.(si)
    resolver.current = null
    setPedido(null)
  }, [])

  const confirmar = useCallback((texto: string, opciones: Opciones = {}) => new Promise<boolean>(resolve => {
    resolver.current?.(false) // si quedaba una pregunta abierta, se da por contestada que no
    resolver.current = resolve
    setPedido({
      texto,
      aceptar: opciones.aceptar ?? 'Sí',
      cancelar: opciones.cancelar ?? 'No',
      peligro: !!opciones.peligro,
    })
  }), [])

  // Si la pantalla se va con la pregunta abierta, queda contestada que no
  useEffect(() => () => {
    resolver.current?.(false)
    resolver.current = null
  }, [])

  useEffect(() => {
    if (!pedido) return
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') responder(false) }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [pedido, responder])

  const dialogo = pedido ? (
    <div className={estilos.fondo} onClick={() => responder(false)}>
      <div className={estilos.caja} role="alertdialog" aria-modal="true" aria-label={pedido.texto} onClick={e => e.stopPropagation()}>
        <p className={estilos.texto}>{pedido.texto}</p>
        <div className={estilos.botones}>
          <button type="button" className={clases.cancelar} onClick={() => responder(false)}>{pedido.cancelar}</button>
          <button
            type="button"
            className={pedido.peligro && clases.peligro ? clases.peligro : clases.aceptar}
            onClick={() => responder(true)}
          >
            {pedido.aceptar}
          </button>
        </div>
      </div>
    </div>
  ) : null

  return { confirmar, dialogo }
}
