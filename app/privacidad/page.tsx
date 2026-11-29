import Link from 'next/link'
import Header from '../components/Header'
import Footer from '../components/Footer'
import BackLink from '../components/BackLink'
import styles from '../legal.module.css'

const TEXTO = `1. Introducción

Futboleros respeta la privacidad de sus usuarios y se compromete a proteger los datos personales que recopila.

2. Información que recopilamos

Podemos recopilar:
- Nombre, apodo, nombre de usuario y correo electrónico.
- Fecha de nacimiento, para verificar la edad mínima y proteger a los menores.
- Fotografía de perfil, foto de portada y la foto que el usuario cargue para generar su figurita.
- Los datos de perfil de jugador que el usuario decida cargar: género, país, altura, peso, club, posición, características, talles, WhatsApp, redes sociales y domicilio para el envío de premios.
- Datos deportivos y estadísticas.
- Información sobre grupos y partidos.
- Mensajes del chat, testimonios y demás contenido que el usuario publique.
- Si ingresa con Google: nombre, correo electrónico y foto de su cuenta de Google.
- Datos técnicos del dispositivo.
- Token de notificaciones push del dispositivo.
- Identificador de publicidad del dispositivo (ver «Publicidad»).
- Registros de acceso y uso de la plataforma.

3. Finalidad del tratamiento

Los datos serán utilizados para:
- Crear y administrar cuentas.
- Permitir la interacción entre usuarios.
- Gestionar grupos y partidos.
- Mostrar estadísticas deportivas.
- Generar la figurita personalizada.
- Mostrar publicidad en la versión gratuita de la aplicación.
- Revisar denuncias, moderar contenido y prevenir fraudes y abusos.
- Mejorar la experiencia de uso.
- Brindar soporte técnico.
- Cumplir obligaciones legales.

4. Compartición de datos

Futboleros no venderá datos personales a terceros. Los datos podrán compartirse únicamente:
- Cuando sea necesario para prestar el servicio.
- Por requerimiento legal.
- Con proveedores tecnológicos que colaboren en la operación de la plataforma: Supabase (base de datos, autenticación y almacenamiento), Expo y Google Firebase (notificaciones), OpenAI (generación de la figurita a partir de la foto que carga el usuario) y el proveedor de alojamiento del sitio web.
- Con Google AdMob, para mostrar publicidad en la aplicación (ver «Publicidad»).
- Con el proveedor de pagos (actualmente Mercado Pago) cuando el usuario contrate el Plan 10 desde el sitio web, en la medida necesaria para procesar la suscripción. La aplicación para Android no procesa pagos: solo consulta el estado del plan asociado a la cuenta del usuario para habilitar sus beneficios.

Los datos podrán ser almacenados y procesados en servidores ubicados fuera de la República Argentina, por ejemplo en Estados Unidos. Dichas transferencias se realizan con proveedores que aplican estándares adecuados de seguridad y protección de datos.

4.1 Publicidad

La versión gratuita de la aplicación muestra anuncios de Google AdMob. Para mostrarlos, medirlos y prevenir fraudes, Google puede recopilar el identificador de publicidad del dispositivo, la dirección IP (de la que surge una ubicación aproximada) e información sobre la interacción con los anuncios, según su política: https://policies.google.com/technologies/partner-sites

A los menores de 18 años, y a quienes todavía no informaron su fecha de nacimiento, se les muestran anuncios no personalizados. Para todos, los anuncios se limitan a contenido apto para adolescentes. El usuario puede restablecer o eliminar el identificador de publicidad desde la configuración de su dispositivo Android (Google > Anuncios). Los usuarios con Plan 10 no ven anuncios.

5. Seguridad

Se implementarán medidas razonables de seguridad para proteger la información almacenada. Sin embargo, ningún sistema puede garantizar seguridad absoluta frente a accesos no autorizados.

6. Conservación de datos

Los datos serán conservados mientras la cuenta permanezca activa o durante el tiempo necesario para cumplir obligaciones legales. Cuando el usuario elimina su cuenta se borran su perfil, sus fotos y figuritas, sus mensajes y el contenido que publicó; solo se conservan los registros de pagos y de pedidos de arrepentimiento o baja, por obligaciones legales, y su nombre en los equipos y jugadas de partidos ya jugados. El detalle está en https://futboleros.com.ar/eliminar-cuenta

7. Derechos del usuario

Los usuarios podrán:
- Acceder a sus datos.
- Rectificar información incorrecta.
- Solicitar la eliminación de su cuenta.
- Solicitar la supresión de datos personales cuando corresponda.

El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto conforme lo establecido en el artículo 14, inciso 3 de la Ley N° 25.326. La AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.

8. Eliminación de cuenta

El usuario puede eliminar su cuenta desde la aplicación (Menú > Ajustes > Eliminar cuenta) o pedirlo sin la aplicación desde https://futboleros.com.ar/eliminar-cuenta

9. Menores de edad

Futboleros es para personas de 13 años o más: al registrarse se pide la fecha de nacimiento. Los menores de 18 años deben usar la plataforma con la autorización y la supervisión de sus padres o representantes legales. Sus perfiles nunca son públicos fuera de la comunidad de Futboleros y en la aplicación ven anuncios no personalizados. Si sabemos que una cuenta es de alguien menor de 13 años, la eliminamos; los padres o representantes pueden pedirlo a contacto@futboleros.com.ar.

10. Información visible para otros usuarios

Determinados datos del perfil tienen carácter público dentro de la comunidad de Futboleros y podrán ser visualizados por otros usuarios registrados. La información visible podrá incluir, entre otros datos, la fotografía de perfil, la figurita personalizada, el nombre o apodo, la posición de juego, las estadísticas deportivas, los grupos en los que participa y demás información vinculada a la actividad desarrollada dentro de la plataforma.

Los datos del perfil serán visibles únicamente para los usuarios registrados de Futboleros, salvo que el usuario habilite su perfil como público desde la configuración de la aplicación, en cuyo caso podrá ser accesible también desde la web.

11. Cambios en esta política

Futboleros podrá actualizar esta Política de Privacidad cuando resulte necesario. Las modificaciones serán publicadas dentro de la aplicación.

12. Contacto

Para consultas relacionadas con privacidad y protección de datos personales, el usuario podrá comunicarse a través del correo electrónico: contacto@futboleros.com.ar o mediante los canales habilitados dentro de la aplicación.`

