/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'
import {
  cuandoSeJuega, type Detalle, type EquipoT, type FilaTabla, type GoleadorT, type JugadorT, type PartidoT,
} from '@/lib/torneos'
import { nombreDeRonda } from '@/lib/torneos-fixture'
import styles from './torneos.module.css'

// Las vistas de un torneo que comparten la página pública y la del organizador. Sin estado: sirven en el servidor
// y en el navegador

type EquipoChico = { nombre: string; escudo: string | null } | null | undefined

export function Escudo({ equipo, grande }: { equipo: EquipoChico; grande?: boolean }) {
  const clase = `${styles.escudo} ${grande ? styles.escudoGrande : ''}`
  if (equipo?.escudo) return <img src={equipo.escudo} alt="" className={clase} loading="lazy" />
  return <span className={`${clase} ${styles.escudoPh}`}>{equipo?.nombre?.charAt(0)?.toUpperCase() ?? '?'}</span>
}

// Un jugador: con foto y link a su perfil solo si la base los mandó (mayor con perfil público) y no es la app
export function Persona({ j, conLink }: { j: JugadorT; conLink: boolean }) {
  const cara = j.foto
    ? <img src={j.foto} alt="" className={styles.avatar} loading="lazy" />
    : <span className={`${styles.avatar} ${styles.avatarPh}`}>{j.nombre.charAt(0).toUpperCase()}</span>
  if (conLink && j.username) {
    return <Link href={`/jugadores/${j.username}`} className={styles.persona}>{cara}<span>{j.nombre}</span></Link>
  }
  return <span className={styles.persona}>{cara}<span>{j.nombre}</span></span>
}

