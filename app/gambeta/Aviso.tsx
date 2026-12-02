import Link from 'next/link'
import styles from './juego.module.css'
import { firma, titulo } from './letras'

// Con La Gambeta abierta, a quien no puede jugar: sin sesión, que ingrese; con una cuenta sin Plan 10, que lo
// conozca (en la web se puede llevar a /plan10: la que no puede llevar a pagar es la app). Dentro de la app ('app'),
// si no entró: que la cierre y la vuelva a abrir, sin links
export default function Aviso({ motivo }: { motivo: 'sin_sesion' | 'sin_acceso' | 'app' }) {
  return (
    <div className={styles.juego}>
      <div className={styles.capa}>
        <div className={styles.tarjeta}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/juego/don-fulbio.webp" alt="Don Fulbio, con el mate y la pelota" className={styles.retrato} />
          <h1 className={`${styles.titulo} ${titulo.className}`}>Gambeta</h1>
          <p className={`${styles.cinta} ${firma.className}`}>con Don Fulbio</p>
          {motivo === 'app' ? (
            <p className={styles.reglas}>
              No se pudo entrar a La Gambeta. Volvé atrás y abrila de nuevo desde el inicio de la app.
            </p>
          ) : motivo === 'sin_sesion' ? (
            <>
              <p className={styles.reglas}>El juego diario de Futboleros es para el Plan 10. Ingresá con tu cuenta para jugar.</p>
              <Link href="/login?next=/gambeta" className={`${styles.jugar} ${styles.enlace}`}>Ingresar</Link>
            </>
          ) : (
            <>
              <p className={styles.reglas}>
                La Gambeta es parte del Plan 10: una vida por día, y las Gambetas que hacés suman para tu grupo.
              </p>
              <Link href="/plan10" className={`${styles.jugar} ${styles.enlace}`}>Conocé el Plan 10</Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
