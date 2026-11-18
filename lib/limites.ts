// Topes de texto (maxLength) de los campos: copia de los de la app (futboleros/utils/limites.js).
// Si se cambia uno en la app, hay que cambiarlo acá también. La base aplica los mismos topes
// (supabase/topes_texto.sql de la app) y recorta lo que entre de más por cualquier otro lado.
export const LARGO = {
  nombre: 40,           // nombre y apellido
  apodo: 20,
  idolo: 40,
  whatsapp: 25,         // +54 9 11 1234-5678 con espacios, guiones o paréntesis
  red: 100,             // usuario o link de cada red social y de la web
  grupo: 40,            // nombre del grupo
  descripcionGrupo: 150,
  lugar: 60,            // cancha / dirección del partido
  busqueda: 50,         // buscadores: ningún nombre que se busca es más largo
  email: 254,           // lo más largo que puede ser un email
  password: 72,         // lo más larga que Supabase acepta una contraseña
  premio: 60,           // sorteo del panel
  mesSorteo: 30,
} as const
