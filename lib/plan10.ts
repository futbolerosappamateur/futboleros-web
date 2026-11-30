// Precios del Plan 10 en pesos (los usa el servidor para cobrar y la web para mostrarlos).
// El anual es 12 meses con 30% de descuento.
export const PRECIOS = { mensual: 2900, anual: 24360 } as const

export type TipoPlan = keyof typeof PRECIOS

export const esTipoPlan = (t: unknown): t is TipoPlan => t === 'mensual' || t === 'anual'

export const AHORRO_ANUAL = PRECIOS.mensual * 12 - PRECIOS.anual
export const DESCUENTO_ANUAL = Math.round((AHORRO_ANUAL / (PRECIOS.mensual * 12)) * 100)

// $24.360: a mano y no con toLocaleString, para que el servidor y el navegador escriban lo mismo
export const pesos = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`

// Plan 10 pagado dentro de la app de Android con Google Play (a través de RevenueCat, desde la v296 de la app):
// se gestiona y se da de baja en Google Play, no acá
export const SUSCRIPCIONES_EN_PLAY = 'https://play.google.com/store/account/subscriptions?package=com.futboleros.app'

// Los nombres que guarda suscripciones_tienda (los de RevenueCat), como se los muestra
export const nombreTienda = (tienda: string | null) => (tienda === 'APP_STORE' ? 'App Store' : 'Google Play')
