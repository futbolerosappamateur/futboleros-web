// El fixture de un torneo: lo arma la web con los equipos aceptados y lo guarda guardar_fixture_torneo
// (supabase/torneos.sql). Sin imports, para poder probarlo solo con node.

export type PartidoFixture = {
  ronda: number
  orden: number
  local: number | null
  visitante: number | null
  // Eliminación: a qué partido de la ronda siguiente pasa el ganador, y de qué lado
  sigue?: { ronda: number; orden: number; lado: 'local' | 'visitante' }
}

// El sorteo: mezcla sin tocar la lista original
export function mezclar<T>(lista: T[], azar: () => number = Math.random): T[] {
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

// Liga, todos contra todos, por el método del círculo: el primero queda fijo y los demás giran. Con cantidad impar,
// en cada fecha queda uno libre. La localía se va alternando. Ida y vuelta: las mismas fechas otra vez, con la
// localía al revés
export function fixtureLiga(equipos: number[], idaYVuelta: boolean): PartidoFixture[] {
  if (equipos.length < 2) return []
  const lista: (number | null)[] = [...equipos]
  if (lista.length % 2) lista.push(null)
  const n = lista.length
  const ida: PartidoFixture[] = []
  for (let r = 0; r < n - 1; r++) {
    let orden = 1
    for (let i = 0; i < n / 2; i++) {
      const a = lista[i]
      const b = lista[n - 1 - i]
      if (a == null || b == null) continue
      // El fijo alterna por fecha y los demás según el lugar por el que van pasando al girar: a nadie le quedan
      // más de 2 partidos de diferencia entre local y visitante, ni más de 3 seguidos de lo mismo
      const alReves = i === 0 ? r % 2 === 1 : i % 2 === 1
      ida.push({ ronda: r + 1, orden: orden++, local: alReves ? b : a, visitante: alReves ? a : b })
    }
    lista.splice(1, 0, lista.pop() as number | null)
  }
  if (!idaYVuelta) return ida
  const vuelta = ida.map(p => ({ ronda: p.ronda + n - 1, orden: p.orden, local: p.visitante, visitante: p.local }))
  return [...ida, ...vuelta]
}

// El orden de las llaves para que el 1 y el 2 se crucen recién en la final: 8 → 1, 8, 4, 5, 2, 7, 3, 6
function ordenDeLlaves(lugares: number): number[] {
  let orden = [1]
  while (orden.length < lugares) {
    const n = orden.length * 2
    orden = orden.flatMap(s => [s, n + 1 - s])
  }
  return orden
}

// Eliminación directa. Si los equipos no son potencia de 2, los primeros de la lista (la del sorteo) pasan de largo
// la primera ronda y esperan en la segunda. El orden de un partido es su lugar en la ronda: el ganador del lugar m
// va al lugar ⌈m / 2⌉ de la ronda siguiente, de local si m es impar y de visitante si es par
export function fixtureEliminacion(equipos: number[]): PartidoFixture[] {
  const cantidad = equipos.length
  if (cantidad < 2) return []
  let lugares = 2
  while (lugares < cantidad) lugares *= 2
  const rondas = Math.log2(lugares)
  // Quién va en cada lugar de la primera ronda (null: lugar vacío, su rival pasa de largo)
  const llave = ordenDeLlaves(lugares).map(s => (s <= cantidad ? equipos[s - 1] : null))

  const sigue = (ronda: number, m: number): PartidoFixture['sigue'] =>
    ronda < rondas ? { ronda: ronda + 1, orden: Math.ceil(m / 2), lado: m % 2 === 1 ? 'local' : 'visitante' } : undefined

  const partidos: PartidoFixture[] = []
  // Los que pasan de largo ya quedan puestos en la segunda ronda
  const segunda = new Map<number, { local: number | null; visitante: number | null }>()
  for (let m = 1; m <= lugares / 2; m++) {
    const a = llave[(m - 1) * 2]
    const b = llave[(m - 1) * 2 + 1]
    if (a != null && b != null) {
      partidos.push({ ronda: 1, orden: m, local: a, visitante: b, sigue: sigue(1, m) })
    } else if (rondas > 1) {
      const destino = Math.ceil(m / 2)
      const lugar = segunda.get(destino) ?? { local: null, visitante: null }
      if (m % 2 === 1) lugar.local = a ?? b
      else lugar.visitante = a ?? b
      segunda.set(destino, lugar)
    }
  }
  for (let ronda = 2; ronda <= rondas; ronda++) {
    for (let m = 1; m <= lugares / 2 ** ronda; m++) {
      const puestos = ronda === 2 ? segunda.get(m) : undefined
      partidos.push({
        ronda, orden: m,
        local: puestos?.local ?? null,
        visitante: puestos?.visitante ?? null,
        sigue: sigue(ronda, m),
      })
    }
  }
  return partidos
}

// «Final», «Semifinal», «Cuartos de final»… según cuántas rondas faltan
export function nombreDeRonda(ronda: number, rondas: number): string {
  const faltan = rondas - ronda
  if (faltan === 0) return 'Final'
  if (faltan === 1) return 'Semifinal'
  if (faltan === 2) return 'Cuartos de final'
  if (faltan === 3) return 'Octavos de final'
  return `Ronda de ${2 ** (faltan + 1)}`
}

type PartidoConHorario = {
  id: number
  local: number | null
  visitante: number | null
  fecha: string | null
  hora: string | null
  sede: number | null
  cancha: number | null
}

// Los partidos que se pisan: dos en la misma cancha a la misma hora, o un equipo con dos a la misma hora.
// Devuelve, por partido, con cuál se pisa y por qué
export function choquesDeHorario(partidos: PartidoConHorario[]): Map<number, string> {
  const choques = new Map<number, string>()
  const conHorario = partidos.filter(p => p.fecha && p.hora)
  for (let i = 0; i < conHorario.length; i++) {
    for (let j = i + 1; j < conHorario.length; j++) {
      const a = conHorario[i]
      const b = conHorario[j]
      if (a.fecha !== b.fecha || a.hora !== b.hora) continue
      const equipos = [a.local, a.visitante].filter(e => e != null)
      let motivo = ''
      if (a.sede != null && a.sede === b.sede && a.cancha != null && a.cancha === b.cancha) {
        motivo = 'Hay otro partido en la misma cancha a esa hora'
      } else if (equipos.some(e => e === b.local || e === b.visitante)) {
        motivo = 'Uno de los equipos tiene otro partido a esa hora'
      }
      if (!motivo) continue
      if (!choques.has(a.id)) choques.set(a.id, motivo)
      if (!choques.has(b.id)) choques.set(b.id, motivo)
    }
  }
  return choques
}
