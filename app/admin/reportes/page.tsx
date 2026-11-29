import Link from 'next/link'
import { createServiceClient } from '@/lib/supabase/service'
import AccionesReporte from './AccionesReporte'

export const revalidate = 0

// detalle, nota y resuelto_en llegan con futboleros/supabase/produccion_seguridad.sql
type Reporte = {
  id: string
  reporter_id: string | null
  tipo: string
  referencia_id: string
  motivo: string
  estado: string
  created_at: string
  detalle?: string | null
  nota?: string | null
  resuelto_en?: string | null
}
type Perfil = { id: string; nombre: string | null; username: string | null }

const ZONA = 'America/Argentina/Buenos_Aires'
const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: ZONA })

const ESTADOS: Record<string, { texto: string; color: string }> = {
  pendiente: { texto: 'PENDIENTE', color: '#b8942e' },
  resuelto: { texto: 'RESUELTA', color: '#2e7d32' },
  descartado: { texto: 'DESCARTADA', color: '#5a5a56' },
}
const TIPOS: Record<string, string> = { perfil: 'PERFIL', figurita: 'FIGURITA', mensaje: 'MENSAJE' }

const chip = (color: string): React.CSSProperties => ({
  fontSize: '0.72rem',
  fontFamily: 'var(--font-display)',
  letterSpacing: '0.1em',
  padding: '3px 10px 2px',
  borderRadius: 20,
  color,
  background: `${color}1a`,
  border: `1px solid ${color}44`,
})
const dato: React.CSSProperties = { fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }
const enlace: React.CSSProperties = { color: 'var(--gold-light)', textDecoration: 'underline', textUnderlineOffset: 3 }

// Denuncias de la app (perfiles y figuritas). Cada una le avisa por push a las cuentas del panel. Los pendientes
// van arriba. Google pide revisarlas: una denuncia sin atender por mucho tiempo es motivo de rechazo
export default async function AdminReportes() {
  const supabase = createServiceClient()
  const { data } = await supabase
    .from('reportes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)
  const reportes = (data ?? []) as Reporte[]
  const lista = [
    ...reportes.filter(r => r.estado === 'pendiente'),
    ...reportes.filter(r => r.estado !== 'pendiente'),
  ]

  const ids = [...new Set(reportes.flatMap(r => [r.reporter_id, r.referencia_id]).filter((id): id is string => !!id))]
  const { data: perfilesData } = ids.length
    ? await supabase.from('perfiles').select('id, nombre, username').in('id', ids)
    : { data: [] }
  const perfiles = (perfilesData ?? []) as Perfil[]
  const perfil = (id: string | null) => perfiles.find(p => p.id === id)
  const nombre = (id: string | null) => perfil(id)?.nombre?.trim() || (id ? 'Cuenta borrada o sin nombre' : 'Cuenta borrada')

  return (
    <>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', letterSpacing: '0.06em', color: 'var(--text)', marginBottom: 8 }}>
        DENUNCIAS
      </h1>
      <p style={{ ...dato, marginBottom: 28, maxWidth: 720 }}>
        Perfiles y figuritas denunciados desde la app. Mirá el perfil o la figurita y decidí: si no corresponde,
        descartala; si corresponde, quitá la figurita o borrá la cuenta desde <Link href="/admin/usuarios" style={enlace}>Usuarios</Link>,
        y cerrala con lo que se hizo. Google pide atender las denuncias.
      </p>

      {lista.length === 0 && (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '60px 0' }}>
          No llegó ninguna denuncia todavía.
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {lista.map(r => {
          const estado = ESTADOS[r.estado] ?? { texto: r.estado.toUpperCase(), color: '#5a5a56' }
          const denunciado = perfil(r.referencia_id)
          const figurita = r.tipo === 'figurita' && r.detalle && /^https?:\/\//.test(r.detalle) ? r.detalle : null
          const propia = r.reporter_id === r.referencia_id
          return (
            <div
              key={r.id}
              style={{
                background: 'var(--surface)',
                border: `1px solid ${r.estado === 'pendiente' ? 'var(--gold)' : 'var(--gold-border)'}`,
                borderRadius: 10,
                padding: '16px 18px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', marginBottom: 8 }}>
                <span style={chip('#1a1a18')}>{TIPOS[r.tipo] ?? r.tipo.toUpperCase()}</span>
                <span style={chip(estado.color)}>{estado.texto}</span>
                <span style={{ ...dato, marginLeft: 'auto' }}>{fechaHora(r.created_at)}</span>
              </div>

              <p style={{ fontSize: '0.95rem', color: 'var(--text)' }}>
                {r.motivo}
              </p>
              <p style={dato}>
                Denunciado:{' '}
                {denunciado ? (
                  <Link href={`/jugadores/${denunciado.username ?? denunciado.id}`} target="_blank" style={enlace}>
                    {nombre(r.referencia_id)}
                  </Link>
                ) : nombre(r.referencia_id)}
                {' · '}
                {propia ? 'Lo avisó el mismo jugador (su propia figurita)' : <>Denunció: {nombre(r.reporter_id)}</>}
              </p>

              {figurita && (
                <a href={figurita} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 10 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={figurita} alt="Figurita denunciada" style={{ width: 120, borderRadius: 8, border: '1px solid var(--gold-border)' }} />
                </a>
              )}

              {r.estado === 'pendiente' ? (
                <AccionesReporte id={r.id} usuarioId={r.referencia_id} figuritaUrl={figurita} />
              ) : (
                <p style={{ ...dato, marginTop: 8 }}>
                  {r.resuelto_en ? `Cerrada el ${fechaHora(r.resuelto_en)}` : 'Cerrada'}
                  {r.nota ? `: ${r.nota}` : ''}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
