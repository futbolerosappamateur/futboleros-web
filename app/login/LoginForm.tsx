'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { necesitaAceptarTerminos } from '@/lib/terminos'
import Footer from '../components/Footer'
import BotonGoogle from '../components/BotonGoogle'
import styles from '../auth.module.css'
import { LARGO } from '@/lib/limites'

// next: a dónde volver después de ingresar (ya validada en page.tsx)
export default function LoginForm({ next, errorGoogle }: { next: string; errorGoogle: boolean }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(errorGoogle ? 'No se pudo ingresar con Google. Probá de nuevo.' : '')
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setError('Email o contraseña incorrectos.')
        return
      }
      // Una cuenta nueva que no aceptó los textos al registrarse (por ejemplo, desde una app vieja): primero eso
      const { data: perfil, error: errorTerminos } = await supabase
        .from('perfiles').select('terminos_version').eq('id', data.user.id).maybeSingle()
      const aceptar = !errorTerminos
        && necesitaAceptarTerminos(data.user.created_at, perfil?.terminos_version ?? data.user.user_metadata?.terminos_version)
      router.push(aceptar ? `/aceptar-terminos?next=${encodeURIComponent(next)}` : next)
      router.refresh()
    })
  }

  return (
    <>
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>INGRESAR</h1>
        <BotonGoogle texto="INGRESAR CON GOOGLE" next={next} />
        <p className={styles.separador}>o con tu email</p>
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>EMAIL</label>
            <input
              className={styles.input}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              maxLength={LARGO.email}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>CONTRASEÑA</label>
            <input
              className={styles.input}
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              maxLength={LARGO.password}
            />
          </div>
          {error && <p className={styles.error}>{error}</p>}
          <button className={styles.btnPrimary} type="submit" disabled={isPending}>
            {isPending ? 'INGRESANDO...' : 'INGRESAR'}
          </button>
        </form>
        <p className={styles.footer}>
          ¿No tenés cuenta? <Link href="/registro" className={styles.link}>Registrarse</Link>
        </p>
      </div>
    </div>
    <Footer />
    </>
  )
}
