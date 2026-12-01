// Precios del Plan 10 en pesos (los usa el servidor para cobrar y la web para mostrarlos).
// El anual es 12 meses con 30% de descuento.
export const PRECIOS = { mensual: 2900, anual: 24360 } as const

export type TipoPlan = keyof typeof PRECIOS

export const esTipoPlan = (t: unknown): t is TipoPlan => t === 'mensual' || t === 'anual'

export const AHORRO_ANUAL = PRECIOS.mensual * 12 - PRECIOS.anual
export const DESCUENTO_ANUAL = Math.round((AHORRO_ANUAL / (PRECIOS.mensual * 12)) * 100)

// $24.360: a mano y no con toLocaleString, para que el servidor y el navegador escriban lo mismo
export const pesos = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`

// Plan 10 pagado dentro de la app con la tienda del celular, a través de RevenueCat: Google Play en Android (desde la
// v296 de la app) y el App Store en el iPhone. Se gestiona y se da de baja en la tienda, no acá
export const SUSCRIPCIONES_EN_PLAY = 'https://play.google.com/store/account/subscriptions?package=com.futboleros.app'
export const SUSCRIPCIONES_EN_APPLE = 'https://apps.apple.com/account/subscriptions'

// Los nombres que guarda suscripciones_tienda (los de RevenueCat), como se los muestra
export const nombreTienda = (tienda: string | null) => (tienda === 'APP_STORE' ? 'App Store' : 'Google Play')

// Dónde se da de baja lo pagado en cada tienda: el camino (como frase, «entrá a …», y como nombre), su página de
// suscripciones y el botón que lleva ahí
export const gestionEnTienda = (tienda: string | null) =>
  tienda === 'APP_STORE'
    ? {
        nombre: 'App Store',
        donde: 'en el iPhone entrá a Ajustes → tu nombre → Suscripciones',
        camino: 'en el iPhone, Ajustes → tu nombre → Suscripciones',
        url: SUSCRIPCIONES_EN_APPLE,
        boton: 'GESTIONAR EN EL APP STORE',
      }
    : {
        nombre: 'Google Play',
        donde: 'entrá a Google Play: Pagos y suscripciones → Suscripciones',
        camino: 'en Pagos y suscripciones → Suscripciones',
        url: SUSCRIPCIONES_EN_PLAY,
        boton: 'GESTIONAR EN GOOGLE PLAY',
      }
