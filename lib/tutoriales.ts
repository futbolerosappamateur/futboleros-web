// Los tutoriales para aprender a usar la app (/tutoriales): la lista, en el orden en que se muestran. Lo que dice cada
// uno está en app/tutoriales/contenido.tsx, con el mismo slug: para sumar un tutorial se agrega acá, en su sección, y
// allá su texto (si falta, TypeScript avisa). El índice, su página y el sitemap salen solos.
// Torneos y La Gambeta no tienen tutorial todavía: están detrás de su llave y no los ve todo el mundo.

export const SECCIONES = [
  { id: 'empezar', titulo: 'Para empezar' },
  { id: 'grupos', titulo: 'Tu grupo' },
  { id: 'partidos', titulo: 'Organizar partidos' },
  { id: 'cancha', titulo: 'El día del partido' },
  { id: 'perfil', titulo: 'Tu figurita y tus números' },
  { id: 'cuenta', titulo: 'Tu cuenta' },
] as const

export type SeccionId = (typeof SECCIONES)[number]['id']

// Para quién es cada tutorial: muchas cosas las hace solo el admin del grupo
export const PARA = {
  todos: 'Para todos',
  admin: 'Para el admin del grupo',
  arbitro: 'Para el admin o el árbitro',
  plan10: 'Con Plan 10',
} as const

export type Tutorial = {
  slug: string
  titulo: string
  resumen: string    // la tarjeta del índice y la descripción para los buscadores
  bajada: string     // debajo del título, en su página
  seccion: SeccionId
  para: keyof typeof PARA
}

