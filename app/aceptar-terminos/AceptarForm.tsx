'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { aceptarTerminos } from './actions'
import styles from '../auth.module.css'
import { EDAD_MINIMA, edadDesde, fechaNacimientoValida } from '@/lib/edad'

// next: a dónde seguir después de aceptar (ya validada en page.tsx). pedirFecha: el perfil no tiene fecha de
// nacimiento (las cuentas de Google no la traen)
export default function AceptarForm({ next, pedirFecha }: { next: string; pedirFecha: boolean }) {
  const [acepta, setAcepta] = useState(false)
  const [fechaNacimiento, setFechaNacimiento] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (pedirFecha) {
      if (!fechaNacimientoValida(fechaNacimiento)) { setError('Ingresá tu fecha de nacimiento.'); return }
      if ((edadDesde(fechaNacimiento) ?? 0) < EDAD_MINIMA) { setError(`Futboleros es para mayores de ${EDAD_MINIMA} años.`); return }
    }
    startTransition(async () => {
      const resultado = await aceptarTerminos(pedirFecha ? fechaNacimiento : undefined)
      if ('error' in resultado) {
        setError(resultado.error)
        return
      }
      router.push(next)
      router.refresh()
    })
  }

  // Quien no acepta no sigue: se le cierra la sesión
  const salir = () => {
    startTransition(async () => {
      await createClient().auth.signOut()
      router.push('/')
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <p className={styles.aviso}>
        Para usar Futboleros tenés que aceptar los Términos y Condiciones y la Política de Privacidad.
      </p>
      {pedirFecha && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="fechaNacimiento">FECHA DE NACIMIENTO</label>
          <input
            id="fechaNacimiento" className={styles.input} type="date" min="1920-01-01"
            max={new Date().toISOString().slice(0, 10)}
            value={fechaNacimiento} onChange={e => setFechaNacimiento(e.target.value)} required autoComplete="bday"
          />
        </div>
      )}
      <label className={styles.casilla}>
        <input type="checkbox" checked={acepta} onChange={e => setAcepta(e.target.checked)} required />
        <span>
          Leí y acepto los <Link href="/terminos" target="_blank" className={styles.link}>Términos y Condiciones</Link> y
          la <Link href="/privacidad" target="_blank" className={styles.link}>Política de Privacidad</Link>
        </span>
      </label>
      {error && <p className={styles.error}>{error}</p>}
      <button className={styles.btnPrimary} type="submit" disabled={isPending}>
        {isPending ? 'GUARDANDO...' : 'CONTINUAR'}
      </button>
      <button type="button" className={styles.btnTexto} onClick={salir} disabled={isPending}>
        No acepto, salir
      </button>
    </form>
  )
}
