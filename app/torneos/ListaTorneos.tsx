'use client'
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { LARGO } from '@/lib/limites'
import { ESTADOS, FORMATOS, MODALIDADES, fechaLarga, zona, type TorneoLista } from '@/lib/torneos'
import styles from './torneos.module.css'

type Filtro = 'todos' | 'abiertos' | 'en_juego' | 'terminado'

// La tarjeta de un torneo: el afiche (si es destacado) o un fondo con el nombre
export function TarjetaTorneo({ t, pie }: {
  t: Pick<TorneoLista, 'slug' | 'nombre' | 'formato' | 'modalidad' | 'provincia' | 'localidad' | 'flyer'>
  pie?: React.ReactNode
}) {
  return (
    <Link href={`/torneos/${t.slug}`} className={styles.tCard}>
      {t.flyer
        ? <img src={t.flyer} alt={`Afiche de ${t.nombre}`} className={styles.tFlyer} loading="lazy" />
        : <div className={styles.tSinFlyer}><span>{t.nombre}</span></div>}
      <div className={styles.tInfo}>
        <p className={styles.tNombre}>{t.nombre}</p>
        <p className={styles.tMeta}>{zona(t)}</p>
        <p className={styles.tMeta}>{MODALIDADES[t.modalidad] ?? t.modalidad} · {FORMATOS[t.formato]}</p>
      </div>
      {pie && <div className={styles.tPie}>{pie}</div>}
    </Link>
  )
}

// El listado con el filtro por zona y por estado. El orden ya viene de la base
export default function ListaTorneos({ torneos }: { torneos: TorneoLista[] }) {
  const [q, setQ] = useState('')
  const [provincia, setProvincia] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')

  const provincias = useMemo(
    () => [...new Set(torneos.map(t => t.provincia))].sort((a, b) => a.localeCompare(b, 'es')),
    [torneos],
  )

  const filtrados = useMemo(() => {
    const term = q.toLowerCase().trim()
    return torneos.filter(t =>
      (!provincia || t.provincia === provincia) &&
      (filtro === 'todos' || (filtro === 'abiertos' ? t.inscripcionAbierta : t.estado === filtro)) &&
      (!term || t.nombre.toLowerCase().includes(term) || t.localidad.toLowerCase().includes(term)))
  }, [torneos, q, provincia, filtro])

  return (
    <>
      <div className={styles.filtros}>
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Buscar torneo o localidad..."
          className={styles.input}
          autoComplete="off"
          maxLength={LARGO.busqueda}
        />
        <select value={provincia} onChange={e => setProvincia(e.target.value)} className={styles.select} aria-label="Zona">
          <option value="">Todas las zonas</option>
          {provincias.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={filtro} onChange={e => setFiltro(e.target.value as Filtro)} className={styles.select} aria-label="Estado">
          <option value="todos">Todos</option>
          <option value="abiertos">Inscripción abierta</option>
          <option value="en_juego">En juego</option>
          <option value="terminado">Terminados</option>
        </select>
      </div>

      {filtrados.length === 0 && <p className={styles.vacio}>No hay torneos con ese filtro.</p>}

      <div className={styles.grid}>
        {filtrados.map(t => (
          <TarjetaTorneo
            key={t.slug}
            t={t}
            pie={
              <>
                <span className={`${styles.chip} ${t.inscripcionAbierta ? styles.chipVerde : t.estado === 'en_juego' ? styles.chipOro : styles.chipGris}`}>
                  {t.estado === 'inscripcion' && !t.inscripcionAbierta ? 'Inscripción cerrada' : ESTADOS[t.estado]}
                </span>
                <span className={styles.tDetalle}>
                  {t.estado === 'terminado' && t.campeon
                    ? `Campeón: ${t.campeon}`
                    : t.estado === 'inscripcion'
                      ? `${t.equipos} de ${t.cupo} equipos${t.fechaInicio ? ` · Empieza el ${fechaLarga(t.fechaInicio)}` : ''}`
                      : `${t.equipos} equipos`}
                </span>
              </>
            }
          />
        ))}
      </div>
    </>
  )
}
