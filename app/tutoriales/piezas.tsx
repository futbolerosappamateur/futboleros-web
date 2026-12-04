import styles from './tutoriales.module.css'

// Piezas con las que se escribe cada tutorial (contenido.tsx)

// El nombre de un botón, una pestaña o un campo, tal como se lee en la pantalla de la app
export function B({ children }: { children: React.ReactNode }) {
  // Desde esta cantidad de letras el nombre no entra en un renglón del celular (ver .botonLargo)
  const largo = typeof children === 'string' && children.length >= 28
  return <strong className={largo ? `${styles.boton} ${styles.botonLargo}` : styles.boton}>{children}</strong>
}

// Un dato para tener en cuenta, en una caja aparte
export function Aviso({ titulo, children }: { titulo?: string; children: React.ReactNode }) {
  return (
    <aside className={styles.aviso}>
      {titulo && <p className={styles.avisoTitulo}>{titulo}</p>}
      {children}
    </aside>
  )
}

// «Si algo no anda»: cada problema con su solución
export function Problemas({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className={styles.problemas}>
      {items.map(([problema, solucion]) => (
        <div key={problema}>
          <dt>{problema}</dt>
          <dd>{solucion}</dd>
        </div>
      ))}
    </dl>
  )
}
