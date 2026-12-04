import { cookies } from 'next/headers'
import { COOKIE_APP } from '@/lib/torneos'

export type ModoApp = { enApp: boolean; tema: 'oscuro' | 'claro' }

// Si la página se está viendo dentro de la app (la cookie la deja /torneos/entrar) y con qué tema
export async function modoApp(): Promise<ModoApp> {
  const valor = (await cookies()).get(COOKIE_APP)?.value
  return { enApp: valor === 'oscuro' || valor === 'claro', tema: valor === 'claro' ? 'claro' : 'oscuro' }
}
