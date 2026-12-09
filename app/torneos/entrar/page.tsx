import Entrar from './Entrar'

// La entrada a Torneos desde la app (Entrar.tsx). Acá solo se lee el tema del link, para que la página salga del
// servidor ya con el fondo del modo en que está la app
export default async function EntrarDesdeLaApp({ searchParams }: { searchParams: Promise<{ tema?: string | string[] }> }) {
  const { tema } = await searchParams
  return <Entrar claro={tema === 'claro'} />
}
