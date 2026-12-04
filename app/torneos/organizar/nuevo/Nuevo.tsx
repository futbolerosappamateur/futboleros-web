'use client'

import { useRouter } from 'next/navigation'
import FormTorneo from '../FormTorneo'

// Al crearlo, sigue al panel del torneo (sin dejar el formulario en el historial)
export default function Nuevo() {
  const router = useRouter()
  return <FormTorneo onGuardado={r => router.replace(`/torneos/organizar/${r.id}`)} />
}
