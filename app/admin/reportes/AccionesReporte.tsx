'use client'

import { useState, useTransition } from 'react'
import { cerrarReporte, quitarFigurita } from '../_actions/reportes'
import type { Resultado } from '../_actions/usuarios'

type Props = {
  id: string
  usuarioId: string
  figuritaUrl: string | null   // solo en las denuncias de una figurita
}

const boton: React.CSSProperties = {
  fontFamily: 'var(--font-display)',
  fontSize: '0.8rem',
  letterSpacing: '0.06em',
  color: 'var(--gold-light)',
  background: 'transparent',
  border: '1px solid var(--gold-border)',
  padding: '7px 14px 5px',
  borderRadius: 6,
  cursor: 'pointer',
}

// Lo que se puede hacer con una denuncia pendiente. Borrar o suspender la cuenta se hace desde Usuarios
export default function AccionesReporte({ id, usuarioId, figuritaUrl }: Props) {
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const correr = (accion: () => Promise<Resultado>, confirmacion: string) => {
    if (!window.confirm(confirmacion)) return
    setError('')
    startTransition(async () => {
      const resultado = await accion()
      if (!resultado.ok) setError(resultado.error)
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
      {figuritaUrl && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            style={boton}
            disabled={isPending}
            onClick={() => correr(() => quitarFigurita(usuarioId, figuritaUrl), '¿Sacar esta figurita de su perfil y de su galería? Puede hacer otra.')}
          >
            QUITAR LA FIGURITA
          </button>
        </div>
      )}
      <textarea
        value={nota}
        onChange={e => setNota(e.target.value)}
        placeholder="Qué se hizo (por ejemplo, se borró la cuenta, se le escribió o por qué se descarta)"
        rows={2}
        maxLength={500}
        style={{
          background: 'var(--bg)',
          border: '1px solid var(--gold-border)',
          borderRadius: 8,
          padding: '10px 12px',
          fontFamily: 'var(--font-body)',
          fontSize: '0.85rem',
          color: 'var(--text)',
          resize: 'vertical',
        }}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          style={{ ...boton, background: 'var(--gold)', color: '#0a0a1a', borderColor: 'var(--gold)' }}
          disabled={isPending}
          onClick={() => correr(() => cerrarReporte(id, 'resuelto', nota), '¿Marcar la denuncia como resuelta?')}
        >
          RESUELTA
        </button>
        <button
          type="button"
          style={boton}
          disabled={isPending}
          onClick={() => correr(() => cerrarReporte(id, 'descartado', nota), '¿Descartar la denuncia?')}
        >
          DESCARTAR
        </button>
      </div>
      {error && <p style={{ color: '#d64545', fontSize: '0.85rem' }}>{error}</p>}
    </div>
  )
}
