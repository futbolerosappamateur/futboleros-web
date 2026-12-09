'use client'

import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  EN_CANCHA, FORMATOS, LARGO_T, MODALIDADES, PROVINCIAS, mensajeDeError,
  type DatosTorneo, type Formato, type TorneoT,
} from '@/lib/torneos'
import styles from '../torneos.module.css'

const NUEVO: DatosTorneo = {
  nombre: '', descripcion: '', formato: 'liga', idaYVuelta: false, modalidad: 'futbol5', provincia: '', localidad: '',
  fechaInicio: '', inscripcionHasta: '', cupo: 8, jugadoresMin: 5, jugadoresMax: 10, inscripcion: '', premios: '',
  reglas: '', contacto: '', admiteMenores: false,
}

const desde = (t: TorneoT): DatosTorneo => ({
  nombre: t.nombre, descripcion: t.descripcion ?? '', formato: t.formato, idaYVuelta: t.idaYVuelta,
  modalidad: t.modalidad, provincia: t.provincia, localidad: t.localidad, fechaInicio: t.fechaInicio ?? '',
  inscripcionHasta: t.inscripcionHasta ?? '', cupo: t.cupo, jugadoresMin: t.jugadoresMin, jugadoresMax: t.jugadoresMax,
  inscripcion: t.inscripcion ?? '', premios: t.premios ?? '', reglas: t.reglas ?? '', contacto: t.contacto ?? '',
  admiteMenores: t.admiteMenores,
})