export function TablaPosiciones({ tabla, equipos, miEquipo }: {
  tabla: FilaTabla[]; equipos: EquipoT[]; miEquipo?: number | null
}) {
  const porId = new Map(equipos.map(e => [e.id, e]))
  return (
    <div className={styles.tablaWrap}>
      <table className={styles.tabla}>
        <thead>
          <tr>
            <th>#</th><th className={styles.tablaEquipo}>Equipo</th><th>Pts</th><th>PJ</th><th>PG</th><th>PE</th>
            <th>PP</th><th>GF</th><th>GC</th><th>DG</th>
          </tr>
        </thead>
        <tbody>
          {tabla.map(f => (
            <tr key={f.equipo} className={f.equipo === miEquipo ? styles.tablaMia : ''}>
              <td>{f.puesto}</td>
              <td className={styles.tablaEquipo}>
                <span className={styles.equipoLinea}><Escudo equipo={porId.get(f.equipo)} />{porId.get(f.equipo)?.nombre ?? 'Equipo'}</span>
              </td>
              <td><b>{f.pts}</b></td><td>{f.pj}</td><td>{f.pg}</td><td>{f.pe}</td><td>{f.pp}</td>
              <td>{f.gf}</td><td>{f.gc}</td><td>{f.gf - f.gc > 0 ? `+${f.gf - f.gc}` : f.gf - f.gc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// «Juan P. (2), Tito G.»: los que hicieron goles de un equipo en un partido
function goleadoresDe(p: PartidoT, equipo: number | null) {
  return p.stats
    .filter(s => s.equipo === equipo && s.goles > 0)
    .map(s => (s.goles > 1 ? `${s.nombre} (${s.goles})` : s.nombre))
    .join(', ')
}

export function Partido({ p, detalle, miEquipo, children }: {
  p: PartidoT; detalle: Detalle; miEquipo?: number | null; children?: React.ReactNode
}) {
  const equipos = new Map(detalle.equipos.map(e => [e.id, e]))
  const sede = detalle.sedes.find(s => s.id === p.sede)
  const local = p.local != null ? equipos.get(p.local) : null
  const visitante = p.visitante != null ? equipos.get(p.visitante) : null
  const jugado = p.estado === 'jugado'
  const cuando = cuandoSeJuega(p.fecha, p.hora)
  const lugar = sede ? `${sede.nombre}${p.cancha ? ` · Cancha ${p.cancha}` : ''}` : ''
  const golesLocal = goleadoresDe(p, p.local)
  const golesVisitante = goleadoresDe(p, p.visitante)
  const tarjetas = p.stats.filter(s => s.amarillas > 0 || s.rojas > 0)
  const mio = miEquipo != null && (p.local === miEquipo || p.visitante === miEquipo)

  return (
    <div className={`${styles.partido} ${mio ? styles.partidoMio : ''}`}>
      <div className={styles.partidoLinea}>
        <span className={`${styles.partidoEquipo} ${jugado && p.ganador === p.local ? styles.ganador : ''}`}>
          <span className={styles.partidoNombre}>{local?.nombre ?? (p.local == null ? 'A definir' : 'Equipo')}</span>
          <Escudo equipo={local} />
        </span>
        <span className={styles.marcador}>
          {jugado ? `${p.golesLocal} - ${p.golesVisitante}` : 'vs'}
          {jugado && p.penalesLocal != null && (
            <span className={styles.penales}>({p.penalesLocal} - {p.penalesVisitante} en los penales)</span>
          )}
        </span>
        <span className={`${styles.partidoEquipo} ${styles.partidoVisitante} ${jugado && p.ganador === p.visitante ? styles.ganador : ''}`}>
          <Escudo equipo={visitante} />
          <span className={styles.partidoNombre}>{visitante?.nombre ?? (p.visitante == null ? 'A definir' : 'Equipo')}</span>
        </span>
      </div>
      {(cuando || lugar) && (
        <p className={styles.partidoCuando}>{[cuando, lugar].filter(Boolean).join(' · ')}</p>
      )}
      {jugado && (golesLocal || golesVisitante) && (
        <p className={styles.partidoGoles}>
          {golesLocal && <span>{local?.nombre}: {golesLocal}</span>}
          {golesVisitante && <span>{visitante?.nombre}: {golesVisitante}</span>}
        </p>
      )}
      {jugado && tarjetas.length > 0 && (
        <p className={styles.partidoGoles}>
          <span>
            Tarjetas: {tarjetas.map(s => `${s.nombre} (${[s.amarillas > 0 ? `${s.amarillas} A` : '', s.rojas > 0 ? 'R' : ''].filter(Boolean).join(', ')})`).join(' · ')}
          </span>
        </p>
      )}
      {children}
    </div>
  )
}

// El fixture por fechas (liga) o por rondas (eliminación). `accion` suma botones a cada partido (el organizador)
export function Fixture({ detalle, miEquipo, accion }: {
  detalle: Detalle; miEquipo?: number | null; accion?: (p: PartidoT) => React.ReactNode
}) {
  const rondas = [...new Set(detalle.partidos.map(p => p.ronda))].sort((a, b) => a - b)
  const ultima = rondas[rondas.length - 1] ?? 1
  const liga = detalle.torneo.formato === 'liga'
  const aceptados = detalle.equipos.filter(e => e.estado === 'aceptado')

  return (
    <div className={styles.fixture}>
      {rondas.map(r => {
        const partidos = detalle.partidos.filter(p => p.ronda === r)
        // En la liga con equipos impares, el que queda libre en la fecha
        const juegan = new Set(partidos.flatMap(p => [p.local, p.visitante]))
        const libres = liga ? aceptados.filter(e => !juegan.has(e.id)) : []
        return (
          <div key={r} className={styles.ronda}>
            <h3 className={styles.rondaTitulo}>{liga ? `Fecha ${r}` : nombreDeRonda(r, ultima)}</h3>
            {partidos.map(p => (
              <Partido key={p.id} p={p} detalle={detalle} miEquipo={miEquipo}>{accion?.(p)}</Partido>
            ))}
            {libres.length > 0 && <p className={styles.libre}>Libre: {libres.map(e => e.nombre).join(', ')}</p>}
          </div>
        )
      })}
    </div>
  )
}

// La llave de la eliminación: una columna por ronda
export function Llave({ detalle }: { detalle: Detalle }) {
  const equipos = new Map(detalle.equipos.map(e => [e.id, e]))
  const rondas = [...new Set(detalle.partidos.map(p => p.ronda))].sort((a, b) => a - b)
  const ultima = rondas[rondas.length - 1] ?? 1
  const lado = (p: PartidoT, id: number | null, goles: number | null, penales: number | null) => (
    <span className={`${styles.llaveEquipo} ${p.estado === 'jugado' && p.ganador === id ? styles.ganador : ''}`}>
      <span className={styles.equipoLinea}>
        <Escudo equipo={id != null ? equipos.get(id) : null} />
        {id != null ? equipos.get(id)?.nombre ?? 'Equipo' : 'A definir'}
      </span>
      {p.estado === 'jugado' && <b>{goles}{penales != null ? ` (${penales})` : ''}</b>}
    </span>
  )
  return (
    <div className={styles.llave}>
      {rondas.map(r => (
        <div key={r} className={styles.llaveCol}>
          <p className={styles.llaveTitulo}>{nombreDeRonda(r, ultima)}</p>
          <div className={styles.llavePartidos}>
            {detalle.partidos.filter(p => p.ronda === r).map(p => (
              <div key={p.id} className={styles.llavePartido}>
                {lado(p, p.local, p.golesLocal, p.penalesLocal)}
                {lado(p, p.visitante, p.golesVisitante, p.penalesVisitante)}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function Goleadores({ goleadores, equipos, conLink }: {
  goleadores: GoleadorT[]; equipos: EquipoT[]; conLink: boolean
}) {
  const porId = new Map(equipos.map(e => [e.id, e]))
  return (
    <div className={styles.lista}>
      {goleadores.slice(0, 10).map((g, i) => (
        <div key={`${g.equipo}-${g.nombre}-${i}`} className={styles.listaFila}>
          <span className={styles.listaPuesto}>{i + 1}</span>
          <Persona j={g} conLink={conLink} />
          <span className={styles.listaEquipo}>{porId.get(g.equipo)?.nombre}</span>
          <span className={styles.listaNumero}>{g.goles}</span>
        </div>
      ))}
    </div>
  )
}

// Los equipos con sus planteles
export function Planteles({ equipos, conLink, campeon }: { equipos: EquipoT[]; conLink: boolean; campeon?: number | null }) {
  return (
    <div className={styles.planteles}>
      {equipos.map(e => (
        <details key={e.id} className={styles.plantel}>
          <summary>
            <Escudo equipo={e} grande />
            <span className={styles.plantelNombre}>{e.nombre}</span>
            {campeon === e.id && <span className={`${styles.chip} ${styles.chipOro}`}>Campeón</span>}
            <span className={styles.plantelCuantos}>{e.jugadores.length} jugador{e.jugadores.length !== 1 ? 'es' : ''}</span>
          </summary>
          <div className={styles.plantelLista}>
            {e.jugadores.map((j, i) => <Persona key={j.id ?? `${j.nombre}-${i}`} j={j} conLink={conLink} />)}
            {e.jugadores.length === 0 && <span className={styles.ayuda}>Todavía no confirmó nadie de la lista.</span>}
          </div>
        </details>
      ))}
    </div>
  )
}