function parseSections(texto: string) {
  const parrafos = texto.split('\n\n').filter(Boolean)
  return parrafos.map((p, i) => {
    const lines = p.split('\n')
    const isTitle = /^\d/.test(lines[0].trim())
    return { key: i, title: isTitle ? lines[0] : null, body: isTitle ? lines.slice(1).join('\n').trim() : p }
  })
}

// Desde la app (?app=1): sin el encabezado, el pie ni «Inicio», que llevan al Plan 10 y al pago. Google Play pide
// que lo que se abre desde la app no termine en un pago (futboleros/utils/plataforma.js). No es una decisión de
// seguridad: sin el parámetro se ve la página común del sitio
export default async function Privacidad({ searchParams }: { searchParams: Promise<{ app?: string }> }) {
  const desdeApp = (await searchParams).app === '1'
  const sections = parseSections(TEXTO)
  return (
    <>
      {!desdeApp && <Header darkLinks />}
      <main className={desdeApp ? `${styles.page} ${styles.pageApp}` : styles.page}>
        <div className={styles.inner}>
          {!desdeApp && <BackLink href="/" className={styles.back}>Inicio</BackLink>}
          <h1 className={styles.title}>POLÍTICA DE PRIVACIDAD</h1>
          <p className={styles.updated}>Última actualización: Noviembre de 2026</p>
          {sections.map(s => (
            <div key={s.key} className={styles.section}>
              {s.title && <h2 className={styles.sectionTitle}>{s.title}</h2>}
              <p className={styles.body}>{s.body}</p>
            </div>
          ))}
        </div>
      </main>
      {!desdeApp && <Footer />}
    </>
  )
}
