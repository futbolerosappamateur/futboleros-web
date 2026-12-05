import Image from 'next/image'
import Link from 'next/link'
import { URL_GOOGLE_PLAY } from '@/lib/sitio'
import styles from './Footer.module.css'

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <Image src="/logoFoot2.webp" alt="Futboleros" width={180} height={48} className={styles.footerLogo} />
        <nav className={styles.footerNav}>
          <a href={URL_GOOGLE_PLAY} target="_blank" rel="noopener noreferrer" className={styles.footerApp}>Descargá la app</a>
          {/* Los tutoriales para aprender a usar la app, destacados como el botón de la app */}
          <Link href="/tutoriales" className={styles.footerApp}>Tutoriales</Link>
          <Link href="/contacto">Contacto</Link>
          <Link href="/terminos">Términos y condiciones</Link>
          <Link href="/privacidad">Política de privacidad</Link>
          {/* Defensa del consumidor: en todas las páginas, empezando por el inicio, y a la vista */}
          <Link href="/arrepentimiento" className={styles.footerConsumidor}>Botón de arrepentimiento</Link>
          <Link href="/baja" className={styles.footerConsumidor}>Botón de baja</Link>
        </nav>
        {/* Los legales, en un renglón centrado debajo del logo y los links (pedido del usuario, 5/12/2026: entre el
            logo y los links quedaban apretados en una columna angosta). Cada frase va entera: si las tres no entran
            en un renglón, como en el celular, el corte cae entre dos frases */}
        <p className={styles.footerText}>
          <span>© {new Date().getFullYear()} Futboleros.</span>{' '}
          <span>Todos los derechos reservados.</span>{' '}
          <span>Diseñado por <a href="https://chehosting.net/" target="_blank" rel="noopener">chehosting.net</a></span>
        </p>
      </div>
    </footer>
  )
}