export const TUTORIALES = [
  // ───────────────────────────── Para empezar ─────────────────────────────
  {
    slug: 'crear-tu-cuenta',
    titulo: 'Creá tu cuenta',
    resumen: 'Bajá la app, registrate con tu mail o con Google y entrá por primera vez.',
    bajada: 'Para que te sumen a un grupo y te convoquen a los partidos necesitás una cuenta. Es gratis, se hace en dos minutos y es la misma para la app y para esta web.',
    seccion: 'empezar',
    para: 'todos',
  },
  {
    slug: 'completar-tu-perfil',
    titulo: 'Completá tu perfil',
    resumen: 'Tu foto, cómo jugás, de qué club sos y quién puede ver tu perfil.',
    bajada: 'El perfil es tu carta de presentación: lo ven tus compañeros de grupo y, si querés, cualquiera que entre a la web. De ahí salen también los datos de tu figurita.',
    seccion: 'empezar',
    para: 'todos',
  },

  // ───────────────────────────── Tu grupo ─────────────────────────────
  {
    slug: 'crear-un-grupo',
    titulo: 'Creá tu grupo e invitá a tus amigos',
    resumen: 'Armá el grupo de tu picado, sumá a los jugadores y decidí si cualquiera puede pedir entrar.',
    bajada: 'El grupo es tu equipo de siempre: los de los martes, los del trabajo, los del barrio. Quien lo crea es el admin, que es quien invita a los jugadores y arma los partidos.',
    seccion: 'grupos',
    para: 'todos',
  },
  {
    slug: 'sumarte-a-un-grupo',
    titulo: 'Sumate a un grupo',
    resumen: 'Aceptá una invitación o buscá un grupo con la convocatoria abierta y pedí entrar.',
    bajada: 'Para que te convoquen a los partidos tenés que estar en un grupo. Hay dos caminos: que el admin te invite o que pidas vos la entrada.',
    seccion: 'grupos',
    para: 'todos',
  },

  // ───────────────────────────── Organizar partidos ─────────────────────────────
  {
    slug: 'crear-un-partido',
    titulo: 'Creá un partido',
    resumen: 'Un partido suelto, para un día y una hora: elegís la cancha, la modalidad y a quiénes convocás.',
    bajada: 'Un partido individual se juega una sola vez, en la fecha que elijas. Si tu grupo juega siempre el mismo día, te conviene un partido programado.',
    seccion: 'partidos',
    para: 'admin',
  },
  {
    slug: 'crear-un-partido-programado',
    titulo: 'Creá un partido programado',
    resumen: 'El partido de todas las semanas: lo armás una vez y la app convoca sola para cada fecha.',
    bajada: 'Si tu grupo juega siempre el mismo día, no hace falta crear un partido cada vez. Un partido programado se repite solo: tres días antes de cada fecha, la app les avisa a los convocados y junta las confirmaciones.',
    seccion: 'partidos',
    para: 'admin',
  },
  {
    slug: 'confirmar-asistencia',
    titulo: 'Confirmá si vas al partido',
    resumen: 'Te convocaron: cómo avisar si vas o no, y dónde ver quiénes confirmaron y en qué equipo jugás.',
    bajada: 'Cuando el admin arma un partido y te convoca, te llega un aviso. Con un toque le decís al grupo si puede contar con vos.',
    seccion: 'partidos',
    para: 'todos',
  },
  {
    slug: 'sumar-invitados',
    titulo: 'Sumá invitados a un partido',
    resumen: 'Faltan jugadores: completá el partido con gente de afuera del grupo, tenga o no la app.',
    bajada: 'Un invitado juega ese partido sin ser parte del grupo. Puede ser alguien sin la app, al que solo le ponés el nombre, o un jugador de Futboleros, al que le llega la invitación.',
    seccion: 'partidos',
    para: 'admin',
  },
  {
    slug: 'suspender-un-partido',
    titulo: 'Suspendé un partido',
    resumen: 'Llueve, no hay cancha o no se llegó con la gente: cómo avisarles a todos de una vez.',
    bajada: 'Si el partido no se juega, suspendelo desde la app: todos los convocados reciben el aviso con el motivo y el partido queda registrado como suspendido.',
    seccion: 'partidos',
    para: 'admin',
  },

  // ───────────────────────────── El día del partido ─────────────────────────────
  {
    slug: 'armar-los-equipos',
    titulo: 'Armá los equipos',
    resumen: 'Con el cupo completo, dejá que la app arme un partido parejo o repartí vos a los jugadores.',
    bajada: 'Cuando confirmaron todos los que hacen falta, el admin arma los dos equipos, Claro y Oscuro. La app los puede emparejar sola con el rating de cada jugador.',
    seccion: 'cancha',
    para: 'admin',
  },
  {
    slug: 'partido-en-vivo',
    titulo: 'El partido en vivo',
    resumen: 'Arrancá el reloj y cargá los goles, las asistencias, las tarjetas y los cambios mientras se juega.',
    bajada: 'Durante el partido, una sola persona lleva el marcador en la app: el árbitro que eligió el admin o el admin mismo. El resto lo sigue en vivo desde su celular.',
    seccion: 'cancha',
    para: 'arbitro',
  },
  {
    slug: 'cerrar-el-partido',
    titulo: 'Cerrá el partido: puntajes y premios',
    resumen: 'Después del pitido final, puntuá a los jugadores y entregá La figura, El tronco y El leñador.',
    bajada: 'El cierre es lo que convierte el partido en estadísticas: el resultado, los goles, el rating de cada jugador y los premios. Lo hace quien manejó el partido en vivo.',
    seccion: 'cancha',
    para: 'arbitro',
  },

  // ───────────────────────────── Tu figurita y tus números ─────────────────────────────
  {
    slug: 'tu-figurita',
    titulo: 'Hacé tu figurita',
    resumen: 'Una selfie, una pose y la IA te convierte en figurita, con la camiseta de tu club. Una por mes, con Plan 10.',
    bajada: 'La figurita es tu tarjeta de jugador: la arma una inteligencia artificial a partir de una foto tuya, con los colores de tu club y tus datos. Se ve en tu perfil, en la app y en la web.',
    seccion: 'perfil',
    para: 'plan10',
  },
  {
    slug: 'estadisticas',
    titulo: 'Tus estadísticas y tu rating',
    resumen: 'Partidos, goles, asistencias, premios y tu rating: de dónde sale cada número y dónde verlo.',
    bajada: 'Cada partido que se cierra en la app suma a tus números. No hay que cargar nada: salen de lo que se anotó durante el partido y de los puntajes del cierre.',
    seccion: 'perfil',
    para: 'todos',
  },
  {
    slug: 'contactos-y-chat',
    titulo: 'Seguí jugadores y chateá',
    resumen: 'Encontrá a otros jugadores, seguilos y escribiles por mensaje privado.',
    bajada: 'Tus contactos son tus compañeros de grupo y los jugadores que seguís. Con ellos podés chatear, y son los primeros que aparecen cuando armás un grupo nuevo.',
    seccion: 'perfil',
    para: 'todos',
  },
  {
    slug: 'testimonios',
    titulo: 'Escribí y aprobá testimonios',
    resumen: 'Contá cómo juega un compañero y decidí cuáles de los que te escriben se ven en tu perfil.',
    bajada: 'Un testimonio es lo que un compañero dice de vos como jugador. Se ve en tu perfil, pero solo después de que vos lo aprobás.',
    seccion: 'perfil',
    para: 'plan10',
  },

  // ───────────────────────────── Tu cuenta ─────────────────────────────
  {
    slug: 'plan-10',
    titulo: 'Plan 10: qué suma y cómo se activa',
    resumen: 'La figurita mensual, los testimonios y la app sin anuncios: cómo contratarlo y cómo darlo de baja.',
    bajada: 'Futboleros es gratis: armar grupos, organizar partidos y llevar las estadísticas no cuesta nada. El Plan 10 es la suscripción que suma los extras.',
    seccion: 'cuenta',
    para: 'todos',
  },
  {
    slug: 'tu-cuenta',
    titulo: 'Ajustes, avisos y tu cuenta',
    resumen: 'El modo día, las notificaciones, cambiar la contraseña, cerrar sesión y eliminar la cuenta.',
    bajada: 'Lo que no es de un grupo ni de un partido está en el menú ☰, arriba a la izquierda del inicio.',
    seccion: 'cuenta',
    para: 'todos',
  },
] as const satisfies readonly Tutorial[]

export type SlugTutorial = (typeof TUTORIALES)[number]['slug']
