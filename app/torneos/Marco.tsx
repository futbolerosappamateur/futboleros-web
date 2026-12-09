import Header from '../components/Header'
import Footer from '../components/Footer'
import ParallaxHero from '../components/ParallaxHero'
import Filete from '../components/Filete'
import type { ModoApp } from '@/lib/torneos-servidor'
import BarraApp from './BarraApp'
import AlDia from './AlDia'
import styles from './torneos.module.css'

type Props = {
  modo: ModoApp
  titulo: string         // el del encabezado del sitio y el de la barra de la app
  etiqueta?: string      // la pastilla de arriba del título, en el sitio
  bajada?: string        // el texto de abajo del título, en el sitio
  contador?: string
  volver?: string        // en la app: a dónde vuelve la flecha si no hay página anterior; sin esto, cierra la pantalla
  menu?: boolean         // en la app, modo organizador: en lugar de la flecha, el botón que abre el menú de la app
  children: React.ReactNode
}

// El marco de todas las páginas de Torneos. En el sitio: encabezado, foto con el título y pie, como Grupos.
// Dentro de la app (lib/torneos-servidor.ts): solo una barra con el título, con los colores de la app
export default function Marco({ modo, titulo, etiqueta, bajada, contador, volver, menu, children }: Props) {
  // Un valor nuevo cada vez que el servidor arma la página: con él, AlDia se da cuenta de que lo que se muestra
  // salió de la memoria (se volvió atrás) y lo vuelve a pedir
  const sello = crypto.randomUUID()
  if (modo.enApp) {
    return (
      <div className={`${styles.app} ${modo.tema === 'oscuro' ? styles.oscuro : ''}`}>
        <AlDia sello={sello} />
        <BarraApp titulo={titulo} volver={volver} menu={menu} />
        <div className={styles.body}>
          <div className={styles.inner}>{children}</div>
        </div>
      </div>
    )
  }
  return (
    <>
      <AlDia sello={sello} />
      <Header />
      <main className={styles.page}>
        <ParallaxHero src="/fondos/grupos.webp" className={styles.hero}>
          <div className={styles.heroInner}>
            {etiqueta && <span className={styles.badge}>{etiqueta}</span>}
            <h1 className={styles.title}>{titulo}</h1>
            {contador && <p className={styles.contador}>{contador}</p>}
            {bajada && <p className={styles.subtitle}>{bajada}</p>}
            <Filete />
          </div>
        </ParallaxHero>
        <div className={styles.body}>
          <div className={styles.inner}>{children}</div>
        </div>
      </main>
      <Footer />
    </>
  )
}
