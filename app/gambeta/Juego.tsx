'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import styles from './juego.module.css'
import {
  nuevoJuego, avanzar, apretarSalto, soltarSalto, apretarGambeta, apretarCaño, patear, metros, puntos, hizoGol,
  arqueroDelDia, PUNTOS_POR_GAMBETA, PUNTOS_POR_CAÑO, PUNTOS_POR_GOL, META_METROS, METROS_APRENDIZAJE,
  type Juego as EstadoJuego, type Motivo, type Definicion,
} from './motor'
import { calcularVista, cargarArquero, cargarImagenes, dibujar, texturaGrano, type Vista } from './dibujo'
import {
  activarSonido, apagarSonido, contarSonido, empezarSonido, pausarSonido, sonidoApagado, terminarSonido, tocar,
} from './sonido'
import { firma, titulo, tituloGrueso } from './letras'
import { createClient } from '@/lib/supabase/client'

// 'hecho': ya jugó hoy (una sola vida por día)
type Pantalla = 'inicio' | 'jugando' | 'remate' | 'pausa' | 'fin' | 'hecho'

export interface GrupoGambeta { id: number; nombre: string | null; puntos: number }
export interface PartidaDeHoy {
  terminada: boolean; grupo: number | null; puntos: number; metros: number; gambetas: number; canos: number; gol: boolean
}
// Lo que devuelve estado_gambeta (supabase/gambeta.sql) a quien puede jugar
export interface EstadoGambeta {
  puede: true
  abierta: boolean
  fecha: string            // el día del juego en la Argentina, el mismo que usa la base
  partida: PartidaDeHoy | null
  grupo: number | null     // el grupo que recibe sus puntos
  grupos: GrupoGambeta[]   // los suyos, con lo que lleva juntado cada uno
  tope: number
  vidasLibres?: boolean    // prueba: las cuentas del panel juegan sin límite (supabase/gambeta_vidas_libres.sql)
}

// Lo que se manda a la base al terminar (la base vuelve a calcular los puntos y revisa que se puedan hacer)
interface Jugada { metros: number; gambetas: number; caños: number; gol: boolean }

interface Resultado {
  metros: number
  gambetas: number
  caños: number
  puntos: number
  motivo: Motivo | null
  definicion: Definicion | null   // cómo terminó el mano a mano, si llegó
  frase: string
}

type Guardado =
  | { estado: 'guardando' }
  | { estado: 'ok'; grupo: number | null; puntosGrupo: number | null }
  | { estado: 'error' }

// 120.000 con el punto de los miles, igual en el servidor y en el navegador
const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const pendienteDe = (fecha: string) => `gambeta-pendiente-${fecha}`

// Los cinco rivales que enseñan salen hasta que el jugador pasa METROS_APRENDIZAJE una vez en este navegador (o en la
// app): después, todos al azar desde el primero (pedido del usuario, 2/12/2026)
const APRENDIO = 'gambeta-aprendio'
const yaAprendio = () => { try { return localStorage.getItem(APRENDIO) === '1' } catch { return false } }

const PASO = 1 / 120    // la simulación avanza siempre de a 1/120 s, vaya el celular a la velocidad que vaya
const RESERVA_BOTONES = 64   // celular acostado: la línea por la que corre queda arriba de los botones

const TITULOS: Record<Motivo | Definicion, string> = {
  barrida: '¡Te barrieron!',
  parado: '¡Te la sacaron!',
  cerrado: '¡Cerró las piernas!',
  gol: '¡Golazo!',
  atajada: '¡Te la atajó!',
  palo: '¡Pegó en el palo!',
  afuera: '¡Afuera!',
}

// Frases de Don Fulbio para cuando se termina
const FRASES = [
  'Hoy juego tranquilo.',
  'El calentamiento es para los profesionales.',
  'Ya estoy grande, pero le meto igual.',
  'Sin VAR y con esguinces.',
  'El lunes no cuento.',
  'En la cancha dejo todo. Y mi cuerpo también.',
]


