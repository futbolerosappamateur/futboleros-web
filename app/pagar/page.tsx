import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import Header from '../components/Header'
import Footer from '../components/Footer'
import BackLink from '../components/BackLink'
import { createServiceClient } from '@/lib/supabase/service'
import { esTipoPlan, nombreTienda, SUSCRIPCIONES_EN_PLAY } from '@/lib/plan10'
import { pagadorDe, suscripcionDeTienda } from '@/lib/plan10-servidor'
import PagarForm from './PagarForm'
import base from '../plan10/plan10.module.css'
import styles from './pagar.module.css'

export const metadata: Metadata = {
  title: 'Pagar Plan 10',
  robots: { index: false },
}

// Se entra desde /plan10 (con la sesión de la web) o desde la app, con ?c= (código de un solo uso)
export default async function Pagar({ searchParams }: { searchParams: Promise<{ c?: string; tipo?: string }> }) {
  const { c, tipo } = await searchParams
  const pagador = await pagadorDe(c)
  if (!pagador && !c) redirect(`/login?next=${encodeURIComponent(`/pagar${esTipoPlan(tipo) ? `?tipo=${tipo}` : ''}`)}`)

  let contenido: React.ReactNode
  let titulo = 'ACTIVÁ TU PLAN 10'
  let subtitulo = ''
  let pagaEnTienda = false

  // La fecha se escribe acá y no en el navegador, para que no cambie con la zona horaria
  const fecha = (valor: string | null | undefined) => valor
    ? new Date(valor).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' })
    : null

  if (!pagador) {
    subtitulo = 'Este link de pago venció. Volvé a la app y tocá el plan otra vez, o entrá a la web con tu cuenta.'
    contenido = null
  } else {
    // Con service role: las tablas de pagos no tienen políticas y el código de la app no es una sesión
    const service = createServiceClient()
    const [{ data: perfil }, { data: suscripcion }, tienda] = await Promise.all([
      service.from('perfiles').select('nombre, es_pro, plan_vence').eq('id', pagador.id).maybeSingle(),
      service.from('suscripciones_plan10').select('estado').eq('usuario_id', pagador.id).maybeSingle(),
      suscripcionDeTienda(pagador.id),
    ])
    const debitoActivo = suscripcion?.estado === 'authorized'
    const esPro = !!perfil?.es_pro
    const vence = fecha(perfil?.plan_vence)

    if (esPro || debitoActivo || tienda) titulo = 'TU PLAN 10'
    subtitulo = `Cuenta: ${perfil?.nombre?.trim() || pagador.email || ''}`

    if (tienda) {
      // Pagado dentro de la app con Google Play: acá no se cobra ni se da de baja, se hace en la tienda
      pagaEnTienda = true
      const nombre = nombreTienda(tienda.tienda)
      const venceTienda = fecha(tienda.vence)
      contenido = (
        <div className={styles.panel}>
          <p className={styles.estado}>
            Tu Plan 10 se paga por <strong>{nombre}</strong>
            {venceTienda && (tienda.renueva
              ? <> y se renueva el <strong>{venceTienda}</strong></>
              : <> y sigue hasta el <strong>{venceTienda}</strong>, sin renovarse</>)}
            .
          </p>
          <p className={styles.hint}>
            Para darlo de baja o cambiar el medio de pago, entrá a {nombre}: Pagos y suscripciones → Suscripciones.
          </p>
          {tienda.tienda !== 'APP_STORE' && (
            <a href={SUSCRIPCIONES_EN_PLAY} className={`${styles.pagarBtn} ${styles.tiendaBtn}`} target="_blank" rel="noopener noreferrer">
              GESTIONAR EN GOOGLE PLAY
            </a>
          )}
        </div>
      )
    } else {
      contenido = (
        <PagarForm
          codigo={c ?? null}
          tipoInicial={esTipoPlan(tipo) ? tipo : 'mensual'}
          email={pagador.email}
          debitoActivo={debitoActivo}
          esPro={esPro}
          vence={vence}
        />
      )
    }
  }

  return (
    <>
      <Header darkLinks />
      <main className={base.page}>
        <div className={base.inner}>
          <BackLink href="/plan10" className={base.back}>Plan 10</BackLink>

          <div className={base.hero}>
            <span className={base.badge}>PLAN 10</span>
            <h1 className={base.title}>{titulo}</h1>
            {subtitulo && <p className={base.subtitle}>{subtitulo}</p>}
          </div>

          {contenido}

          <p className={base.planNote}>
            {pagaEnTienda ? '' : 'El pago es procesado de forma segura por Mercado Pago. '}¿Tenés dudas?{' '}
            <Link href="/contacto">Escribinos</Link>.
          </p>
        </div>
      </main>
      <Footer />
    </>
  )
}
