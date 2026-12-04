import Link from 'next/link'
import { URL_GOOGLE_PLAY } from '@/lib/sitio'
import type { SlugTutorial } from '@/lib/tutoriales'
import { Aviso, B, Problemas } from './piezas'

// Lo que dice cada tutorial, por slug (la lista está en lib/tutoriales.ts).
//
// Los nombres de los botones, las pestañas y los campos van dentro de <B>, escritos como se leen en la app
// (futboleros/screens/*.js y App.js). Si en la app cambia un texto o un recorrido, se cambia acá.

// Link a otro tutorial
const T = (slug: SlugTutorial, texto: string) => <Link href={`/tutoriales/${slug}`}>{texto}</Link>

export const CONTENIDO: Record<SlugTutorial, React.ReactNode> = {
  'crear-tu-cuenta': (
    <>
      <h2>Antes de empezar</h2>
      <p>
        Bajá Futboleros desde <a href={URL_GOOGLE_PLAY} target="_blank" rel="noopener noreferrer">Google Play</a>.
        Si preferís, la cuenta también se puede crear desde esta web, en <Link href="/registro">Registrarse</Link>.
      </p>

      <h2>Con tu mail</h2>
      <ol>
        <li>Abrí la app y, abajo de todo en la pantalla de ingreso, tocá <B>¿No tenés cuenta? Creá la tuya</B>.</li>
        <li>Completá <B>Nombre y apellido</B>, <B>Email</B> y una <B>Contraseña</B> de 6 caracteres o más.</li>
        <li>
          En <B>¿Cuándo naciste?</B> poné tu fecha de nacimiento con el formato DD/MM/AAAA, por ejemplo 15/06/1990.
          Futboleros es para mayores de 13 años.
        </li>
        <li>Elegí <B>Tu perfil de juego</B>: Goleador, Armador, Todoterreno, Defensor o Arquero.</li>
        <li>Aceptá los Términos y Condiciones y la Política de Privacidad, y tocá <B>CREAR CUENTA</B>.</li>
        <li>
          Aparece <B>REVISÁ TU EMAIL</B>: te mandamos un link de confirmación. Abrí ese mail y tocá el link para
          activar la cuenta.
        </li>
        <li>Volvé a la app, tocá <B>VOLVER AL LOGIN</B> e ingresá con tu mail y tu contraseña.</li>
      </ol>

      <h2>Con Google</h2>
      <ol>
        <li>En la pantalla de ingreso tocá <B>INGRESAR CON GOOGLE</B> y elegí tu cuenta de Google.</li>
        <li>
          La primera vez aparece <B>UN PASO MÁS</B>: poné tu fecha de nacimiento, aceptá los Términos y la Política
          de Privacidad y tocá <B>CONTINUAR</B>.
        </li>
      </ol>
      <Aviso>
        <p>Con Google no hay contraseña que recordar: entrás siempre con el mismo botón.</p>
      </Aviso>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['No me llega el mail de confirmación', <>Revisá la carpeta de spam o de correo no deseado. Si pasaron unos minutos y no está, escribinos desde <Link href="/contacto">Contacto</Link>.</>],
        ['Me dice que ya existe una cuenta con ese email', <>Ya te registraste antes con ese mail. Volvé al ingreso y entrá con tu mail y tu contraseña (no con el botón de Google). Si no te acordás la contraseña, mirá el punto que sigue.</>],
        ['Me olvidé la contraseña', <>En la pantalla de ingreso escribí tu mail en <B>Usuario</B> y después tocá <B>¿Olvidaste tu contraseña?</B>. Te llega un mail con un link para poner una nueva; si no lo ves, fijate en el spam.</>],
      ]} />
    </>
  ),

  'completar-tu-perfil': (
    <>
      <h2>Dónde se edita</h2>
      <ol>
        <li>En la barra de abajo tocá <B>PERFIL</B>. También podés entrar desde el menú ☰, en <B>Mi perfil</B>.</li>
        <li>Tocá <B>EDITAR PERFIL</B>.</li>
        <li>Completá lo que quieras y tocá <B>Guardar perfil</B>, al final de la pantalla.</li>
      </ol>
      <p>
        También lo podés editar desde esta web: ingresá con tu cuenta y entrá a{' '}
        <Link href="/editar-perfil">Editar perfil</Link>.
      </p>

      <h2>Qué conviene completar</h2>
      <ul>
        <li><B>Tu foto</B>: con <B>Subir foto de perfil</B> elegís una imagen de tu galería (JPG o PNG, de hasta 5 MB).</li>
        <li>
          <B>Datos personales</B>: tu nombre, tu apodo en <B>¿Cómo te dicen?</B>, tu fecha de nacimiento, tu altura y
          tu género.
        </li>
        <li>
          <B>Nombre de usuario (@)</B>: es el que queda en la dirección de tu perfil en la web. Lleva letras
          minúsculas, números y guion bajo, de 3 a 30 caracteres.
        </li>
        <li><B>¿De quién sos hincha?</B>: escribí tu club en <B>Buscá tu equipo...</B> y elegilo de la lista.</li>
        <li>
          <B>Tu juego</B>: en <B>¿Cómo jugás?</B> elegí tu estilo (Pichero, Morfón, Mágico, Todoterreno y otros) y
          en <B>Tu sello</B>, hasta 3 características que te definan.
        </li>
        <li><B>Tus redes</B>: poné tu usuario de Instagram, Facebook, TikTok, X o YouTube y aparecen en tu perfil.</li>
      </ul>
      <Aviso>
        <p>
          Los campos con asterisco (*) son obligatorios. Para hacer {T('tu-figurita', 'tu figurita')} tenés que
          tener cargados el nombre, el género, la altura y cómo jugás.
        </p>
      </Aviso>

      <h2>Quién ve tu perfil</h2>
      <p>En <B>Privacidad</B> está el interruptor <B>Perfil público en la web</B>:</p>
      <ul>
        <li><strong>Prendido</strong>: cualquiera puede ver tu perfil en futboleros.com.ar, aunque no tenga cuenta.</li>
        <li><strong>Apagado</strong>: solo lo ven los jugadores registrados.</li>
      </ul>
      <p>Los perfiles de los menores de 18 años solo los ven los jugadores registrados.</p>

      <h2>Datos para sorteos</h2>
      <p>
        Los talles, el nombre y el número de la camiseta y el domicilio son opcionales: solo los ve el equipo de
        Futboleros si ganás un premio.
      </p>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['Me dice «Username ocupado»', <>Ese nombre de usuario ya lo tiene otro jugador: probá con otro.</>],
        ['No encuentro mi club', <>Probá con el nombre más corto del club (por ejemplo, «Racing»). Si no aparece, avisanos desde <Link href="/contacto">Contacto</Link>.</>],
      ]} />
    </>
  ),

  'crear-un-grupo': (
    <>
      <h2>Creá el grupo</h2>
      <ol>
        <li>En la barra de abajo tocá <B>GRUPOS</B>.</li>
        <li>Tocá <B>+ Crear grupo</B>.</li>
        <li>Poné el <B>Nombre del grupo</B> y, si querés, una <B>Descripción</B>.</li>
        <li>Tocá <B>Crear grupo</B>. Ya aparece en <B>Mis grupos</B>, y vos sos el admin.</li>
      </ol>

      <h2>Invitá a los jugadores</h2>
      <p>Cada jugador necesita {T('crear-tu-cuenta', 'su cuenta de Futboleros')}. Con eso:</p>
      <ol>
        <li>En <B>Mis grupos</B>, tocá <B>Administrar</B> en tu grupo.</li>
        <li>Andá a la pestaña <B>Jugadores</B> y tocá <B>Invitar a un amigo</B>.</li>
        <li>
          Se abre la lista de tus contactos: tus compañeros de otros grupos, los que seguís y los que te siguen. Si
          el que buscás no está, escribí al menos 3 letras de su nombre en <B>Buscar por nombre...</B> y aparece
          en <B>Otros jugadores</B>.
        </li>
        <li>Tocá <B>Invitar</B> al lado de cada uno. Podés invitar a varios sin cerrar la lista.</li>
      </ol>
      <p>
        A cada invitado le llega un aviso. Mientras no responde, lo ves abajo de la lista, en{' '}
        <B>Invitaciones pendientes</B>; con la ✕ cancelás la invitación.
      </p>

      <h2>Convocatoria abierta o cerrada</h2>
      <p>Arriba, en el panel del grupo, está el interruptor <B>Convocatoria</B>:</p>
      <ul>
        <li>
          <B>Abierta</B>: cualquier jugador que encuentre el grupo puede pedir entrar. Los pedidos te llegan a la
          pestaña <B>Info</B>, en <B>Solicitudes pendientes</B>: con ✓ lo aceptás y con ✕ lo rechazás.
        </li>
        <li><B>Cerrada — solo por invitación</B>: nadie puede pedir entrar; solo entra quien vos invitás.</li>
      </ul>

      <h2>Editá el grupo</h2>
      <p>
        En la pestaña <B>Info</B>, tocá <B>Editar información del grupo</B> para cambiar la foto, el nombre, la
        descripción y el fondo de la página del grupo en la web.
      </p>

      <h2>Sacar o bloquear a un jugador</h2>
      <p>En la pestaña <B>Jugadores</B>, cada jugador tiene dos tarjetas a la derecha:</p>
      <ul>
        <li>La primera es <B>Sacar del grupo</B>: queda afuera, pero puede volver a pedir entrar.</li>
        <li>
          La roja es <B>Bloquear jugador</B>: no puede volver a pedir entrar. Lo desbloqueás desde{' '}
          <B>Bloqueados</B>, abajo de la lista.
        </li>
      </ul>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['No encuentro a mi amigo para invitarlo', <>Tiene que tener cuenta en Futboleros. Buscalo con el nombre con el que se registró, con 3 letras o más.</>],
        ['Lo invité y dice que no le llegó nada', <>La invitación le aparece en la campanita del inicio y en <B>GRUPOS</B>, en <B>Invitaciones pendientes</B>. Pedile que la busque ahí.</>],
        ['Ya no usamos más el grupo', <>En <B>Editar información del grupo</B> está <B>Apagar grupo</B>: queda inactivo y deja de aparecer en las búsquedas. Lo podés reactivar cuando quieras desde <B>Mis grupos</B>.</>],
      ]} />
    </>
  ),

  'sumarte-a-un-grupo': (
    <>
      <h2>Si te invitaron</h2>
      <ol>
        <li>Te llega el aviso «Invitación a grupo». En la barra de abajo tocá <B>GRUPOS</B>.</li>
        <li>En <B>Invitaciones pendientes</B> vas a ver el grupo: tocá <B>✓ Aceptar</B> (o <B>✕ Rechazar</B>).</li>
      </ol>

      <h2>Si querés pedir entrar</h2>
      <ol>
        <li>En <B>GRUPOS</B>, tocá la pestaña <B>Buscar</B>.</li>
        <li>Escribí el nombre en <B>Buscar grupos...</B> o mirá la lista de <B>Grupos con convocatoria abierta</B>.</li>
        <li>Tocá <B>Solicitar unirme</B>. El botón pasa a <B>Solicitud enviada</B>.</li>
        <li>Cuando el admin te acepta, el grupo aparece en <B>Mis grupos</B>.</li>
      </ol>
      <Aviso>
        <p>Si el grupo dice «Convocatoria cerrada», no se puede pedir la entrada: solo entra quien el admin invita.</p>
      </Aviso>

      <h2>Qué hay adentro del grupo</h2>
      <p>En <B>Mis grupos</B>, tocá <B>Ver grupo</B>:</p>
      <ul>
        <li>
          <B>Info</B>: los líderes del grupo —<B>EL DIEGO</B> (mejor promedio), <B>EL BATI</B> (goleador) y{' '}
          <B>ROMÁN</B> (asistidor)— y los datos del grupo.
        </li>
        <li>
          <B>Jugadores</B>: la tabla del grupo. La ordenás por <B>Rating</B>, <B>Goles</B>, <B>Asistencias</B>,{' '}
          <B>Partidos</B> o <B>Árbitro</B>, y tocando a un jugador ves su perfil.
        </li>
        <li><B>Partidos</B>: los programados, los individuales y los archivados.</li>
      </ul>

      <h2>La pestaña Invitado</h2>
      <p>
        Si el admin de otro grupo te suma como invitado a un partido, lo ves en <B>GRUPOS</B>, en la pestaña{' '}
        <B>Invitado</B>, sin ser parte de ese grupo.
      </p>

      <h2>Salir de un grupo</h2>
      <p>Entrá al grupo y, en la pestaña <B>Info</B>, tocá <B>Salir del grupo</B>. Al admin le llega el aviso.</p>
    </>
  ),

  'crear-un-partido': (
    <>
      <h2>Armá el partido</h2>
      <ol>
        <li>En <B>GRUPOS</B>, tocá <B>Administrar</B> en tu grupo y andá a la pestaña <B>Partidos</B>.</li>
        <li>Tocá <B>+ Nuevo</B>. Se abre el formulario <B>Nuevo picado</B>.</li>
        <li>
          Elegí la <B>Modalidad</B>: 5, 6, 7, 8 u 11. Abajo te dice cuántos jugadores hacen falta (en fútbol 5,
          10 jugadores).
        </li>
        <li>En <B>Lugar</B> poné la cancha.</li>
        <li>Dejá apagado <B>Partido programado</B>.</li>
        <li>Completá la <B>Fecha</B> (DD/MM/AAAA) y la <B>Hora</B> (HH:MM): las barras y los dos puntos se ponen solos.</li>
        <li>Elegí a los convocados, como se explica acá abajo, y tocá <B>Crear partido</B>.</li>
      </ol>
      <p>A cada convocado le llega el aviso «Fuiste convocado», para que {T('confirmar-asistencia', 'confirme si va')}.</p>

      <h2>A quiénes convocás</h2>
      <p>Al final del formulario está la lista de los jugadores del grupo, cada uno con su rating:</p>
      <ul>
        <li><strong>Con un toque</strong> queda convocado, con el tilde verde.</li>
        <li>
          Cuando ya elegiste a todos los que entran, los que toques después quedan como{' '}
          <strong>reemplazos</strong>, en azul y numerados: si un convocado avisa que no puede ir, la app convoca
          sola al primero de esa fila.
        </li>
        <li>Si tocás a un convocado, pasa a la fila de reemplazos; si tocás a un reemplazo, queda afuera.</li>
      </ul>

      <h2>Con cambios o sin cambios</h2>
      <ul>
        <li><strong>Sin cambios</strong>: juegan los justos, por ejemplo 10 en fútbol 5.</li>
        <li>
          <B>Con cambios</B>: convocás a más jugadores que los que entran en la cancha. Los que no arrancan quedan
          en el banco y entran con un cambio durante el partido.
        </li>
      </ul>

      <h2>Si no llegás con los jugadores del grupo</h2>
      <p>
        Tocá <B>Con invitados</B>: los lugares que falten se completan con invitados, a los que después les ponés
        el nombre. Está explicado en {T('sumar-invitados', 'Sumá invitados a un partido')}.
      </p>

      <h2>Después de crearlo</h2>
      <p>
        El partido queda en la pestaña <B>Partidos</B>, en <B>Individuales</B>. Desde ahí lo abrís para ver quién
        confirmó, {T('armar-los-equipos', 'armar los equipos')} o {T('suspender-un-partido', 'suspenderlo')}.
      </p>
      <p>
        Cuando un partido terminó o se suspendió, con el botón naranja lo mandás a <B>Archivados</B>, que están
        abajo de la lista, ordenados por año.
      </p>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['Me dice «Faltan jugadores»', <>Sin cambios, tenés que convocar justo a los que entran (10 en fútbol 5), o prender <B>Con invitados</B> para completar con invitados.</>],
        ['Me dice «Pocos convocados»', <>Con cambios, tenés que convocar por lo menos a los que entran en la cancha.</>],
        ['No veo el botón «+ Nuevo»', <>Los partidos los crea el admin del grupo. Si no sos el admin, pedile a quien lo sea que arme el partido.</>],
      ]} />
    </>
  ),

  'crear-un-partido-programado': (
    <>
      <h2>Armá el programado</h2>
      <ol>
        <li>En <B>GRUPOS</B>, tocá <B>Administrar</B> en tu grupo y andá a la pestaña <B>Partidos</B>.</li>
        <li>Tocá <B>+ Nuevo</B>.</li>
        <li>Elegí la <B>Modalidad</B> y poné el <B>Lugar</B>.</li>
        <li>Prendé <B>Partido programado</B>, el que dice «Se repite periódicamente».</li>
        <li>Elegí el <B>Día de la semana</B> y la <B>Frecuencia</B>: Semanal, Quincenal o Mensual.</li>
        <li>
          Poné un <B>Nombre del partido</B> para reconocerlo, de hasta 30 letras. Por ejemplo, «Los martes en Los
          Pinos».
        </li>
        <li>Completá la <B>Hora</B> (HH:MM).</li>
        <li>
          Elegí a los convocados: con un toque quedan convocados y, cuando el cupo se llena, los que toques después
          quedan en azul como reemplazos, en ese orden.
        </li>
        <li>Tocá <B>Crear partido</B>. Vas a ver, por ejemplo, «¡Partido creado! Todos los Martes — Semanal».</li>
      </ol>

      <h2>Con cambios: cuántos suplentes</h2>
      <p>
        Si prendés <B>Con cambios</B>, aparece <B>Suplentes por partido</B>. En fútbol 5 con 2 suplentes, la
        convocatoria es de 12: 10 titulares y 2 suplentes. Los que toques después de esos 12 quedan como reemplazos.
      </p>

      <h2>Cómo funciona cada fecha</h2>
      <ol>
        <li>
          <strong>Tres días antes, a las 9 de la mañana</strong>, la app les manda la convocatoria a los jugadores.
          Si creás el programado con menos de tres días para la primera fecha, la manda en el momento.
        </li>
        <li>Cada jugador {T('confirmar-asistencia', 'confirma si va')}.</li>
        <li>
          Si alguno no puede, la app convoca sola al primer reemplazo de la fila y te avisa. Si la fila se terminó,
          convoca a otro jugador del grupo; si no queda nadie, te llega «Sin reemplazos disponibles».
        </li>
        <li>
          Con el cupo completo, {T('armar-los-equipos', 'armás los equipos')} y{' '}
          {T('partido-en-vivo', 'se juega el partido')}.
        </li>
        <li>
          Cuando el partido se cierra, el programado pasa solo a la fecha siguiente. A esa fecha vuelven convocados
          los que jugaron, y el resto del grupo queda en la fila de reemplazos.
        </li>
      </ol>

      <h2>Pausar, editar o eliminar</h2>
      <p>
        En la pestaña <B>Partidos</B>, en <B>Programados</B>, cada partido tiene tres botones arriba a la derecha:
      </p>
      <ul>
        <li>
          <strong>Pausa</strong>: mientras está <B>Pausado</B> no sale ninguna convocatoria. Con el mismo botón lo
          reanudás; si la fecha ya pasó, sigue con la próxima.
        </li>
        <li>
          <strong>El engranaje</strong> abre <B>Editar partido programado</B>: nombre, cancha, día, hora,
          frecuencia, modalidad y cambios. Con <B>Cambiar convocatoria</B> elegís de nuevo a los convocados. Los
          cambios valen desde el próximo partido.
        </li>
        <li>
          <strong>El rojo</strong> es <B>Eliminar partido programado</B>. Los partidos que ya se jugaron quedan en{' '}
          <B>Archivados</B>.
        </li>
      </ul>
      <p>
        Tocando el nombre del programado se despliegan sus fechas: la próxima, en <B>Pendiente</B>, y las
        anteriores con su estado.
      </p>

      <h2>Si una fecha no se juega</h2>
      <ul>
        <li>
          Si sabés que no se juega, {T('suspender-un-partido', 'suspendé el partido')}: se suspende solo esa fecha y
          el programado sigue con la siguiente.
        </li>
        <li>
          Si 6 horas después del horario la convocatoria no llegó al cupo y el partido no se jugó, esa fecha se
          suspende sola.
        </li>
        <li>
          Si el partido se jugó pero nadie lo arrancó o lo cerró en la app, a las 12 horas les llega un aviso al
          admin y al árbitro; a las 24, el programado sigue solo con la fecha siguiente.
        </li>
      </ul>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['Lo creé y a los jugadores no les llegó nada', <>Es lo esperado si faltan más de tres días: la convocatoria sale tres días antes de la fecha, a las 9 de la mañana.</>],
        ['Un jugador no recibe las convocatorias', <>Fijate que esté entre los convocados o en la fila de reemplazos, con <B>Cambiar convocatoria</B>. Y pedile que tenga las notificaciones de la app permitidas en su celular.</>],
        ['Nos vamos de vacaciones', <>Pausá el programado y reanudalo cuando vuelvan: no hace falta eliminarlo.</>],
      ]} />
    </>
  ),

  'confirmar-asistencia': (
    <>
      <h2>Respondé la convocatoria</h2>
      <ol>
        <li>
          Tocá el aviso «Fuiste convocado». Si lo cerraste, lo encontrás en la campanita, arriba a la derecha del{' '}
          <B>INICIO</B>.
        </li>
        <li>Se abre el partido, con la pregunta <B>¿Podés ir al partido?</B></li>
        <li>Tocá <B>Confirmo</B> o <B>No puedo</B>.</li>
      </ol>
      <Aviso>
        <p>
          Pensalo antes de tocar <B>No puedo</B>: no se puede deshacer, porque en ese momento la app convoca a un
          reemplazo. Si confirmaste y después no podés ir, tocá <B>Cambiar respuesta</B>.
        </p>
      </Aviso>

      <h2>Dónde encontrás el partido</h2>
      <ul>
        <li>En el <B>INICIO</B>, el bloque del próximo partido muestra cuánto falta. Tocalo para abrirlo.</li>
        <li>En <B>GRUPOS</B>, entrá al grupo y andá a la pestaña <B>Partidos</B>.</li>
      </ul>

      <h2>Cómo leer la convocatoria</h2>
      <p>
        En <B>Convocatoria</B> ves cuántos confirmaron sobre el total y cuántos faltan. Cada jugador aparece con un
        color:
      </p>
      <ul>
        <li><strong>Verde</strong>: confirmó.</li>
        <li><strong>Celeste</strong>: entró como reemplazo y confirmó.</li>
        <li><strong>Rojo</strong>: no puede ir.</li>
        <li><strong>Sin color</strong>: todavía no respondió.</li>
        <li><strong>Violeta</strong>: es un invitado que todavía no confirmó.</li>
        <li><strong>Azul, con número</strong>: está en la fila de reemplazos. El 1 es el próximo en entrar.</li>
      </ul>

      <h2>Cuando se completa el cupo</h2>
      <p>
        Vas a ver «Cupo completo: el admin está definiendo los equipos». Cuando los arma, te llega «Equipos
        definidos» con el equipo que te tocó, <B>Claro</B> u <B>Oscuro</B>. Si quedaste en el banco, el aviso dice
        «Quedaste como suplente».
      </p>

      <h2>Recordatorios</h2>
      <p>
        La app te manda un recordatorio el día anterior y otro dos horas antes del partido. Y si ese día no jugás
        o estás en el banco, con <B>Ver partido en curso</B> seguís el resultado en vivo.
      </p>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['No me llegan los avisos', <>Fijate que la app tenga permitidas las notificaciones en los ajustes de tu celular. Igual, todos los avisos quedan en la campanita del <B>INICIO</B>.</>],
        ['Toqué «No puedo» sin querer', <>Avisale al admin del grupo: te puede volver a sumar al partido.</>],
        ['Juego todas las semanas y todavía no me llegó la convocatoria', <>En los partidos programados la convocatoria sale tres días antes de la fecha, a las 9 de la mañana.</>],
      ]} />
    </>
  ),

  'sumar-invitados': (
    <>
      <h2>Al crear el partido</h2>
      <p>
        En un partido individual, si no llegás al cupo con los jugadores del grupo, tocá <B>Con invitados</B> antes
        de crearlo: los lugares que falten quedan como «Invitado 1», «Invitado 2» y así.
      </p>

      <h2>Ponele nombre a cada invitado</h2>
      <ol>
        <li>Abrí el partido. En <B>Convocatoria</B>, los invitados aparecen en violeta, con un lápiz.</li>
        <li>Tocá un invitado.</li>
        <li>
          Si no tiene la app, escribí su nombre en <B>NOMBRE</B>. Si tiene cuenta en Futboleros, buscalo en{' '}
          <B>VINCULAR CON USUARIO DE LA APP</B> y elegilo.
        </li>
        <li>Tocá <B>Guardar</B>.</li>
      </ol>
      <p>
        Al jugador que vinculás le llega «Te invitaron a un partido» y responde con <B>✓ Voy</B> o{' '}
        <B>✕ No puedo ir</B>. Ese partido lo ve en <B>GRUPOS</B>, en la pestaña <B>Invitado</B>.
      </p>
      <Aviso>
        <p>
          Un invitado cuenta para el cupo cuando tiene nombre o cuando aceptó la invitación. Mientras siga como
          «Invitado 1», el lugar está sin cubrir.
        </p>
      </Aviso>

      <h2>Invitado de emergencia</h2>
      <p>
        Si a último momento se cae alguien y no hay reemplazos, abrí el partido y tocá{' '}
        <B>Invitado de emergencia</B>: cargás el nombre o lo vinculás con su cuenta, y tocás <B>Agregar</B>. Sirve
        también en los partidos programados, una vez que salió la convocatoria.
      </p>

      <h2>Las estadísticas de un invitado</h2>
      <ul>
        <li>
          Si lo vinculaste con su cuenta, los goles, las asistencias y el puntaje de ese partido van a sus
          estadísticas, en la vista <B>Invitado</B>.
        </li>
        <li>Si solo le pusiste el nombre, aparece en ese partido pero no suma estadísticas en ninguna cuenta.</li>
      </ul>
    </>
  ),

  'suspender-un-partido': (
    <>
      <h2>Antes de que empiece</h2>
      <ol>
        <li>Abrí el partido desde el <B>INICIO</B> o desde la pestaña <B>Partidos</B> del grupo.</li>
        <li>Bajá hasta el final y tocá <B>Suspender partido</B>.</li>
        <li>
          Elegí el motivo: <B>Clima</B>, <B>Convocatoria insuficiente</B>, <B>No hay cancha</B> u <B>Otro</B>.
        </li>
      </ol>
      <p>A todos los convocados les llega «Partido suspendido», con el motivo.</p>

      <h2>Con el partido empezado</h2>
      <p>
        Quien maneja el partido en vivo tiene <B>Suspender partido</B> arriba a la derecha, con otros motivos:{' '}
        <B>Pelea</B>, <B>Clima</B>, <B>Lesiones</B> u <B>Otro</B>.
      </p>

      <h2>Si es un partido programado</h2>
      <p>
        Se suspende solo esa fecha. El programado sigue con la siguiente, con la misma convocatoria y todos sin
        responder: la app la vuelve a mandar tres días antes.
      </p>

      <Aviso>
        <p>
          Si pasaron más de 12 horas del horario y el partido no se arrancó en la app, ya no se puede jugar: lo
          único que se puede hacer es suspenderlo.
        </p>
      </Aviso>
    </>
  ),

  'armar-los-equipos': (
    <>
      <h2>Armalos</h2>
      <ol>
        <li>Abrí el partido desde el <B>INICIO</B> o desde la pestaña <B>Partidos</B> del grupo.</li>
        <li>
          Tocá <B>Armar equipos</B>. Mientras falten confirmaciones, el botón está apagado y dice cuántos faltan.
        </li>
        <li>
          Elegí cómo:
          <ul>
            <li><B>Partido parejo</B>: la app reparte a los jugadores para que los dos equipos queden parejos.</li>
            <li>
              <B>Manual</B>: tocás a cada jugador para mandarlo al <B>Claro</B> o al <B>Oscuro</B>. Arriba vas
              viendo cuántos tiene cada equipo.
            </li>
          </ul>
        </li>
        <li>
          Si no te convence, tocá <B>↺ Rehacer</B> y probá de nuevo. Cuando estén bien, tocá{' '}
          <B>Confirmar equipos</B>.
        </li>
      </ol>
      <p>A cada jugador le llega «Equipos definidos», con el equipo que le tocó.</p>

      <h2>Si confirmaron de más</h2>
      <p>
        Cuando hay más confirmados que lugares, primero aparece un botón verde que dice, por ejemplo,{' '}
        <B>Elegí los 10 jugadores que juegan</B>: marcá a los que entran y confirmá. Después armás los equipos como
        siempre.
      </p>

      <h2>Elegí al árbitro</h2>
      <p>
        Con los equipos confirmados aparece la fila <B>ÁRBITRO</B>. Tocala para elegir quién va a manejar el partido
        en la app: puede ser cualquier integrante del grupo, aunque no juegue. Si no elegís a nadie, lo maneja el
        admin.
      </p>

      <h2>Si después cambia algo</h2>
      <ul>
        <li>
          Si un jugador confirmado avisa que no puede ir, los equipos se desarman: cuando entre el reemplazo, hay
          que armarlos de nuevo.
        </li>
        <li>
          Antes del pitido inicial, quien maneja el partido puede tocar <B>↺ Rearmar equipos</B> para pasar a un
          jugador de un equipo al otro.
        </li>
        <li>
          Si el partido es una goleada, durante el juego está <B>Es un afano — cambiar equipos</B>. Lo cuenta{' '}
          {T('partido-en-vivo', 'El partido en vivo')}.
        </li>
      </ul>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['El botón dice «Armar equipos (faltan 2)»', <>Todavía no confirmaron todos. Esperá las respuestas o completá con un {T('sumar-invitados', 'invitado de emergencia')}.</>],
        ['Me dice «Equipos desiguales»', <>En el modo manual, los dos equipos tienen que tener la misma cantidad de titulares.</>],
      ]} />
    </>
  ),

  'partido-en-vivo': (
    <>
      <h2>Arrancá el partido</h2>
      <ol>
        <li>Abrí el partido, con {T('armar-los-equipos', 'los equipos ya armados')}.</li>
        <li>
          Tocá <B>Arrancar partido</B>. El botón aparece desde una hora antes del horario; antes dice «Todavía no es
          el momento» y a qué hora se habilita.
        </li>
        <li>
          Se abre <B>PARTIDO EN VIVO</B>, con el marcador de <B>Claro</B> y <B>Oscuro</B> y el reloj en cero.
        </li>
        <li>Cuando empiece el juego, tocá <B>Pitido inicial</B>: arranca el reloj.</li>
      </ol>

      <h2>Cargá lo que pasa</h2>
      <p>En <B>Registrar evento</B> tocás el evento y después al jugador:</p>
      <ul>
        <li><B>Gol</B>: elegís al que lo hizo y el marcador sube solo.</li>
        <li><B>Gol en contra</B>: suma para el equipo rival.</li>
        <li><B>Asistencia</B>: para el que dio el pase del gol.</li>
        <li><B>Amarilla</B> y <B>Roja</B>: al expulsado ya no se le pueden cargar más eventos.</li>
        <li><B>Penal Atajado</B> y <B>Penal Errado</B>.</li>
        <li>
          <B>Cambio</B>: aparece si hay suplentes en el banco. Elegís quién sale y después quién entra.
        </li>
      </ul>
      <p>
        Cada evento queda en el <B>Timeline</B>, con su minuto. En la pestaña <B>Equipos</B> ves a los jugadores de
        cada lado con lo que lleva cada uno.
      </p>
      <Aviso>
        <p>
          Los eventos se cargan con el reloj corriendo y, por ahora, no se pueden borrar: fijate bien a qué jugador
          tocás.
        </p>
      </Aviso>

      <h2>Pausa, entretiempo y final</h2>
      <ul>
        <li><B>Pausa</B> frena el reloj, por ejemplo en el entretiempo. Con <B>Reanudar</B> sigue.</li>
        <li>
          <B>Es un afano — cambiar equipos</B>: si el partido está muy desparejo, pasás jugadores de un equipo al
          otro sin cortar el partido. Queda anotado en el timeline.
        </li>
        <li>
          Para terminar, tocá <B>Pausa</B> y después <B>Pitido final</B>. La app te pide que confirmes con{' '}
          <B>Terminar</B> y pasa al {T('cerrar-el-partido', 'cierre del partido')}.
        </li>
      </ul>

      <h2>Los que miran</h2>
      <p>
        Los demás jugadores abren el partido y tocan <B>Ver partido en curso</B>: entran en modo espectador y ven
        el marcador, el reloj y el timeline al momento, sin poder cargar nada.
      </p>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['No aparece «Arrancar partido»', <>Hace falta que los equipos estén confirmados y que falte una hora o menos para el horario. Además, lo arranca el admin o el árbitro que eligió el admin.</>],
        ['Dice «Hay que armar los equipos»', <>Salí del partido en vivo y armalos desde el detalle del partido, con <B>Partido parejo</B> o <B>Manual</B>.</>],
        ['Los botones de eventos están apagados', <>El reloj está frenado: tocá <B>Pitido inicial</B> o <B>Reanudar</B>.</>],
        ['Nos olvidamos de cerrarlo', <>Abrí el partido y terminalo con <B>Pitido final</B>. Si es un programado y pasan 24 horas, se cierra solo con el marcador que tenía, sin los puntajes.</>],
      ]} />
    </>
  ),

  'cerrar-el-partido': (
    <>
      <h2>Cerralo</h2>
      <ol>
        <li>
          Al tocar <B>Pitido final</B> y <B>Terminar</B> se abre <B>Cierre de partido</B>, con el{' '}
          <B>RESULTADO FINAL</B>.
        </li>
        <li>
          En <B>Premios del partido</B>, tocá <B>Elegir →</B> en cada uno y marcá al jugador:
          <ul>
            <li><B>La figura</B>: el mejor del partido.</li>
            <li><B>El tronco</B>: el que peor jugó.</li>
            <li><B>El leñador</B>: el más rústico.</li>
          </ul>
        </li>
        <li>
          En <B>Puntuar jugadores</B>, tocá el puntaje del 1 al 10 de cada uno. Al lado del nombre ves lo que hizo
          en el partido: goles, asistencias y tarjetas.
        </li>
        <li>Tocá <B>Guardar partido</B>. Vas a ver «¡Partido guardado! Las estadísticas fueron actualizadas».</li>
      </ol>
      <Aviso>
        <p>
          La figura y El tronco no pueden ser el mismo jugador. Y si a alguien no le ponés puntaje, ese partido no
          le cuenta para el rating.
        </p>
      </Aviso>

      <h2>Qué pasa después</h2>
      <ul>
        <li>
          El partido queda como <B>Finalizado</B>, y cualquiera del grupo puede abrirlo para ver el resultado, los
          premios, los jugadores de cada equipo y el timeline.
        </li>
        <li>
          Se actualizan {T('estadisticas', 'las estadísticas')} de cada jugador y los líderes del grupo:{' '}
          <B>EL DIEGO</B>, <B>EL BATI</B> y <B>ROMÁN</B>.
        </li>
        <li>Si es un partido programado, pasa solo a la fecha siguiente.</li>
      </ul>
    </>
  ),

  'tu-figurita': (
    <>
      <h2>Antes de empezar</h2>
      <ul>
        <li>La figurita es parte del {T('plan-10', 'Plan 10')}: una nueva por mes.</li>
        <li>
          Tenés que tener cargados en {T('completar-tu-perfil', 'tu perfil')} el nombre, el género, la altura y
          cómo jugás.
        </li>
        <li>La camiseta sale con los colores del club del que sos hincha: fijate que esté bien elegido.</li>
      </ul>

      <h2>Generala</h2>
      <ol>
        <li>En la barra de abajo tocá <B>FIGU</B> y después <B>EDITAR</B>.</li>
        <li>En <B>ELEGÍ TU POSE</B>, tocá una de las cuatro poses.</li>
        <li>
          Si querés, completá <B>NOMBRE EN LA FIGURITA</B> (hasta 10 letras; vacío, va tu nombre de pila) y{' '}
          <B>FRASE PARA TU FIGURITA</B> (hasta 25), y tocá <B>GUARDAR</B>.
        </li>
        <li>
          En <B>TU FOTO</B>, sacate una selfie con <B>CÁMARA</B> o elegí una foto con <B>GALERÍA</B>. Sale mejor de
          frente, con buena luz y con el fondo simple.
        </li>
        <li>Tocá <B>GENERAR FIGURITA</B> y esperá sin cerrar la pantalla: puede tardar más de 30 segundos.</li>
      </ol>
      <Aviso>
        <p>
          También sirve la foto de tu mascota, de cualquier animal o de algún bicho raro: la IA lo convierte en
          jugador.
        </p>
      </Aviso>

      <h2>Una por mes</h2>
      <p>
        Cada mes tenés una figurita nueva. La pantalla te dice qué día se renueva: si no la generás antes de esa
        fecha, la de ese mes se pierde. Cuando ya la hiciste, vas a ver cuántos días faltan para la próxima.
      </p>

      <h2>Tu galería</h2>
      <ul>
        <li>
          <B>GALERÍA</B> abre <B>MIS FIGURITAS</B>, con las que hiciste antes. Tocá una y después{' '}
          <B>USAR EN MI PERFIL</B> para que sea la que se ve.
        </li>
        <li><B>COMPARTIR</B> abre el menú de tu celular para mandarla por WhatsApp, Instagram o donde quieras.</li>
      </ul>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['Me dice «Probá con otra foto»', <>La IA no aceptó esa imagen: pasa con algunos personajes famosos o con fotos que no se ven bien. No se te descuenta la figurita del mes; probá con otra.</>],
        ['Me pide que complete el perfil', <>Tocá <B>Ir al perfil</B> y cargá lo que falte: nombre, género, altura y cómo jugás.</>],
        ['La figurita salió mal', <>Si salió ofensiva o inapropiada, avisanos con el link que está debajo de la figurita. Si simplemente no te gusta, el mes que viene podés hacer otra y elegir cuál va en tu perfil.</>],
      ]} />
    </>
  ),

  'estadisticas': (
    <>
      <h2>Dónde verlas</h2>
      <p>
        En el <B>INICIO</B>, tocá <B>TUS ESTADÍSTICAS</B>. También están en <B>PERFIL</B>, en la pestaña{' '}
        <B>Stats</B>.
      </p>
      <p>
        Arriba elegís qué mirar: <B>GLOBALES</B> (todos tus partidos juntos), uno de tus grupos o{' '}
        <B>INVITADO</B> (los partidos que jugaste como invitado en otros grupos).
      </p>

      <h2>Qué significa cada número</h2>
      <ul>
        <li>
          <B>RATING PROMEDIO</B>: el promedio de todos los puntajes del 1 al 10 que te pusieron al cerrar cada
          partido.
        </li>
        <li><B>PARTIDOS</B>, <B>GOLES</B>, <B>ASIST.</B>, <B>AMARILLAS</B> y <B>ROJAS</B>: lo que se cargó en vivo.</li>
        <li><B>GANADOS</B>, <B>EMPATES</B> y <B>PERDIDOS</B>, con tu porcentaje de partidos ganados y tus goles por partido.</li>
        <li><B>Premios</B>: cuántas veces fuiste <B>LA FIGURA</B>, <B>EL TRONCO</B> o <B>EL LEÑADOR</B>.</li>
        <li><B>Últimos partidos</B>: el historial, con el resultado de cada uno.</li>
      </ul>

      <h2>La tabla del grupo</h2>
      <p>
        Adentro de cada grupo, la pestaña <B>Jugadores</B> ordena a todos por <B>Rating</B>, <B>Goles</B>,{' '}
        <B>Asistencias</B>, <B>Partidos</B> o <B>Árbitro</B>. En <B>Info</B> están los líderes: <B>EL DIEGO</B>{' '}
        (mejor promedio), <B>EL BATI</B> (goleador) y <B>ROMÁN</B> (asistidor).
      </p>

      <h2>Tu perfil en la web</h2>
      <p>
        Con el perfil público prendido, tu rating, tus números y tu figurita se ven también en tu página de
        futboleros.com.ar, que podés compartir.
      </p>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['Jugué y no me sumó el partido', <>Las estadísticas se actualizan cuando el partido se cierra en la app, con <B>Guardar partido</B>. Si quedó sin cerrar, pedile al admin o al árbitro que lo cierre.</>],
        ['Me cargaron mal un gol', <>Por ahora, lo que se cargó en un partido ya cerrado no se puede corregir desde la app.</>],
      ]} />
    </>
  ),

  'contactos-y-chat': (
    <>
      <h2>Tus contactos</h2>
      <p>En el <B>INICIO</B>, tocá <B>TUS CONTACTOS</B>. Hay tres pestañas:</p>
      <ul>
        <li><B>Compas</B>: tus compañeros, grupo por grupo.</li>
        <li><B>Sigo</B>: los jugadores que seguís. Arriba está el buscador, <B>Buscar jugadores...</B></li>
        <li><B>Me siguen</B>: los que te siguen a vos.</li>
      </ul>

      <h2>Seguí a un jugador</h2>
      <ol>
        <li>En <B>Sigo</B>, escribí su nombre en <B>Buscar jugadores...</B></li>
        <li>Tocá <B>+ Seguir</B>. El botón pasa a <B>✓ Siguiendo</B>, y a él le llega el aviso «Nuevo seguidor».</li>
      </ol>
      <p>Tocando a cualquier jugador abrís su perfil, con su figurita, su rating y sus últimos partidos.</p>

      <h2>Chateá</h2>
      <ol>
        <li>En la barra de abajo tocá <B>CHAT</B>.</li>
        <li>Escribí el nombre en <B>Buscar contacto...</B> y tocá al jugador.</li>
        <li>Escribí en <B>Escribí un mensaje...</B> y mandalo.</li>
      </ol>
      <Aviso>
        <p>
          Podés chatear con tus compañeros de grupo y con los jugadores que seguís y que también te siguen. Si un
          jugador no aparece en el buscador del chat, es porque todavía no se siguen los dos.
        </p>
      </Aviso>
      <p>El chat también está en esta web, en el ícono de mensajes de arriba, con las mismas conversaciones.</p>

      <h2>Bloquear o reportar</h2>
      <p>
        En el perfil de un jugador podés bloquearlo: no va a poder escribirte ni ver tu perfil en la app. Desde ahí
        también podés reportar un perfil o una figurita, y nos llega el aviso para revisarlo.
      </p>
    </>
  ),

  'testimonios': (
    <>
      <h2>Escribile a un compañero</h2>
      <p>
        Los testimonios son parte del {T('plan-10', 'Plan 10')}, y solo se le puede escribir a un jugador con el
        que compartís un grupo.
      </p>
      <ol>
        <li>Abrí el perfil del jugador, por ejemplo desde la pestaña <B>Jugadores</B> del grupo.</li>
        <li>Tocá <B>Ver testimonios</B> y después <B>Escribir testimonio</B>.</li>
        <li>Contá cómo es en la cancha y tocá <B>Enviar</B>.</li>
      </ol>
      <p>
        Queda pendiente hasta que él lo apruebe. Se puede escribir un testimonio por jugador; si te lo rechaza,
        podés escribirle otro.
      </p>

      <h2>Aprobá los que te escriben</h2>
      <ol>
        <li>Te llega el aviso «Nuevo testimonio». En el <B>INICIO</B>, tocá <B>TUS TESTIMONIOS</B>.</li>
        <li>En <B>Pendientes de aprobación</B>, leelo y tocá <B>✓ Aprobar</B> o <B>✕ Rechazar</B>.</li>
      </ol>
      <p>Los aprobados se ven en tu perfil. Si después te arrepentís de uno, lo podés borrar desde la misma pantalla.</p>
    </>
  ),

  'plan-10': (
    <>
      <h2>Qué suma</h2>
      <ul>
        <li>{T('tu-figurita', 'Tu figurita')}: una nueva por mes.</li>
        <li>{T('testimonios', 'Testimonios')}: escribirles a tus compañeros.</li>
        <li>La app sin anuncios.</li>
        <li>El sorteo mensual y el álbum impreso del grupo.</li>
      </ul>
      <p>
        El detalle de cada beneficio y los precios están en la página del <Link href="/plan10">Plan 10</Link>.
      </p>

      <h2>Contratarlo desde la app</h2>
      <ol>
        <li>Abrí el menú ☰ y tocá <B>Plan 10</B>.</li>
        <li>Elegí el plan y tocá <B>SUSCRIBIRME</B>.</li>
        <li>Pagás con Google Play, con el medio de pago que tengas cargado ahí.</li>
      </ol>
      <p>El plan se activa en unos minutos.</p>

      <h2>Contratarlo desde la web</h2>
      <p>
        Entrá a <Link href="/plan10">Plan 10</Link> con tu cuenta, elegí el plan y pagá. Se activa en la misma
        cuenta que usás en la app.
      </p>

      <h2>Darlo de baja</h2>
      <ul>
        <li>
          <strong>Si lo contrataste en la app</strong>: en <B>Plan 10</B>, tocá <B>GESTIONAR EN GOOGLE PLAY</B> y
          cancelá la suscripción desde ahí.
        </li>
        <li>
          <strong>Si lo contrataste en la web</strong>: usá el <Link href="/baja">Botón de baja</Link>, que está al
          pie de todas las páginas. El plan anual de la web no se renueva solo, así que no hace falta darlo de baja.
        </li>
      </ul>
      <p>En los dos casos no se te cobra más y seguís con el Plan 10 hasta que termine el período que ya pagaste.</p>

      <h2>Si algo no anda</h2>
      <Problemas items={[
        ['Pagué en Google Play y no se activó', <>Esperá unos minutos. Si sigue igual, en <B>Plan 10</B> tocá <B>¿Ya lo pagaste en Google Play? Restaurar compra</B>.</>],
        ['Cambié de celular', <>Ingresá con la misma cuenta de Futboleros: el Plan 10 va con tu cuenta, no con el teléfono.</>],
      ]} />
    </>
  ),

  'tu-cuenta': (
    <>
      <h2>Modo día</h2>
      <p>
        La app viene en modo noche. Si jugás de día y no ves bien la pantalla, abrí el menú ☰ y prendé{' '}
        <B>Modo día</B>. También está en <B>Ajustes</B>, en <B>APARIENCIA</B>.
      </p>

      <h2>Avisos</h2>
      <p>
        La campanita, arriba a la derecha del <B>INICIO</B>, guarda todos tus avisos: convocatorias, equipos,
        invitaciones y mensajes del grupo. Tocá uno para ir directo al partido o al grupo, o <B>Marcar todas</B>{' '}
        para dejarlos como leídos.
      </p>
      <p>
        Para que además te lleguen con la app cerrada, la app tiene que tener permitidas las notificaciones en los
        ajustes de tu celular.
      </p>

      <h2>Cambiar la contraseña</h2>
      <ol>
        <li>Abrí el menú ☰ y tocá <B>Ajustes</B>.</li>
        <li>En <B>CUENTA</B>, tocá <B>Cambiar contraseña</B> y después <B>Enviar correo</B>.</li>
        <li>Te llega un mail con un link: abrilo y poné la contraseña nueva.</li>
      </ol>

      <h2>Cerrar sesión</h2>
      <p>En la barra de abajo tocá <B>PERFIL</B> y, al final, <B>Cerrar sesión</B>.</p>

      <h2>Eliminar la cuenta</h2>
      <ol>
        <li>En el menú ☰, tocá <B>Ajustes</B>.</li>
        <li>Tocá <B>Eliminar cuenta</B> y confirmá las dos veces que te lo pregunta.</li>
      </ol>
      <Aviso>
        <p>
          Eliminar la cuenta no se puede deshacer. Si tenés el Plan 10 por Google Play, cancelá primero la
          suscripción: borrar la cuenta no la cancela. Desde la web, la cuenta se elimina en{' '}
          <Link href="/eliminar-cuenta">Eliminar cuenta</Link>.
        </p>
      </Aviso>

      <Problemas items={[
        ['Me dice «Todavía no se puede»', <>Pasa cuando sos el admin de un grupo: el mensaje te dice qué resolver con el grupo antes de poder eliminar la cuenta.</>],
      ]} />

      <h2>Hablar con nosotros</h2>
      <p>
        En el menú ☰, <B>Contacto</B> tiene el mail de soporte, el WhatsApp y las redes. Son los mismos de la
        página de <Link href="/contacto">Contacto</Link> de esta web.
      </p>
    </>
  ),
}