const esSalto = (codigo: string) => codigo === 'Space' || codigo === 'ArrowUp' || codigo === 'KeyW'
const esGambeta = (codigo: string) => codigo === 'ArrowRight' || codigo === 'KeyD'
const esCaño = (codigo: string) => codigo === 'ArrowDown' || codigo === 'KeyS'

export default function Juego({ estado }: { estado: EstadoGambeta }) {
  const fecha = estado.fecha
  const supabase = useMemo(() => createClient(), [])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const medidaRef = useRef<HTMLDivElement>(null)
  const texturaRef = useRef<HTMLDivElement>(null)
  const juegoRef = useRef<EstadoJuego>(nuevoJuego(fecha))
  const pantallaRef = useRef<Pantalla>(estado.partida ? 'hecho' : 'inicio')
  const tactilRef = useRef(false)
  const arrancandoRef = useRef(false)
  const jugadaRef = useRef<Jugada | null>(null)
  const grupoGuardadoRef = useRef<number | null>(estado.grupo)
  const [pantalla, setPantallaEstado] = useState<Pantalla>(pantallaRef.current)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [cuenta, setCuenta] = useState<number | null>(null)
  const [tactil, setTactil] = useState(false)
  const [mudo, setMudo] = useState(false)

  // Dentro de la app (WebView), volver cierra la pantalla: la app escucha este mensaje. En la web, va al inicio
  const volver = useCallback((e: React.MouseEvent) => {
    const rn = (window as unknown as { ReactNativeWebView?: { postMessage: (m: string) => void } }).ReactNativeWebView
    if (rn) {
      e.preventDefault()
      rn.postMessage(JSON.stringify({ tipo: 'cerrar' }))
    }
  }, [])
  const [grupos, setGrupos] = useState<GrupoGambeta[]>(estado.grupos)
  // El grupo que recibe los puntos: el que tenía elegido o, si nunca eligió, el primero de los suyos
  const [grupo, setGrupo] = useState<number | null>(estado.grupo ?? estado.grupos[0]?.id ?? null)
  const [partidaHoy, setPartidaHoy] = useState<PartidaDeHoy | null>(estado.partida)
  const [aviso, setAviso] = useState<string | null>(null)
  const [guardado, setGuardado] = useState<Guardado | null>(null)

  const setPantalla = useCallback((p: Pantalla) => {
    pantallaRef.current = p
    setPantallaEstado(p)
  }, [])

  // Una sola vida por día: antes de arrancar se anota la partida en la base, así cerrar y volver a entrar no da otra.
  // Si eligió otro grupo que el que tenía guardado, primero se cambia. El sonido se activa antes de esperar a la
  // base, mientras dura el toque (si no, el navegador no lo deja sonar)
  const jugar = useCallback(async () => {
    if (pantallaRef.current !== 'inicio' || arrancandoRef.current) return
    arrancandoRef.current = true
    activarSonido()
    setAviso(null)
    try {
      if (grupo !== null && grupo !== grupoGuardadoRef.current) {
        const { error } = await supabase.rpc('elegir_grupo_gambeta', { p_grupo: grupo })
        if (error) throw error
        grupoGuardadoRef.current = grupo
      }
      const { data, error } = await supabase.rpc('empezar_partida_gambeta')
      if (error) throw error
      if (!data?.ok) {
        // Ya la había usado (en otra pestaña o en la app): se trae cómo le fue
        const { data: actual } = await supabase.rpc('estado_gambeta')
        if (actual?.partida) setPartidaHoy(actual.partida as PartidaDeHoy)
        setPantalla('hecho')
        return
      }
      empezarSonido()
      const arquero = arqueroDelDia(fecha)
      cargarArquero(arquero)
      // Rivales al azar en cada partida: la semilla es nueva cada vez
      juegoRef.current = nuevoJuego(fecha, 'jugando', arquero, Math.floor(Math.random() * 4294967296), !yaAprendio())
      setResultado(null)
      setGuardado(null)
      setCuenta(null)
      setPantalla('jugando')
    } catch {
      setAviso('No se pudo arrancar la partida. Revisá la conexión y probá de nuevo.')
    } finally {
      arrancandoRef.current = false
    }
  }, [fecha, grupo, supabase, setPantalla])

  const pausar = useCallback(() => {
    const j = juegoRef.current
    if (pantallaRef.current !== 'jugando' || j.estado !== 'jugando') return
    j.estado = 'pausa'
    soltarSalto(j)
    pausarSonido()
    setCuenta(null)
    setPantalla('pausa')
  }, [setPantalla])

  // Volver de la pausa con una cuenta de 3
  const seguir = useCallback(() => {
    activarSonido()
    setCuenta((c) => (c === null ? 3 : c))
  }, [])

  useEffect(() => {
    if (cuenta === null) return
    contarSonido(cuenta)
    if (cuenta === 0) {
      juegoRef.current.estado = 'jugando'
      setCuenta(null)
      setPantalla('jugando')
      return
    }
    const t = setTimeout(() => setCuenta(cuenta - 1), 650)
    return () => clearTimeout(t)
  }, [cuenta, setPantalla])

  // La base revisa la jugada, guarda los puntos y se los suma al grupo de la partida. Mientras no se guarde, queda una
  // copia en este navegador: si se corta la conexión justo al terminar, se manda al volver a entrar
  const guardar = useCallback(async (jugada: Jugada) => {
    setGuardado({ estado: 'guardando' })
    const { data, error } = await supabase.rpc('terminar_partida_gambeta', {
      p_metros: jugada.metros, p_gambetas: jugada.gambetas, p_canos: jugada.caños, p_gol: jugada.gol,
    })
    if (error || !data?.ok) {
      setGuardado({ estado: 'error' })
      return false
    }
    try { localStorage.removeItem(pendienteDe(fecha)) } catch { /* sin almacenamiento */ }
    const grupoPartida: number | null = data.grupo ?? null
    const puntosGrupo: number | null = typeof data.puntosGrupo === 'number' ? data.puntosGrupo : null
    if (grupoPartida !== null && puntosGrupo !== null) {
      setGrupos((gs) => gs.map((g) => (g.id === grupoPartida ? { ...g, puntos: puntosGrupo } : g)))
    }
    setGuardado({ estado: 'ok', grupo: grupoPartida, puntosGrupo })
    setPartidaHoy({
      terminada: true, grupo: grupoPartida, puntos: data.puntos, metros: jugada.metros, gambetas: jugada.gambetas,
      canos: jugada.caños, gol: jugada.gol,
    })
    return true
  }, [fecha, supabase])

  const terminar = useCallback((j: EstadoJuego) => {
    const jugada: Jugada = { metros: metros(j), gambetas: j.gambetas, caños: j.caños, gol: hizoGol(j) }
    jugadaRef.current = jugada
    try { localStorage.setItem(pendienteDe(fecha), JSON.stringify(jugada)) } catch { /* sin almacenamiento */ }
    if (jugada.metros >= METROS_APRENDIZAJE) {
      try { localStorage.setItem(APRENDIO, '1') } catch { /* sin almacenamiento: seguirá enseñando */ }
    }
    setResultado({
      metros: jugada.metros, gambetas: jugada.gambetas, caños: jugada.caños, puntos: puntos(j), motivo: j.motivo,
      definicion: j.remate?.tiro?.definicion ?? null,
      frase: FRASES[Math.floor(Math.random() * FRASES.length)],
    })
    terminarSonido(j.remate !== null)
    setPantalla('fin')
    guardar(jugada)
  }, [fecha, guardar, setPantalla])

  // Volvió a entrar con la partida de hoy sin guardar y la copia de este navegador: se manda ahora (una sola vez,
  // aunque en desarrollo React corra el efecto dos veces)
  const reenviadaRef = useRef(false)
  useEffect(() => {
    if (!estado.partida || estado.partida.terminada || reenviadaRef.current) return
    reenviadaRef.current = true
    let jugada: Jugada | null = null
    try { jugada = JSON.parse(localStorage.getItem(pendienteDe(fecha)) ?? 'null') } catch { /* sin almacenamiento */ }
    if (jugada) guardar(jugada)
  }, [estado.partida, fecha, guardar])

  // Al volver con Atrás (por ejemplo, desde la página del grupo), Next muestra la página que tenía guardada, con el
  // estado de cuando se abrió: si se jugó después, diría «Jugar» con la vida ya usada. Por eso, si al montar no hay
  // partida, se le pregunta a la base una vez y, si ya jugó, pasa a «Ya jugaste hoy» con sus números y los del grupo.
  // Si mientras tanto arrancó a jugar, no se toca nada
  useEffect(() => {
    if (estado.partida) return
    let vivo = true
    supabase.rpc('estado_gambeta').then(({ data }) => {
      if (!vivo || !data?.puede || !data.partida) return
      if (pantallaRef.current !== 'inicio' || arrancandoRef.current) return
      if (Array.isArray(data.grupos)) setGrupos(data.grupos as GrupoGambeta[])
      setPartidaHoy(data.partida as PartidaDeHoy)
      setPantalla('hecho')
    }, () => { /* sin conexión: queda como está */ })
    return () => { vivo = false }
  }, [estado.partida, supabase, setPantalla])

  // Canvas y bucle de juego
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let vista: Vista
    let arriba = 0

    const medir = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const { width, height } = canvas.getBoundingClientRect()
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      vista = calcularVista(width, height, dpr, tactilRef.current ? RESERVA_BOTONES : 0)
      arriba = medidaRef.current ? parseFloat(getComputedStyle(medidaRef.current).paddingTop) || 0 : 0
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(canvas)
    document.fonts?.load('48px "Bebas Neue"').catch(() => {})

    let ultimo = performance.now()
    let acumulado = 0
    let cuadro = 0
    const paso = (ahora: number) => {
      cuadro = requestAnimationFrame(paso)
      const j = juegoRef.current
      acumulado += Math.min(0.1, (ahora - ultimo) / 1000)
      ultimo = ahora
      while (acumulado >= PASO) {
        avanzar(j, PASO)
        acumulado -= PASO
      }
      if (j.sonidos.length) {
        for (const s of j.sonidos) tocar(s)
        j.sonidos.length = 0
      }
      dibujar(ctx, j, vista, { tactil: tactilRef.current, arriba })
      if (j.estado === 'remate' && pantallaRef.current === 'jugando') setPantalla('remate')
      if (j.estado === 'fin' && (pantallaRef.current === 'jugando' || pantallaRef.current === 'remate')) terminar(j)
    }
    cuadro = requestAnimationFrame(paso)
    return () => {
      cancelAnimationFrame(cuadro)
      observador.disconnect()
    }
  }, [terminar, setPantalla, tactil])

  // El escudo y las imágenes de Don Fulbio y de los rivales (mientras cargan se ven los muñecos
  // dibujados), y el grano de papel de la capa de arriba
  useEffect(() => {
    cargarImagenes(juegoRef.current.arquero).catch(() => {})
    texturaRef.current?.style.setProperty('--grano', `url(${texturaGrano()})`)
  }, [])

  // El parlante: si lo apagó, queda apagado en este navegador
  useEffect(() => { setMudo(sonidoApagado()) }, [])

  const alternarSonido = useCallback(() => {
    const apagar = !sonidoApagado()
    apagarSonido(apagar)
    setMudo(apagar)
    if (!apagar) activarSonido()
  }, [])

  // Pantalla táctil: botones en lugar de teclas
  useEffect(() => {
    const t = window.matchMedia('(pointer: coarse)').matches
    tactilRef.current = t
    setTactil(t)
  }, [])

  // Teclado
  useEffect(() => {
    const abajo = (e: KeyboardEvent) => {
      const p = pantallaRef.current
      const j = juegoRef.current
      if (e.code === 'KeyM') {
        if (!e.repeat) alternarSonido()
        return
      }
      // Mano a mano: cualquier tecla del juego patea
      if (p === 'remate') {
        if (esSalto(e.code) || esGambeta(e.code) || esCaño(e.code) || e.code === 'Enter') {
          e.preventDefault()
          if (!e.repeat) patear(j)
        }
        return
      }
      if (p === 'jugando') {
        if (esSalto(e.code)) {
          e.preventDefault()
          if (!e.repeat) apretarSalto(j)
        } else if (esGambeta(e.code)) {
          e.preventDefault()
          if (!e.repeat) apretarGambeta(j)
        } else if (esCaño(e.code)) {
          e.preventDefault()
          if (!e.repeat) apretarCaño(j)
        } else if (e.code === 'Escape' || e.code === 'KeyP') {
          pausar()
        }
        return
      }
      // En las pantallas, Espacio o Enter equivalen al botón (si el botón o el selector del grupo tienen el foco, lo
      // resuelven ellos). Desde el final no se vuelve a jugar: hay una sola vida por día
      if ((e.code === 'Space' || e.code === 'Enter') && !(e.target instanceof HTMLButtonElement)
          && !(e.target instanceof HTMLSelectElement) && !(e.target instanceof HTMLAnchorElement)) {
        e.preventDefault()
        if (p === 'pausa') seguir()
        else if (p === 'inicio') jugar()
      }
    }
    const arriba = (e: KeyboardEvent) => {
      if (esSalto(e.code)) soltarSalto(juegoRef.current)
    }
    const oculta = () => { if (document.hidden) pausar() }
    window.addEventListener('keydown', abajo)
    window.addEventListener('keyup', arriba)
    document.addEventListener('visibilitychange', oculta)
    return () => {
      window.removeEventListener('keydown', abajo)
      window.removeEventListener('keyup', arriba)
      document.removeEventListener('visibilitychange', oculta)
    }
  }, [jugar, pausar, seguir, alternarSonido])

  const botonSalto = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      apretarSalto(juegoRef.current)
    },
    onPointerUp: () => soltarSalto(juegoRef.current),
    onPointerCancel: () => soltarSalto(juegoRef.current),
  }

  const cara = resultado?.definicion === 'gol' ? 'valio' : 'dolor'
  const grupoElegido = grupos.find((g) => g.id === grupo) ?? null
  const grupoDeHoy = partidaHoy?.grupo != null ? grupos.find((g) => g.id === partidaHoy.grupo) ?? null : null
  // Arriba, menos mientras se juega, van volver y el logo
  const conCabecera = pantalla === 'inicio' || pantalla === 'fin' || pantalla === 'hecho'

  return (
    <div className={styles.juego} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvasRef} className={styles.lienzo} aria-label="Gambeta: Don Fulbio corre y esquiva rivales" />
      <div className={styles.tinte} aria-hidden="true" />
      <div ref={texturaRef} className={styles.textura} aria-hidden="true" />
      <div ref={medidaRef} className={styles.medida} aria-hidden="true" />

      {pantalla === 'jugando' && (
        <button className={styles.pausa} onClick={pausar} aria-label="Pausa">II</button>
      )}

      {/* Mano a mano: se patea tocando o haciendo clic en cualquier lado */}
      {pantalla === 'remate' && (
        <button
          className={styles.patear}
          onPointerDown={(e) => { e.preventDefault(); patear(juegoRef.current) }}
          aria-label="Patear"
        />
      )}

      {tactil && pantalla === 'jugando' && (
        <div className={styles.controles}>
          <button className={`${styles.boton} ${styles.botonSalto}`} {...botonSalto}>
            <span className={styles.icono} aria-hidden="true">↑</span>Saltar
          </button>
          <button
            className={`${styles.boton} ${styles.botonGambeta}`}
            onPointerDown={(e) => { e.preventDefault(); apretarGambeta(juegoRef.current) }}
          >
            <span className={styles.icono} aria-hidden="true">→</span>Amague
          </button>
          <button
            className={`${styles.boton} ${styles.botonCaño}`}
            onPointerDown={(e) => { e.preventDefault(); apretarCaño(juegoRef.current) }}
          >
            <span className={styles.icono} aria-hidden="true">↓</span>Caño
          </button>
        </div>
      )}

      {/* Arriba, menos mientras se juega: volver (en la app, cierra la pantalla) y el logo */}
      {conCabecera && (
        <div className={styles.cabecera}>
          <Link href="/" className={styles.volverBoton} onClick={volver} aria-label="Volver">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <span className={styles.logo} role="img" aria-label="Futboleros" />
        </div>
      )}

      {pantalla === 'inicio' && (
        <div className={`${styles.capa} ${styles.conCabecera}`}>
          <div className={styles.tarjeta}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/juego/don-fulbio.webp" alt="Don Fulbio, con el mate y la pelota" className={styles.retrato} />
            <h1 className={`${styles.titulo} ${styles.tituloGrande} ${tituloGrueso.className}`}>Gambeta</h1>
            <div className={styles.cintaFila}>
              <p className={`${styles.cinta} ${firma.className}`}>con Don Fulbio</p>
            </div>
            <ul className={styles.instrucciones}>
              <li>
                <span className={styles.tecla}>{tactil ? 'Saltar' : 'Espacio'}</span>
                <span>Saltá las barridas.</span>
              </li>
              <li>
                <span className={styles.tecla}>{tactil ? 'Amague' : '→'}</span>
                <span>Amagá a los que te esperan parados. Si los querés saltar, saltan con vos.</span>
              </li>
              <li>
                <span className={styles.tecla}>{tactil ? 'Caño' : '↓'}</span>
                <span>Al que tiene las piernas abiertas, tirale un caño. Si las tiene cerradas, te la saca.</span>
              </li>
            </ul>
            <div className={styles.separador} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/juego/app/pelota.png" alt="" />
            </div>
            <p className={styles.reglas}>
              Cada metro suma <strong>1 Gambeta</strong>, cada amague <strong>{PUNTOS_POR_GAMBETA}</strong> y cada caño{' '}
              <strong>{PUNTOS_POR_CAÑO}</strong>. A los <strong>{META_METROS} metros</strong> quedás mano a mano con el
              arquero: tenés un solo tiro y el gol suma <strong>{PUNTOS_POR_GOL}</strong>. Los rivales cambian en cada
              partida, y hay una sola vida por día: si cerrás en el medio, la partida se pierde.
            </p>
            {grupos.length > 0 ? (
              <>
                <p className={styles.grupoTitulo} id="gambeta-grupo">Tus Gambetas suman para</p>
                <select
                  className={styles.grupoSelector}
                  value={grupo ?? ''}
                  onChange={(e) => setGrupo(Number(e.target.value))}
                  aria-labelledby="gambeta-grupo"
                >
                  {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre || 'Grupo sin nombre'}</option>)}
                </select>
                {grupoElegido && (
                  <p className={styles.grupoLleva}>
                    Lleva <strong>{miles(grupoElegido.puntos)}</strong> Gambetas ·{' '}
                    <Link href={`/gambeta/grupo/${grupoElegido.id}?desde=juego`} className={styles.verGrupo}>ver canjes y ranking</Link>
                  </p>
                )}
              </>
            ) : (
              <p className={styles.nota}>Tus Gambetas todavía no suman para ningún grupo: sumate a uno para que cuenten.</p>
            )}
            <button className={`${styles.jugar} ${styles.jugarGrande}`} onClick={jugar} autoFocus>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/juego/app/laurel-izq.webp" alt="" className={styles.laurelBoton} />
              Jugar
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/juego/app/laurel-der.webp" alt="" className={styles.laurelBoton} />
            </button>
            {aviso && <p className={styles.aviso} role="alert">{aviso}</p>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/juego/app/filete-1.webp" alt="" className={styles.filete} />
          </div>
        </div>
      )}

      {pantalla === 'pausa' && (
        <div className={styles.capa}>
          {cuenta !== null ? (
            <div className={styles.cuenta} aria-live="assertive">{cuenta}</div>
          ) : (
            <div className={styles.tarjeta}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/juego/cara-tranquilo.webp" alt="" className={styles.cara} />
              <h2 className={`${styles.titulo} ${titulo.className}`}>Pausa</h2>
              <p className={`${styles.frase} ${firma.className}`}>“Hoy juego tranquilo”</p>
              <button className={styles.jugar} onClick={seguir} autoFocus>Seguir</button>
            </div>
          )}
        </div>
      )}

      {/* El final y «Ya jugaste hoy» con el diseño de la tarjeta de inicio: Don Fulbio en marco dorado, título en
          Abril Fatface, la pelota entre líneas, el grupo entre líneas doradas, el botón con laureles y el adorno abajo */}
      {pantalla === 'fin' && resultado && (
        <div className={`${styles.capa} ${styles.conCabecera}`}>
          <div className={styles.tarjeta}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/juego/cara-${cara}.webp`} alt="" className={`${styles.cara} ${styles.caraOro}`} />
            <h2 className={`${styles.titulo} ${styles.tituloGrande} ${styles.tituloResultado} ${tituloGrueso.className}`}>
              {resultado.definicion ? TITULOS[resultado.definicion] : resultado.motivo ? TITULOS[resultado.motivo] : '¡Fin!'}
            </h2>
            <p className={`${styles.frase} ${firma.className}`}>“{resultado.frase}”</p>
            <div className={styles.numeros}>
              <div><strong>{resultado.metros}</strong><span>metros</span></div>
              <div><strong>{resultado.gambetas}</strong><span>amagues</span></div>
              <div><strong>{resultado.caños}</strong><span>caños</span></div>
              {resultado.definicion && (
                <div>
                  <strong>{resultado.definicion === 'gol' ? 1 : 0}</strong>
                  <span>{resultado.definicion === 'gol' ? 'gol' : 'goles'}</span>
                </div>
              )}
              <div className={styles.total}><strong>{resultado.puntos}</strong><span>Gambetas</span></div>
            </div>
            <div className={styles.separador} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/juego/app/pelota.png" alt="" />
            </div>
            <div aria-live="polite">
              {guardado?.estado === 'ok' && guardado.grupo !== null && guardado.puntosGrupo !== null ? (
                <>
                  <p className={styles.grupoTitulo}>{grupos.find((g) => g.id === guardado.grupo)?.nombre || 'Tu grupo'}</p>
                  <p className={styles.grupoLleva}>
                    Sumaste <strong>{miles(resultado.puntos)}</strong> · el grupo lleva <strong>{miles(guardado.puntosGrupo)}</strong>
                  </p>
                </>
              ) : (
                <p className={styles.mejor}>
                  {guardado?.estado === 'ok'
                    ? 'Partida guardada. Para que tus Gambetas sumen, elegí un grupo antes de jugar.'
                    : guardado?.estado === 'error'
                      ? 'No se pudo guardar la partida.'
                      : 'Guardando la partida…'}
                </p>
              )}
            </div>
            {guardado?.estado === 'error' && (
              <button
                className={`${styles.jugar} ${styles.jugarGrande}`}
                onClick={() => { if (jugadaRef.current) guardar(jugadaRef.current) }}
                autoFocus
              >
                Reintentar
              </button>
            )}
            {guardado?.estado === 'ok' && guardado.grupo !== null && (
              <Link href={`/gambeta/grupo/${guardado.grupo}?desde=juego`} className={`${styles.jugar} ${styles.jugarGrande} ${styles.enlace}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/juego/app/laurel-izq.webp" alt="" className={styles.laurelBoton} />
                Ver el grupo
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/juego/app/laurel-der.webp" alt="" className={styles.laurelBoton} />
              </Link>
            )}
            {/* Vidas libres (prueba): una vez guardada, se puede volver a jugar. La base borra la partida anterior al
                arrancar, por eso no se ofrece mientras se guarda */}
            {estado.vidasLibres && guardado?.estado !== 'guardando' && (
              <button className={styles.jugar} onClick={() => { juegoRef.current = nuevoJuego(fecha); setPantalla('inicio') }}>
                Jugar de nuevo
              </button>
            )}
            <p className={styles.nota}>
              {estado.vidasLibres ? 'Modo de prueba: vidas libres.' : 'Volvé mañana: a la medianoche tenés otra vida.'}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/juego/app/filete-1.webp" alt="" className={styles.filete} />
          </div>
        </div>
      )}

      {/* Ya usó la vida de hoy (al entrar, o al querer arrancar desde otra pestaña) */}
      {pantalla === 'hecho' && (
        <div className={`${styles.capa} ${styles.conCabecera}`}>
          <div className={styles.tarjeta}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/juego/cara-tranquilo.webp" alt="" className={`${styles.cara} ${styles.caraOro}`} />
            <h2 className={`${styles.titulo} ${styles.tituloGrande} ${styles.tituloResultado} ${tituloGrueso.className}`}>
              Ya jugaste hoy
            </h2>
            <div className={styles.cintaFila}>
              <p className={`${styles.cinta} ${firma.className}`}>Volvé mañana</p>
            </div>
            {partidaHoy?.terminada ? (
              <div className={styles.numeros}>
                <div><strong>{partidaHoy.metros}</strong><span>metros</span></div>
                <div><strong>{partidaHoy.gambetas}</strong><span>amagues</span></div>
                <div><strong>{partidaHoy.canos}</strong><span>caños</span></div>
                <div className={styles.total}><strong>{partidaHoy.puntos}</strong><span>Gambetas</span></div>
              </div>
            ) : guardado?.estado === 'guardando' ? (
              <p className={styles.reglas}>Guardando la partida que quedó sin mandar…</p>
            ) : (
              <p className={styles.reglas}>La partida de hoy quedó sin terminar: la vida del día ya se usó.</p>
            )}
            {grupoDeHoy && (
              <>
                <div className={styles.separador} aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/juego/app/pelota.png" alt="" />
                </div>
                <p className={styles.grupoTitulo}>{grupoDeHoy.nombre || 'Tu grupo'}</p>
                <p className={styles.grupoLleva}>Lleva <strong>{miles(grupoDeHoy.puntos)}</strong> Gambetas</p>
                <Link href={`/gambeta/grupo/${grupoDeHoy.id}?desde=juego`} className={`${styles.jugar} ${styles.jugarGrande} ${styles.enlace}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/juego/app/laurel-izq.webp" alt="" className={styles.laurelBoton} />
                  Ver el grupo
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/juego/app/laurel-der.webp" alt="" className={styles.laurelBoton} />
                </Link>
              </>
            )}
            <p className={styles.nota}>A la medianoche tenés otra vida.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/juego/app/filete-1.webp" alt="" className={styles.filete} />
          </div>
        </div>
      )}

      {/* El parlante va en todas las pantallas (encima de las tarjetas y del botón de patear): mientras se
          juega, al lado de la pausa; con el encabezado, a la derecha (a la izquierda está volver); en las otras,
          en la esquina. No se queda con el foco, así Espacio sigue siendo saltar */}
      <button
        className={`${styles.sonido} ${pantalla === 'jugando' ? styles.sonidoAlLado : ''} ${conCabecera ? styles.sonidoArriba : ''}`}
        onPointerDown={(e) => e.preventDefault()}
        onClick={alternarSonido}
        aria-label={mudo ? 'Prender el sonido' : 'Apagar el sonido'}
        title={mudo ? 'Prender el sonido (M)' : 'Apagar el sonido (M)'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="currentColor" />
          <path
            d={mudo ? 'M16 9.5l5 5m0-5l-5 5' : 'M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11'}
            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  )
}
