import type { Metadata } from 'next'
import Link from 'next/link'
import Header from '../components/Header'
import Footer from '../components/Footer'
import BackLink from '../components/BackLink'
import { PARA, SECCIONES, TUTORIALES } from '@/lib/tutoriales'
import styles from './tutoriales.module.css'

// Los tutoriales para aprender a usar la app, con un botón en el pie de la web (pedido del usuario, 4/12/2026: una
// página como la de chehosting, con ítems como «crear un partido programado»). La lista está en lib/tutoriales.ts y
// los textos en contenido.tsx; cada uno tiene su página en /tutoriales/[slug]
export const metadata: Metadata = {
  title: 'Tutoriales',
  description: 'Guías paso a paso para usar Futboleros: crear tu grupo, armar un partido programado, confirmar la convocatoria, armar los equipos, cargar el partido en vivo y más.',
}

export default function Tutoriales() {
  return (
    <>
      <Header darkLinks />
      <main className={styles.page}>
        <div className={styles.inner}>
          <BackLink href="/" className={styles.back}>Inicio</BackLink>
          <p className={styles.eyebrow}>Ayuda</p>
          <h1 className={styles.title}>TUTORIALES</h1>
          <p className={styles.intro}>
            Guías cortas, paso a paso, para aprender a usar la app: desde crear tu cuenta hasta cerrar el partido con
            los puntajes. Vamos sumando más: si no encontrás lo que buscás, <Link href="/contacto">escribinos</Link>.
          </p>

          {SECCIONES.map(seccion => (
            <section key={seccion.id} className={styles.seccion}>
              <h2 className={styles.seccionTitulo}>{seccion.titulo}</h2>
              <ul className={styles.grid}>
                {TUTORIALES.filter(t => t.seccion === seccion.id).map(t => (
                  <li key={t.slug}>
                    <Link href={`/tutoriales/${t.slug}`} className={styles.card}>
                      <span className={styles.para}>{PARA[t.para]}</span>
                      <h3 className={styles.cardTitulo}>{t.titulo}</h3>
                      <p className={styles.cardResumen}>{t.resumen}</p>
                      <span className={styles.cardVer}>Ver el tutorial <span className={styles.flecha} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <div className={styles.dudas}>
            <div>
              <p className={styles.dudasTitulo}>¿No encontrás lo que buscás?</p>
              <p className={styles.dudasTexto}>Contanos qué te falta y te ayudamos.</p>
            </div>
            <Link href="/contacto" className={styles.dudasBoton}>Escribinos</Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