// El formulario de un torneo: para crearlo (sin `torneo`) o para cambiarle los datos.
// `fijos`: lo que ya no se cambia (el formato con el fixture armado; si admite menores, con equipos anotados)
export default function FormTorneo({ torneo, fijos, onGuardado }: {
  torneo?: TorneoT
  fijos?: { formato?: boolean; menores?: boolean }
  onGuardado: (r: { id: number; slug: string }) => void | Promise<void>
}) {
  const supabase = useMemo(() => createClient(), [])
  const [v, setV] = useState<DatosTorneo>(torneo ? desde(torneo) : NUEVO)
  const [acepto, setAcepto] = useState(!!torneo)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)

  // Al cambiar algo se va el aviso de lo que faltaba: antes quedaba ahí aunque ya estuviera corregido
  const poner = <K extends keyof DatosTorneo>(campo: K, valor: DatosTorneo[K]) => {
    setGuardado(false)
    setError(null)
    setV(a => ({ ...a, [campo]: valor }))
  }
  const numero = (texto: string) => Number(texto.replace(/\D/g, '').slice(0, 2) || 0)

  // Al elegir la modalidad en un torneo nuevo, la lista arranca con lo lógico: los que entran y el doble
  const ponerModalidad = (modalidad: string) => {
    setGuardado(false)
    setError(null)
    setV(a => (torneo ? { ...a, modalidad } : {
      ...a, modalidad, jugadoresMin: EN_CANCHA[modalidad] ?? 5, jugadoresMax: (EN_CANCHA[modalidad] ?? 5) * 2,
    }))
  }

  const falta =
    v.nombre.trim().length < 3 ? 'Ponele un nombre al torneo (3 letras o más).'
    : !v.provincia ? 'Elegí la provincia.'
    : !v.localidad.trim() ? 'Poné la localidad.'
    : v.cupo < 2 || v.cupo > 32 ? 'El cupo va de 2 a 32 equipos.'
    : v.jugadoresMin < 1 || v.jugadoresMin > 30 ? 'El mínimo de la lista va de 1 a 30.'
    : v.jugadoresMax < v.jugadoresMin || v.jugadoresMax > 40 ? 'El máximo de la lista va del mínimo a 40.'
    : !acepto ? 'Para crear el torneo, marcá la declaración de arriba.'
    : null

  const guardar = async () => {
    if (falta) {
      setError(falta)
      return
    }
    setError(null)
    setGuardando(true)
    try {
      const { data, error: e } = await supabase.rpc('guardar_torneo', { p_id: torneo?.id ?? null, p_datos: v })
      if (e || !data) {
        setError(mensajeDeError(e?.message))
        return
      }
      setGuardado(true)
      await onGuardado(data as { id: number; slug: string })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className={styles.form}>
      <label className={styles.campo}>
        <span className={styles.etiqueta}>Nombre del torneo</span>
        <input className={styles.input} value={v.nombre} maxLength={LARGO_T.nombre} placeholder="Copa de Verano 2027"
          onChange={e => poner('nombre', e.target.value)} />
      </label>

      <div className={styles.dosCol}>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Formato</span>
          <select className={styles.select} value={v.formato} disabled={fijos?.formato}
            onChange={e => poner('formato', e.target.value as Formato)}>
            {Object.entries(FORMATOS).map(([codigo, nombre]) => <option key={codigo} value={codigo}>{nombre}</option>)}
          </select>
        </label>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Modalidad</span>
          <select className={styles.select} value={v.modalidad} onChange={e => ponerModalidad(e.target.value)}>
            {Object.entries(MODALIDADES).map(([codigo, nombre]) => <option key={codigo} value={codigo}>{nombre}</option>)}
          </select>
        </label>
      </div>
      {v.formato === 'liga' ? (
        <label className={styles.check}>
          <input type="checkbox" checked={v.idaYVuelta} disabled={fijos?.formato}
            onChange={e => poner('idaYVuelta', e.target.checked)} />
          <span>Ida y vuelta (todos contra todos, dos veces)</span>
        </label>
      ) : (
        <p className={styles.ayuda}>El que pierde queda afuera. Si hay empate, se define por penales.</p>
      )}
      {fijos?.formato && <p className={styles.ayuda}>Con el fixture armado, el formato ya no se cambia.</p>}

      <div className={styles.dosCol}>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Provincia</span>
          <select className={styles.select} value={v.provincia} onChange={e => poner('provincia', e.target.value)}>
            <option value="">Elegir…</option>
            {PROVINCIAS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Localidad o barrio</span>
          <input className={styles.input} value={v.localidad} maxLength={LARGO_T.localidad} placeholder="Lanús"
            onChange={e => poner('localidad', e.target.value)} />
        </label>
      </div>

      {/* Las dos fechas son opcionales: se dice abajo y no en cada etiqueta, porque «Inscripción hasta el (opcional)»
          no entraba en un renglón en el celular y dejaba los dos campos a distinta altura */}
      <div className={styles.dosCol}>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Empieza el</span>
          <input className={styles.input} type="date" value={v.fechaInicio} onChange={e => poner('fechaInicio', e.target.value)} />
        </label>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Inscripción hasta el</span>
          <input className={styles.input} type="date" value={v.inscripcionHasta} onChange={e => poner('inscripcionHasta', e.target.value)} />
        </label>
      </div>
      <p className={styles.ayuda}>Las dos fechas son opcionales: las podés cargar o cambiar más adelante.</p>

      <div className={styles.tresCol}>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Cupo de equipos</span>
          <input className={styles.input} inputMode="numeric" value={v.cupo || ''} onChange={e => poner('cupo', numero(e.target.value))} />
        </label>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Lista: mínimo</span>
          <input className={styles.input} inputMode="numeric" value={v.jugadoresMin || ''} onChange={e => poner('jugadoresMin', numero(e.target.value))} />
        </label>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Lista: máximo</span>
          <input className={styles.input} inputMode="numeric" value={v.jugadoresMax || ''} onChange={e => poner('jugadoresMax', numero(e.target.value))} />
        </label>
      </div>
      <p className={styles.ayuda}>La lista es la lista de buena fe de cada equipo: cuántos jugadores puede anotar.</p>

      <label className={styles.campo}>
        <span className={styles.etiqueta}>Inscripción (opcional)</span>
        <input className={styles.input} value={v.inscripcion} maxLength={LARGO_T.inscripcion}
          placeholder="$50.000 por equipo, se paga en la cancha" onChange={e => poner('inscripcion', e.target.value)} />
        <span className={styles.ayuda}>Es solo un texto: la inscripción la cobrás vos, por fuera de Futboleros.</span>
      </label>

      <div className={styles.dosCol}>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Premios (opcional)</span>
          <input className={styles.input} value={v.premios} maxLength={LARGO_T.premios} placeholder="Copa y medallas"
            onChange={e => poner('premios', e.target.value)} />
        </label>
        <label className={styles.campo}>
          <span className={styles.etiqueta}>Contacto (opcional)</span>
          <input className={styles.input} value={v.contacto} maxLength={LARGO_T.contacto} placeholder="WhatsApp o Instagram"
            onChange={e => poner('contacto', e.target.value)} />
        </label>
      </div>

      <label className={styles.campo}>
        <span className={styles.etiqueta}>Descripción (opcional)</span>
        <textarea className={styles.textarea} rows={3} value={v.descripcion} maxLength={LARGO_T.descripcion}
          onChange={e => poner('descripcion', e.target.value)} />
      </label>

      <label className={styles.campo}>
        <span className={styles.etiqueta}>Reglamento (opcional)</span>
        <textarea className={styles.textarea} rows={5} value={v.reglas} maxLength={LARGO_T.reglas}
          placeholder="Duración de los partidos, cambios, tarjetas, desempates…" onChange={e => poner('reglas', e.target.value)} />
      </label>

      <label className={styles.check}>
        <input type="checkbox" checked={v.admiteMenores} disabled={fijos?.menores}
          onChange={e => poner('admiteMenores', e.target.checked)} />
        <span>Pueden jugar menores de 18 (desde 13 años)</span>
      </label>
      <p className={styles.ayuda}>
        {v.admiteMenores
          ? 'Los menores aparecen en la página del torneo con el nombre de pila y la inicial, sin foto ni perfil. Vos tenés que contar con la autorización de la madre, el padre o el tutor de cada uno.'
          : 'Sin esta opción, el torneo es para mayores de 18 con la fecha de nacimiento cargada en su perfil.'}
        {fijos?.menores ? ' Con equipos anotados, esto ya no se cambia.' : ''}
      </p>

      {!torneo && (
        <label className={styles.check}>
          <input type="checkbox" checked={acepto} onChange={e => { setAcepto(e.target.checked); setError(null) }} />
          <span>
            Soy mayor de 18 años y me hago responsable de la organización de este torneo. Futboleros no cobra
            inscripciones, no entrega premios ni interviene en lo que pasa en la cancha.
          </span>
        </label>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {guardado && !error && torneo && <p className={styles.ok}>Guardado.</p>}
      <div className={styles.acciones}>
        <button className={styles.boton} disabled={guardando} onClick={guardar}>
          {guardando ? 'Guardando…' : torneo ? 'Guardar cambios' : 'Crear torneo'}
        </button>
      </div>
    </div>
  )
}
