import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import BackLink from '../../components/BackLink'
import { OG_IMAGEN, SITE_URL } from '@/lib/sitio'
import { PARA, SECCIONES, TUTORIALES, type SlugTutorial } from '@/lib/tutoriales'
import { CONTENIDO } from '../contenido'
import styles from '../tutoriales.module.css'

// Una página por tutorial, armadas al compilar con la lista de lib/tutoriales.ts. Un slug que no está en la lista da 404
export const dynamicParams = false

export function generateStaticParams() {
  return TUTORIALES.map(t => ({ slug: t.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const tutorial = TUTORIALES.find(t => t.slug === slug)
  if (!tutorial) return {}
  return {
    title: `${tutorial.titulo} · Tutoriales`,
    description: tutorial.resumen,
    // Vista previa al compartir el link: el título del tutorial con la imagen de la web
    openGraph: {
      type: 'article',
      url: `${SITE_URL}/tutoriales/${tutorial.slug}`,
      siteName: 'Futboleros',
      locale: 'es_AR',
      title: `${tutorial.titulo} · Tutoriales de Futboleros`,
      description: tutorial.resumen,
      images: [OG_IMAGEN],
    },
  }
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const lugar = TUTORIALES.findIndex(t => t.slug === slug)
  if (lugar < 0) notFound()
  const tutorial = TUTORIALES[lugar]
  const anterior = TUTORIALES[lugar - 1]
  const siguiente = TUTORIALES[lugar + 1]
  const seccion = SECCIONES.find(s => s.id === tutorial.seccion)

  return (
    <>
      <Header darkLinks />
      <main className={styles.page}>
        <article className={`${styles.inner} ${styles.innerAngosto}`}>
          <BackLink href="/tutoriales" className={styles.back}>Tutoriales</BackLink>
          <div className={styles.cabeza}>
            <span className={styles.cabezaSeccion}>{seccion?.titulo}</span>
            <span className={styles.para}>{PARA[tutorial.para]}</span>
          </div>
          <h1 className={`${styles.title} ${styles.titleTutorial}`}>{tutorial.titulo}</h1>
          <p className={styles.bajada}>{tutorial.bajada}</p>

          <div className={styles.guia}>{CONTENIDO[tutorial.slug as SlugTutorial]}</div>

          <div className={styles.dudas}>
            <div>
              <p className={styles.dudasTitulo}>¿Seguís con dudas?</p>
              <p className={styles.dudasTexto}>Escribinos por mail, por WhatsApp o por las redes.</p>
            </div>
            <Link href="/contacto" className={styles.dudasBoton}>Contacto</Link>
          </div>

          {(anterior || siguiente) && (
            <nav className={styles.otros} aria-label="Otros tutoriales">
              {anterior && (
                <Link href={`/tutoriales/${anterior.slug}`} className={styles.otro}>
                  <span className={styles.otroRotulo}><span className={`${styles.flecha} ${styles.flechaIzq}`} /> Anterior</span>
                  <span className={styles.otroTitulo}>{anterior.titulo}</span>
                </Link>
              )}
              {siguiente && (
                <Link href={`/tutoriales/${siguiente.slug}`} className={`${styles.otro} ${styles.otroSiguiente}`}>
                  <span className={styles.otroRotulo}>Siguiente <span className={styles.flecha} /></span>
                  <span className={styles.otroTitulo}>{siguiente.titulo}</span>
                </Link>
              )}
            </nav>
          )}
        </article>
      </main>
      <Footer />
    </>
  )
}
