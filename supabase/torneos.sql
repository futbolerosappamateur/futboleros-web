-- Torneos (4/12/2026). La base de toda la sección: la de la web (/torneos) y la de la app (que abre esas páginas).
-- Reglas que decidió el usuario:
--   · Los torneos son gratis. Para crear uno hace falta el Plan 10; para jugarlo, no.
--   · Todo jugador de un torneo tiene cuenta: un equipo es un grupo de Futboleros, lo postula su admin con una lista
--     de buena fe armada con integrantes del grupo, y cada uno acepta estar en la lista.
--   · Lo único pago es el torneo destacado (afiche hecho con IA y prioridad en el listado), que se compra en la app
--     por Google Play: cada compra deja un crédito (torneo_destacados) que el organizador usa en un torneo.
--   · Menores: un torneo es para mayores de 18 salvo que el organizador marque que admite menores (13 a 17). En un
--     torneo de mayores no entra quien no tiene la fecha de nacimiento cargada. Fuera de su equipo y del organizador,
--     un menor se ve solo con el nombre de pila y la inicial, sin foto ni link al perfil (torneo_jugador).
--   · Canchas: cada torneo carga sus sedes (nombre, dirección y cuántas canchas) y cada partido lleva sede, cancha,
--     día y hora. Sin reservas ni cobros.
-- Sigue una llave como la de La Gambeta (torneos_config): apagada, nadie ve nada; en prueba, las cuentas del panel
-- y las de torneos_probadores; abierta, todos. Arranca apagada: correrlo no cambia nada para nadie.
-- Las tablas no tienen políticas: todo pasa por estas funciones.
-- Correr una vez en el SQL Editor.

begin;

-- ===================== 1. La llave y quién ve los torneos =====================

create table if not exists torneos_config (
  id          boolean primary key default true check (id),
  estado      text not null default 'apagada' check (estado in ('apagada', 'prueba', 'abierta')),
  actualizado timestamptz not null default now()
);
insert into torneos_config (id) values (true) on conflict (id) do nothing;

-- Cuentas que ven los torneos con la llave en prueba, además de las del panel (para probar con varias cuentas)
create table if not exists torneos_probadores (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  creado     timestamptz not null default now()
);

create or replace function torneos_hoy() returns date
language sql stable
as $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

create or replace function torneos_visible_para(p_uid uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select case c.estado
             when 'abierta' then true
             when 'prueba' then p_uid is not null and (
                  exists (select 1 from perfiles p where p.id = p_uid
                            and (coalesce(p.is_admin, false) or coalesce(p.acceso_panel, false)))
               or exists (select 1 from torneos_probadores t where t.usuario_id = p_uid))
             else false
           end
    from torneos_config c where c.id
  ), false)
$$;

-- Mayor de 18 con la fecha de nacimiento cargada ('AAAA-MM-DD…'). Sin fecha no se sabe: cuenta como menor
create or replace function torneo_mayor(p_nacimiento text) returns boolean
language sql stable
as $$
  select case when p_nacimiento ~ '^\d{4}-\d{2}-\d{2}'
              then left(p_nacimiento, 10)::date <= (torneos_hoy() - interval '18 years')::date
              else false end
$$;

-- El nombre como se muestra: entero, o el de pila con la inicial de lo que sigue («Juan P.»)
create or replace function torneo_nombre(p_nombre text, p_entero boolean) returns text
language sql immutable
as $$
  select case
    when coalesce(trim(p_nombre), '') = '' then 'Jugador'
    when p_entero then trim(p_nombre)
    else split_part(trim(p_nombre), ' ', 1) ||
         case when position(' ' in trim(p_nombre)) > 0
              then ' ' || upper(left(split_part(trim(p_nombre), ' ', 2), 1)) || '.' else '' end
  end
$$;

-- Un jugador como lo ve quien mira. p_ve: es el organizador o alguien de su equipo, que lo ven entero.
-- Para el resto: el menor (o sin fecha) va con nombre de pila e inicial, sin foto ni perfil; el mayor, con su nombre,
-- y con foto y link solo si su perfil es público
create or replace function torneo_jugador(p_usuario uuid, p_ve boolean) returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select jsonb_strip_nulls(jsonb_build_object(
      'id', case when p_ve then p.id end,
      'nombre', torneo_nombre(p.nombre, p_ve or torneo_mayor(p.fecha_nacimiento::text)),
      'foto', case when p_ve or (torneo_mayor(p.fecha_nacimiento::text) and coalesce(p.perfil_publico, false))
                   then p.avatar_url end,
      'username', case when p_ve or (torneo_mayor(p.fecha_nacimiento::text) and coalesce(p.perfil_publico, false))
                       then p.username end))
    from perfiles p where p.id = p_usuario
  ), jsonb_build_object('nombre', 'Jugador'))
$$;

-- «Copa de Verano 2027» → «copa-de-verano-2027»
create or replace function torneo_slug(p_nombre text) returns text
language sql immutable
as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(
    lower(translate(coalesce(p_nombre, ''),
                    'áàäâãéèëêíìïîóòöôõúùüûñçÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇ',
                    'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc')),
    '[^a-z0-9]+', '-', 'g')), ''), 'torneo')
$$;

-- Los colores del afiche (los mismos del editor del escudo de La Gambeta)
create or replace function torneo_color_valido(p_color text) returns boolean
language sql immutable
as $$ select p_color in ('azul_marino', 'azul', 'celeste', 'rojo', 'bordo', 'verde', 'amarillo', 'naranja',
                         'violeta', 'negro', 'blanco', 'gris') $$;

-- ===================== 2. Las tablas =====================

create table if not exists torneos (
  id                bigint generated always as identity primary key,
  slug              text not null unique,
  organizador_id    uuid references auth.users(id) on delete set null,
  nombre            text not null,
  descripcion       text,
  formato           text not null check (formato in ('liga', 'eliminacion')),
  ida_y_vuelta      boolean not null default false,          -- solo en liga
  modalidad         text not null check (modalidad in ('futbol5', 'futbol6', 'futbol7', 'futbol8', 'futbol11')),
  provincia         text not null,
  localidad         text not null,
  fecha_inicio      date,
  inscripcion_hasta date,
  cupo_equipos      integer not null check (cupo_equipos between 2 and 32),
  jugadores_min     integer not null check (jugadores_min between 1 and 30),
  jugadores_max     integer not null check (jugadores_max between 1 and 40),
  inscripcion_texto text,                                    -- cuánto sale y cómo se paga: lo cobra el organizador, por afuera
  premios           text,
  reglas            text,
  contacto          text,
  admite_menores    boolean not null default false,
  estado            text not null default 'borrador'
                    check (estado in ('borrador', 'inscripcion', 'en_juego', 'terminado', 'cancelado')),
  campeon_id        bigint,
  destacado_desde   timestamptz,                             -- desde que se usó un crédito de destacado
  flyer_url         text,
  flyer_intentos    integer not null default 0 check (flyer_intentos >= 0),   -- afiches que le quedan por generar
  creado            timestamptz not null default now(),
  actualizado       timestamptz not null default now(),
  check (jugadores_max >= jugadores_min)
);
create index if not exists torneos_organizador on torneos (organizador_id);
create index if not exists torneos_estado on torneos (estado, creado desc);

-- Quiénes cargan resultados además del organizador
create table if not exists torneo_colaboradores (
  torneo_id  bigint not null references torneos(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  creado     timestamptz not null default now(),
  primary key (torneo_id, usuario_id)
);

create table if not exists torneo_sedes (
  id        bigint generated always as identity primary key,
  torneo_id bigint not null references torneos(id) on delete cascade,
  nombre    text not null,
  direccion text,
  mapa_url  text,
  canchas   integer not null default 1 check (canchas between 1 and 20)
);
create index if not exists torneo_sedes_torneo on torneo_sedes (torneo_id);

-- Un equipo es un grupo postulado a un torneo. El nombre queda copiado: si el grupo se borra, el torneo lo conserva
create table if not exists torneo_equipos (
  id            bigint generated always as identity primary key,
  torneo_id     bigint not null references torneos(id) on delete cascade,
  grupo_id      integer references grupos(id) on delete set null,
  nombre        text not null,
  escudo_url    text,
  estado        text not null default 'postulado' check (estado in ('postulado', 'aceptado', 'rechazado', 'retirado')),
  postulado_por uuid references auth.users(id) on delete set null,
  motivo        text,
  creado        timestamptz not null default now(),
  respondido    timestamptz,
  unique (torneo_id, grupo_id)
);

-- La lista de buena fe. Cada jugador acepta estar; en un torneo, en un solo equipo
create table if not exists torneo_jugadores (
  equipo_id  bigint not null references torneo_equipos(id) on delete cascade,
  torneo_id  bigint not null references torneos(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  estado     text not null default 'invitado' check (estado in ('invitado', 'aceptado', 'rechazado')),
  creado     timestamptz not null default now(),
  respondido timestamptz,
  primary key (equipo_id, usuario_id)
);
create unique index if not exists torneo_jugadores_un_equipo on torneo_jugadores (torneo_id, usuario_id)
  where estado <> 'rechazado';
create index if not exists torneo_jugadores_usuario on torneo_jugadores (usuario_id);

-- El fixture. Liga: ronda = número de fecha. Eliminación: ronda 1 es la primera y sigue_en dice a qué partido de la
-- ronda siguiente pasa el ganador, y de qué lado
create table if not exists torneo_partidos (
  id                bigint generated always as identity primary key,
  torneo_id         bigint not null references torneos(id) on delete cascade,
  fase              text not null check (fase in ('liga', 'eliminacion')),
  ronda             integer not null check (ronda between 1 and 999),
  orden             integer not null check (orden between 1 and 999),
  local_id          bigint references torneo_equipos(id) on delete set null,
  visitante_id      bigint references torneo_equipos(id) on delete set null,
  fecha             date,
  hora              time,
  sede_id           bigint references torneo_sedes(id) on delete set null,
  cancha            integer,
  estado            text not null default 'pendiente' check (estado in ('pendiente', 'jugado')),
  goles_local       integer,
  goles_visitante   integer,
  penales_local     integer,
  penales_visitante integer,
  ganador_id        bigint references torneo_equipos(id) on delete set null,
  sigue_en          bigint references torneo_partidos(id) on delete set null,
  sigue_como        text check (sigue_como in ('local', 'visitante')),
  cargado_por       uuid references auth.users(id) on delete set null,
  cargado           timestamptz,
  unique (torneo_id, ronda, orden)
);

-- Lo que hizo cada jugador en cada partido. Tener fila es haber jugado
create table if not exists torneo_estadisticas (
  partido_id bigint not null references torneo_partidos(id) on delete cascade,
  torneo_id  bigint not null references torneos(id) on delete cascade,
  equipo_id  bigint not null references torneo_equipos(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  goles      integer not null default 0 check (goles between 0 and 30),
  amarillas  integer not null default 0 check (amarillas between 0 and 2),
  rojas      integer not null default 0 check (rojas between 0 and 1),
  primary key (partido_id, usuario_id)
);
create index if not exists torneo_estadisticas_usuario on torneo_estadisticas (usuario_id);
create index if not exists torneo_estadisticas_torneo on torneo_estadisticas (torneo_id);

-- Cada compra del destacado (o regalo del panel) es un crédito; usado, queda atado a su torneo
create table if not exists torneo_destacados (
  id         bigint generated always as identity primary key,
  usuario_id uuid references auth.users(id) on delete set null,
  proveedor  text not null check (proveedor in ('google_play', 'app_store', 'panel')),
  id_externo text not null,                        -- el número de la compra en la tienda
  producto   text,
  sandbox    boolean not null default false,       -- compra de prueba
  comprado   timestamptz not null default now(),
  torneo_id  bigint references torneos(id) on delete set null,
  usado      timestamptz,
  revertido  timestamptz,                          -- la tienda devolvió la plata
  unique (proveedor, id_externo)
);
create index if not exists torneo_destacados_usuario on torneo_destacados (usuario_id) where torneo_id is null;

create table if not exists torneo_flyers (
  id          bigint generated always as identity primary key,
  torneo_id   bigint not null references torneos(id) on delete cascade,
  pedido_por  uuid references auth.users(id) on delete set null,
  opciones    jsonb not null default '{}'::jsonb,   -- colores y estilo
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'generando', 'listo', 'fallido')),
  imagen_url  text,
  error       text,
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists torneo_flyers_torneo on torneo_flyers (torneo_id, creado desc);

alter table torneos_config enable row level security;
alter table torneos_probadores enable row level security;
alter table torneos enable row level security;
alter table torneo_colaboradores enable row level security;
alter table torneo_sedes enable row level security;
alter table torneo_equipos enable row level security;
alter table torneo_jugadores enable row level security;
alter table torneo_partidos enable row level security;
alter table torneo_estadisticas enable row level security;
alter table torneo_destacados enable row level security;
alter table torneo_flyers enable row level security;
revoke all on torneos_config, torneos_probadores, torneos, torneo_colaboradores, torneo_sedes, torneo_equipos,
  torneo_jugadores, torneo_partidos, torneo_estadisticas, torneo_destacados, torneo_flyers from anon, authenticated;
-- revenuecat-webhook lee los destacados de una cuenta para ubicar el que la tienda devolvió
grant select on torneo_destacados to service_role;

-- Los afiches
insert into storage.buckets (id, name, public) values ('torneos', 'torneos', true) on conflict (id) do nothing;

-- ===================== 3. Piezas que usan las demás funciones =====================

-- Integrante aceptado y activo de un grupo activo (o su admin)
create or replace function torneo_integrante(p_grupo integer, p_uid uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from grupos g
    where g.id = p_grupo and g.activo is distinct from false
      and (g.admin_id::text = p_uid::text
           or exists (select 1 from grupo_jugadores gj
                      where gj.grupo_id = g.id and gj.usuario_id::text = p_uid::text
                        and gj.estado = 'aceptado' and gj.activo is true))
  )
$$;

-- Quién carga resultados: el organizador y sus colaboradores
create or replace function torneo_puede_cargar(p_torneo bigint, p_uid uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from torneos t where t.id = p_torneo and t.organizador_id = p_uid)
      or exists (select 1 from torneo_colaboradores c where c.torneo_id = p_torneo and c.usuario_id = p_uid)
$$;

-- Un aviso (con push, por el disparador de notificaciones). Si falla, lo que se estaba haciendo igual queda
create or replace function torneo_avisar(p_usuario uuid, p_titulo text, p_mensaje text, p_datos jsonb) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_usuario is null or p_usuario = auth.uid() then return; end if;
  insert into notificaciones (usuario_id, tipo, titulo, mensaje, datos)
  values (p_usuario, 'torneo', p_titulo, p_mensaje, p_datos);
exception when others then
  raise warning 'torneo_avisar: no se pudo guardar el aviso: %', sqlerrm;
end;
$$;

-- La tabla de posiciones de una liga: 3 puntos por ganar y 1 por empatar; desempata la diferencia de gol, después
-- los goles a favor y después el nombre
create or replace function torneo_tabla(p_torneo bigint)
returns table (equipo_id bigint, pj integer, pg integer, pe integer, pp integer, gf integer, gc integer,
               pts integer, puesto integer)
language sql stable security definer set search_path = public
as $$
  with filas as (
    select e.id as equipo_id, e.nombre,
           count(p.id)::int as pj,
           (count(p.id) filter (where (p.local_id = e.id and p.goles_local > p.goles_visitante)
                                   or (p.visitante_id = e.id and p.goles_visitante > p.goles_local)))::int as pg,
           (count(p.id) filter (where p.goles_local = p.goles_visitante))::int as pe,
           (count(p.id) filter (where (p.local_id = e.id and p.goles_local < p.goles_visitante)
                                   or (p.visitante_id = e.id and p.goles_visitante < p.goles_local)))::int as pp,
           coalesce(sum(case when p.local_id = e.id then p.goles_local else p.goles_visitante end), 0)::int as gf,
           coalesce(sum(case when p.local_id = e.id then p.goles_visitante else p.goles_local end), 0)::int as gc
      from torneo_equipos e
      left join torneo_partidos p on p.torneo_id = e.torneo_id and p.fase = 'liga' and p.estado = 'jugado'
                                 and (p.local_id = e.id or p.visitante_id = e.id)
     where e.torneo_id = p_torneo and e.estado = 'aceptado'
     group by e.id, e.nombre)
  select f.equipo_id, f.pj, f.pg, f.pe, f.pp, f.gf, f.gc, (f.pg * 3 + f.pe)::int,
         (row_number() over (order by f.pg * 3 + f.pe desc, f.gf - f.gc desc, f.gf desc, f.nombre, f.equipo_id))::int
    from filas f
$$;

-- Todo lo de un torneo, armado para quien mira. p_completo: es el organizador (ve las postulaciones, las listas
-- enteras y quién aceptó). p_mi_equipo: el equipo de quien mira, que ve a los suyos enteros
create or replace function torneo_detalle(p_torneo bigint, p_completo boolean, p_mi_equipo bigint default null)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'torneo', (select jsonb_build_object(
        'id', t.id, 'slug', t.slug, 'nombre', t.nombre, 'descripcion', t.descripcion, 'formato', t.formato,
        'idaYVuelta', t.ida_y_vuelta, 'modalidad', t.modalidad, 'provincia', t.provincia, 'localidad', t.localidad,
        'fechaInicio', t.fecha_inicio, 'inscripcionHasta', t.inscripcion_hasta, 'cupo', t.cupo_equipos,
        'jugadoresMin', t.jugadores_min, 'jugadoresMax', t.jugadores_max, 'inscripcion', t.inscripcion_texto,
        'premios', t.premios, 'reglas', t.reglas, 'contacto', t.contacto, 'admiteMenores', t.admite_menores,
        'estado', t.estado, 'campeon', t.campeon_id,
        'inscripcionAbierta', t.estado = 'inscripcion'
                              and (t.inscripcion_hasta is null or t.inscripcion_hasta >= torneos_hoy()),
        'destacado', t.destacado_desde is not null,
        'flyer', case when t.destacado_desde is not null then t.flyer_url end,
        'flyerIntentos', case when p_completo then t.flyer_intentos end,
        'creado', t.creado,
        'organizador', (select torneo_nombre(p.nombre, true) from perfiles p where p.id = t.organizador_id))
      from torneos t where t.id = p_torneo),
    'sedes', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'nombre', s.nombre, 'direccion', s.direccion, 'mapa', s.mapa_url, 'canchas', s.canchas)
        order by s.id), '[]'::jsonb)
      from torneo_sedes s where s.torneo_id = p_torneo),
    'equipos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'nombre', e.nombre, 'escudo', coalesce(g.foto_url, e.escudo_url), 'grupo', e.grupo_id,
        'estado', e.estado, 'motivo', case when p_completo then e.motivo end, 'creado', e.creado,
        'jugadores', (select coalesce(jsonb_agg(
            torneo_jugador(j.usuario_id, p_completo or e.id is not distinct from p_mi_equipo)
            || case when p_completo or e.id is not distinct from p_mi_equipo then jsonb_build_object('estado', j.estado) else '{}'::jsonb end
            || case when p_completo then jsonb_build_object('menor', not torneo_mayor(pf.fecha_nacimiento::text))
                    else '{}'::jsonb end
            order by pf.nombre), '[]'::jsonb)
          from torneo_jugadores j left join perfiles pf on pf.id = j.usuario_id
         where j.equipo_id = e.id
           and (j.estado = 'aceptado' or p_completo or (e.id is not distinct from p_mi_equipo and j.estado = 'invitado'))))
        order by e.nombre, e.id), '[]'::jsonb)
      from torneo_equipos e left join grupos g on g.id = e.grupo_id
     where e.torneo_id = p_torneo and (p_completo or e.estado = 'aceptado')),
    'partidos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'fase', p.fase, 'ronda', p.ronda, 'orden', p.orden, 'local', p.local_id,
        'visitante', p.visitante_id, 'fecha', p.fecha, 'hora', to_char(p.hora, 'HH24:MI'), 'sede', p.sede_id,
        'cancha', p.cancha, 'estado', p.estado, 'golesLocal', p.goles_local, 'golesVisitante', p.goles_visitante,
        'penalesLocal', p.penales_local, 'penalesVisitante', p.penales_visitante, 'ganador', p.ganador_id,
        'sigueEn', p.sigue_en, 'sigueComo', p.sigue_como,
        'stats', (select coalesce(jsonb_agg(
            torneo_jugador(s.usuario_id, p_completo or s.equipo_id is not distinct from p_mi_equipo)
            || jsonb_build_object('equipo', s.equipo_id, 'goles', s.goles, 'amarillas', s.amarillas, 'rojas', s.rojas)
            order by s.goles desc, s.usuario_id), '[]'::jsonb)
          from torneo_estadisticas s
         where s.partido_id = p.id and (p_completo or s.goles > 0 or s.amarillas > 0 or s.rojas > 0)))
        order by p.ronda, p.orden), '[]'::jsonb)
      from torneo_partidos p where p.torneo_id = p_torneo),
    'tabla', (select coalesce(jsonb_agg(jsonb_build_object(
        'equipo', tt.equipo_id, 'pj', tt.pj, 'pg', tt.pg, 'pe', tt.pe, 'pp', tt.pp, 'gf', tt.gf, 'gc', tt.gc,
        'pts', tt.pts, 'puesto', tt.puesto) order by tt.puesto), '[]'::jsonb)
      from torneo_tabla(p_torneo) tt),
    'goleadores', (select coalesce(jsonb_agg(
        torneo_jugador(x.usuario_id, p_completo or x.equipo_id is not distinct from p_mi_equipo)
        || jsonb_build_object('equipo', x.equipo_id, 'goles', x.goles, 'pj', x.pj)
        order by x.goles desc, x.pj, x.usuario_id), '[]'::jsonb)
      from (select s.usuario_id, max(s.equipo_id) as equipo_id, sum(s.goles)::int as goles, count(*)::int as pj
              from torneo_estadisticas s where s.torneo_id = p_torneo
             group by s.usuario_id having sum(s.goles) > 0
             order by sum(s.goles) desc, count(*) limit 30) x))
$$;

-- ===================== 4. Lo que preguntan la app y el encabezado =====================

-- Si se ven los torneos, si puede crear (Plan 10) y qué tiene pendiente
create or replace function estado_torneos() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not torneos_visible_para(v_uid) then
    return jsonb_build_object('visible', false, 'sesion', v_uid is not null);
  end if;
  if v_uid is null then
    return jsonb_build_object('visible', true, 'sesion', false);
  end if;
  return jsonb_build_object(
    'visible', true,
    'sesion', true,
    'esPro', coalesce((select es_pro from perfiles where id = v_uid), false),
    'organiza', (select count(*) from torneos t
                  where t.estado <> 'cancelado'
                    and (t.organizador_id = v_uid
                         or exists (select 1 from torneo_colaboradores c
                                     where c.torneo_id = t.id and c.usuario_id = v_uid))),
    'creditos', (select count(*) from torneo_destacados d
                  where d.usuario_id = v_uid and d.torneo_id is null and d.revertido is null),
    'invitaciones', (select count(*) from torneo_jugadores j
                       join torneo_equipos e on e.id = j.equipo_id join torneos t on t.id = j.torneo_id
                      where j.usuario_id = v_uid and j.estado = 'invitado'
                        and e.estado in ('postulado', 'aceptado') and t.estado in ('inscripcion', 'en_juego')));
end;
$$;

-- ===================== 5. El organizador: crear y editar =====================

create or replace function guardar_torneo(p_id bigint, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  d           jsonb := coalesce(p_datos, '{}'::jsonb);
  v_t         torneos%rowtype;
  v_nombre    text := left(trim(regexp_replace(coalesce(d ->> 'nombre', ''), '\s+', ' ', 'g')), 60);
  v_formato   text := coalesce(d ->> 'formato', '');
  v_modalidad text := coalesce(d ->> 'modalidad', '');
  v_provincia text := left(trim(coalesce(d ->> 'provincia', '')), 40);
  v_localidad text := left(trim(coalesce(d ->> 'localidad', '')), 60);
  v_vuelta    boolean := coalesce(d ->> 'idaYVuelta', '') = 'true' and coalesce(d ->> 'formato', '') = 'liga';
  v_menores   boolean := coalesce(d ->> 'admiteMenores', '') = 'true';
  v_inicio    date;
  v_hasta     date;
  v_cupo      integer;
  v_min       integer;
  v_max       integer;
  v_base      text;
  v_slug      text;
  v_n         integer := 1;
begin
  if v_uid is null or not torneos_visible_para(v_uid) then raise exception 'sin_acceso' using errcode = '42501'; end if;

  begin
    v_inicio := nullif(d ->> 'fechaInicio', '')::date;
    v_hasta  := nullif(d ->> 'inscripcionHasta', '')::date;
    v_cupo   := (d ->> 'cupo')::integer;
    v_min    := (d ->> 'jugadoresMin')::integer;
    v_max    := (d ->> 'jugadoresMax')::integer;
  exception when others then
    raise exception 'datos_invalidos' using errcode = '22023';
  end;
  if length(v_nombre) < 3 or v_formato not in ('liga', 'eliminacion')
     or v_modalidad not in ('futbol5', 'futbol6', 'futbol7', 'futbol8', 'futbol11')
     or v_provincia = '' or v_localidad = ''
     or v_cupo is null or v_cupo not between 2 and 32
     or v_min is null or v_max is null or v_min not between 1 and 30 or v_max not between v_min and 40 then
    raise exception 'datos_invalidos' using errcode = '22023';
  end if;

  if p_id is null then
    if not coalesce((select es_pro from perfiles where id = v_uid), false) then
      raise exception 'solo_plan10' using errcode = '42501';
    end if;
    -- Organiza un mayor de 18: no crea quien tiene cargada una fecha de nacimiento de menor
    if exists (select 1 from perfiles p where p.id = v_uid and p.fecha_nacimiento::text ~ '^\d{4}-\d{2}-\d{2}'
                  and not torneo_mayor(p.fecha_nacimiento::text)) then
      raise exception 'solo_mayores' using errcode = '42501';
    end if;
    if (select count(*) from torneos
         where organizador_id = v_uid and estado in ('borrador', 'inscripcion', 'en_juego')) >= 10 then
      raise exception 'demasiados_torneos' using errcode = '22023';
    end if;
    v_base := torneo_slug(v_nombre);
    -- Las páginas propias de /torneos: un torneo no puede quedarse con su dirección
    if v_base in ('entrar', 'mios', 'organizar') then v_base := 'torneo-' || v_base; end if;
    v_slug := v_base;
    while exists (select 1 from torneos where slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;
    insert into torneos (slug, organizador_id, nombre, descripcion, formato, ida_y_vuelta, modalidad, provincia,
                         localidad, fecha_inicio, inscripcion_hasta, cupo_equipos, jugadores_min, jugadores_max,
                         inscripcion_texto, premios, reglas, contacto, admite_menores)
    values (v_slug, v_uid, v_nombre, nullif(left(trim(coalesce(d ->> 'descripcion', '')), 600), ''), v_formato,
            v_vuelta, v_modalidad, v_provincia, v_localidad, v_inicio, v_hasta, v_cupo, v_min, v_max,
            nullif(left(trim(coalesce(d ->> 'inscripcion', '')), 120), ''),
            nullif(left(trim(coalesce(d ->> 'premios', '')), 200), ''),
            nullif(left(trim(coalesce(d ->> 'reglas', '')), 2000), ''),
            nullif(left(trim(coalesce(d ->> 'contacto', '')), 100), ''), v_menores)
    returning * into v_t;
  else
    select * into v_t from torneos where id = p_id and organizador_id = v_uid for update;
    if not found then raise exception 'no_es_tu_torneo' using errcode = '42501'; end if;
    if v_t.estado in ('terminado', 'cancelado') then raise exception 'torneo_cerrado' using errcode = '22023'; end if;
    -- Con el fixture armado, el formato queda
    if v_t.estado = 'en_juego' and (v_formato <> v_t.formato or v_vuelta <> v_t.ida_y_vuelta) then
      raise exception 'ya_hay_fixture' using errcode = '22023';
    end if;
    if v_cupo < (select count(*) from torneo_equipos where torneo_id = p_id and estado = 'aceptado') then
      raise exception 'cupo_menor_que_equipos' using errcode = '22023';
    end if;
    -- Con equipos anotados no se cambia si admite menores: las listas ya se armaron con esa regla
    if v_menores <> v_t.admite_menores
       and exists (select 1 from torneo_equipos where torneo_id = p_id and estado in ('postulado', 'aceptado')) then
      raise exception 'ya_hay_equipos' using errcode = '22023';
    end if;
    update torneos set
      nombre = v_nombre,
      descripcion = nullif(left(trim(coalesce(d ->> 'descripcion', '')), 600), ''),
      formato = v_formato, ida_y_vuelta = v_vuelta, modalidad = v_modalidad,
      provincia = v_provincia, localidad = v_localidad, fecha_inicio = v_inicio, inscripcion_hasta = v_hasta,
      cupo_equipos = v_cupo, jugadores_min = v_min, jugadores_max = v_max,
      inscripcion_texto = nullif(left(trim(coalesce(d ->> 'inscripcion', '')), 120), ''),
      premios = nullif(left(trim(coalesce(d ->> 'premios', '')), 200), ''),
      reglas = nullif(left(trim(coalesce(d ->> 'reglas', '')), 2000), ''),
      contacto = nullif(left(trim(coalesce(d ->> 'contacto', '')), 100), ''),
      admite_menores = v_menores, actualizado = now()
    where id = p_id
    returning * into v_t;
  end if;
  return jsonb_build_object('id', v_t.id, 'slug', v_t.slug);
end;
$$;

-- Los pasos de un torneo:
--   borrador → inscripcion (lo publica; hace falta el Plan 10) → en_juego (al guardar el fixture) → terminado.
--   De en_juego se vuelve a inscripcion mientras no haya resultados (borra el fixture); de terminado a en_juego para
--   corregir algo; de inscripcion a borrador si nadie se anotó. Cancelado, desde cualquiera menos terminado
create or replace function cambiar_estado_torneo(p_torneo bigint, p_estado text) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_t       torneos%rowtype;
  v_campeon bigint;
  v_admin   record;
begin
  if v_uid is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  select * into v_t from torneos where id = p_torneo and organizador_id = v_uid for update;
  if not found then raise exception 'no_es_tu_torneo' using errcode = '42501'; end if;

  if p_estado = 'inscripcion' and v_t.estado = 'borrador' then
    if not coalesce((select es_pro from perfiles where id = v_uid), false) then
      raise exception 'solo_plan10' using errcode = '42501';
    end if;
  elsif p_estado = 'inscripcion' and v_t.estado = 'en_juego' then
    if exists (select 1 from torneo_partidos where torneo_id = p_torneo and estado = 'jugado') then
      raise exception 'ya_hay_resultados' using errcode = '22023';
    end if;
    delete from torneo_partidos where torneo_id = p_torneo;
  elsif p_estado = 'borrador' and v_t.estado = 'inscripcion' then
    if exists (select 1 from torneo_equipos where torneo_id = p_torneo and estado in ('postulado', 'aceptado')) then
      raise exception 'ya_hay_equipos' using errcode = '22023';
    end if;
  elsif p_estado = 'terminado' and v_t.estado = 'en_juego' then
    if v_t.formato = 'liga' then
      if exists (select 1 from torneo_partidos where torneo_id = p_torneo and estado = 'jugado') then
        select tt.equipo_id into v_campeon from torneo_tabla(p_torneo) tt where tt.puesto = 1;
      end if;
    else
      -- La final: el partido de la última ronda
      select p.ganador_id into v_campeon from torneo_partidos p
       where p.torneo_id = p_torneo order by p.ronda desc, p.orden limit 1;
    end if;
  elsif p_estado = 'en_juego' and v_t.estado = 'terminado' then
    v_campeon := null;
  elsif p_estado = 'cancelado' and v_t.estado <> 'terminado' then
    -- Les avisa a los admins de los equipos anotados
    for v_admin in select distinct e.postulado_por as uid from torneo_equipos e
                    where e.torneo_id = p_torneo and e.estado in ('postulado', 'aceptado') loop
      perform torneo_avisar(v_admin.uid, 'Torneo cancelado', 'El torneo ' || v_t.nombre || ' se canceló.',
                            jsonb_build_object('torneo_id', p_torneo, 'slug', v_t.slug, 'que', 'cancelado'));
    end loop;
  else
    raise exception 'estado_invalido' using errcode = '22023';
  end if;

  update torneos set estado = p_estado, campeon_id = v_campeon, actualizado = now() where id = p_torneo;
  return jsonb_build_object('ok', true, 'estado', p_estado, 'campeon', v_campeon);
end;
$$;

-- Sedes del torneo (hasta 10). p_id null: una nueva
create or replace function guardar_sede_torneo(p_torneo bigint, p_id bigint, p_datos jsonb) returns bigint
language plpgsql security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  d         jsonb := coalesce(p_datos, '{}'::jsonb);
  v_nombre  text := left(trim(coalesce(d ->> 'nombre', '')), 60);
  v_canchas integer;
  v_id      bigint;
begin
  if v_uid is null or not exists (select 1 from torneos where id = p_torneo and organizador_id = v_uid
                                     and estado not in ('terminado', 'cancelado')) then
    raise exception 'no_es_tu_torneo' using errcode = '42501';
  end if;
  begin
    v_canchas := coalesce((d ->> 'canchas')::integer, 1);
  exception when others then
    raise exception 'datos_invalidos' using errcode = '22023';
  end;
  if v_nombre = '' or v_canchas not between 1 and 20 then raise exception 'datos_invalidos' using errcode = '22023'; end if;

  if p_id is null then
    if (select count(*) from torneo_sedes where torneo_id = p_torneo) >= 10 then
      raise exception 'demasiadas_sedes' using errcode = '22023';
    end if;
    insert into torneo_sedes (torneo_id, nombre, direccion, mapa_url, canchas)
    values (p_torneo, v_nombre, nullif(left(trim(coalesce(d ->> 'direccion', '')), 120), ''),
            nullif(left(trim(coalesce(d ->> 'mapa', '')), 300), ''), v_canchas)
    returning id into v_id;
  else
    update torneo_sedes set nombre = v_nombre,
      direccion = nullif(left(trim(coalesce(d ->> 'direccion', '')), 120), ''),
      mapa_url = nullif(left(trim(coalesce(d ->> 'mapa', '')), 300), ''), canchas = v_canchas
    where id = p_id and torneo_id = p_torneo
    returning id into v_id;
    if v_id is null then raise exception 'sin_sede' using errcode = '22023'; end if;
    -- Si ahora tiene menos canchas, los partidos que estaban en una que ya no existe quedan sin cancha
    update torneo_partidos set cancha = null where sede_id = p_id and cancha > v_canchas;
  end if;
  return v_id;
end;
$$;

create or replace function borrar_sede_torneo(p_sede bigint) returns void
language plpgsql security definer set search_path = public
as $$
begin
  delete from torneo_sedes s using torneos t
   where s.id = p_sede and t.id = s.torneo_id and t.organizador_id = auth.uid()
     and t.estado not in ('terminado', 'cancelado');
  if not found then raise exception 'sin_sede' using errcode = '22023'; end if;
end;
$$;

-- Colaboradores: por su nombre de usuario (@usuario). Hasta 10
create or replace function sumar_colaborador_torneo(p_torneo bigint, p_username text) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_t   torneos%rowtype;
  v_p   record;
begin
  select * into v_t from torneos where id = p_torneo and organizador_id = v_uid;
  if v_uid is null or not found then raise exception 'no_es_tu_torneo' using errcode = '42501'; end if;
  select id, nombre into v_p from perfiles
   where lower(username) = lower(trim(leading '@' from trim(coalesce(p_username, '')))) limit 1;
  if not found or v_p.id = v_uid then return jsonb_build_object('ok', false, 'motivo', 'sin_usuario'); end if;
  if (select count(*) from torneo_colaboradores where torneo_id = p_torneo) >= 10 then
    return jsonb_build_object('ok', false, 'motivo', 'demasiados');
  end if;
  insert into torneo_colaboradores (torneo_id, usuario_id) values (p_torneo, v_p.id) on conflict do nothing;
  if found then
    perform torneo_avisar(v_p.id, 'Colaborás en un torneo',
                          'Te sumaron para cargar los resultados de ' || v_t.nombre || '.',
                          jsonb_build_object('torneo_id', p_torneo, 'slug', v_t.slug, 'que', 'colaborador'));
  end if;
  return jsonb_build_object('ok', true, 'nombre', torneo_nombre(v_p.nombre, true));
end;
$$;

create or replace function quitar_colaborador_torneo(p_torneo bigint, p_usuario uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from torneos where id = p_torneo and organizador_id = auth.uid()) then
    raise exception 'no_es_tu_torneo' using errcode = '42501';
  end if;
  delete from torneo_colaboradores where torneo_id = p_torneo and usuario_id = p_usuario;
end;
$$;

-- ===================== 6. Los equipos: postular, la lista y las respuestas =====================

-- El admin de un grupo lo postula con su lista de buena fe, o cambia la lista de un equipo ya anotado (mientras la
-- inscripción está abierta). Devuelve ok o el motivo: inscripcion_cerrada, cantidad, no_son_del_grupo, edad (con los
-- nombres de los que no pueden por ser menores o no tener la fecha de nacimiento) u otro_equipo (con los nombres)
create or replace function postular_grupo_torneo(p_torneo bigint, p_grupo integer, p_jugadores uuid[]) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_t      torneos%rowtype;
  v_g      record;
  v_e      torneo_equipos%rowtype;
  v_ids    uuid[];
  v_malos  jsonb;
  v_nueva  boolean := false;
  v_j      uuid;
  v_estado text;
  v_nombre text;
begin
  if v_uid is null or not torneos_visible_para(v_uid) then raise exception 'sin_acceso' using errcode = '42501'; end if;
  select * into v_t from torneos where id = p_torneo for update;
  if not found or v_t.estado <> 'inscripcion'
     or (v_t.inscripcion_hasta is not null and v_t.inscripcion_hasta < torneos_hoy()) then
    return jsonb_build_object('ok', false, 'motivo', 'inscripcion_cerrada');
  end if;
  select g.id, g.nombre, g.foto_url into v_g from grupos g
   where g.id = p_grupo and g.admin_id::text = v_uid::text and g.activo is distinct from false;
  if not found then raise exception 'solo_el_admin' using errcode = '42501'; end if;
  v_nombre := coalesce(nullif(left(trim(v_g.nombre), 60), ''), 'Equipo');

  select coalesce(array_agg(distinct u), '{}'::uuid[]) into v_ids
    from unnest(coalesce(p_jugadores, '{}'::uuid[])) u where u is not null;
  if cardinality(v_ids) < v_t.jugadores_min or cardinality(v_ids) > v_t.jugadores_max then
    return jsonb_build_object('ok', false, 'motivo', 'cantidad', 'min', v_t.jugadores_min, 'max', v_t.jugadores_max);
  end if;
  if exists (select 1 from unnest(v_ids) u where not torneo_integrante(p_grupo, u)) then
    return jsonb_build_object('ok', false, 'motivo', 'no_son_del_grupo');
  end if;
  if not v_t.admite_menores then
    select jsonb_agg(torneo_nombre(p.nombre, true)) into v_malos
      from unnest(v_ids) u left join perfiles p on p.id = u
     where not torneo_mayor(p.fecha_nacimiento::text);
    if v_malos is not null then return jsonb_build_object('ok', false, 'motivo', 'edad', 'jugadores', v_malos); end if;
  end if;
  select jsonb_agg(torneo_nombre(p.nombre, true)) into v_malos
    from torneo_jugadores j join torneo_equipos e on e.id = j.equipo_id left join perfiles p on p.id = j.usuario_id
   where j.torneo_id = p_torneo and j.usuario_id = any (v_ids) and j.estado <> 'rechazado'
     and e.grupo_id is distinct from p_grupo;
  if v_malos is not null then return jsonb_build_object('ok', false, 'motivo', 'otro_equipo', 'jugadores', v_malos); end if;

  select * into v_e from torneo_equipos where torneo_id = p_torneo and grupo_id = p_grupo for update;
  if not found then
    insert into torneo_equipos (torneo_id, grupo_id, nombre, escudo_url, postulado_por)
    values (p_torneo, p_grupo, v_nombre, v_g.foto_url, v_uid)
    returning * into v_e;
    v_nueva := true;
  elsif v_e.estado in ('rechazado', 'retirado') then
    update torneo_equipos
       set estado = 'postulado', nombre = v_nombre, escudo_url = v_g.foto_url, postulado_por = v_uid, motivo = null,
           creado = now(), respondido = null
     where id = v_e.id
    returning * into v_e;
    v_nueva := true;
  else
    update torneo_equipos set nombre = v_nombre, escudo_url = v_g.foto_url, postulado_por = v_uid where id = v_e.id;
  end if;

  -- La lista: salen los que ya no están y entran los nuevos, que tienen que aceptar (el admin, si se anota, ya aceptó)
  delete from torneo_jugadores where equipo_id = v_e.id and usuario_id <> all (v_ids);
  foreach v_j in array v_ids loop
    select estado into v_estado from torneo_jugadores where equipo_id = v_e.id and usuario_id = v_j;
    if not found then
      insert into torneo_jugadores (equipo_id, torneo_id, usuario_id, estado, respondido)
      values (v_e.id, p_torneo, v_j, case when v_j = v_uid then 'aceptado' else 'invitado' end,
              case when v_j = v_uid then now() end);
    elsif v_estado = 'rechazado' then
      update torneo_jugadores set estado = 'invitado', respondido = null where equipo_id = v_e.id and usuario_id = v_j;
    else
      continue;
    end if;
    perform torneo_avisar(v_j, 'Te anotaron en un torneo',
                          v_nombre || ' te sumó a su lista para ' || v_t.nombre || '. Entrá a Torneos para aceptar.',
                          jsonb_build_object('torneo_id', p_torneo, 'slug', v_t.slug, 'que', 'lista', 'equipo_id', v_e.id));
  end loop;

  if v_nueva then
    perform torneo_avisar(v_t.organizador_id, 'Se postuló un equipo',
                          v_nombre || ' quiere jugar ' || v_t.nombre || '.',
                          jsonb_build_object('torneo_id', p_torneo, 'slug', v_t.slug, 'que', 'postulacion', 'equipo_id', v_e.id));
  end if;
  return jsonb_build_object('ok', true, 'equipo', v_e.id, 'estado', v_e.estado);
end;
$$;

-- El admin retira a su equipo (con la inscripción abierta)
create or replace function retirar_equipo_torneo(p_equipo bigint) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_e   record;
begin
  select e.id, e.nombre, e.estado, t.estado as torneo_estado, t.nombre as torneo, t.slug, t.id as torneo_id,
         t.organizador_id
    into v_e
    from torneo_equipos e join torneos t on t.id = e.torneo_id join grupos g on g.id = e.grupo_id
   where e.id = p_equipo and g.admin_id::text = v_uid::text
   for update of e;
  if v_uid is null or not found then raise exception 'solo_el_admin' using errcode = '42501'; end if;
  if v_e.torneo_estado <> 'inscripcion' or v_e.estado not in ('postulado', 'aceptado') then
    return jsonb_build_object('ok', false, 'motivo', 'inscripcion_cerrada');
  end if;
  update torneo_equipos set estado = 'retirado', respondido = now() where id = p_equipo;
  delete from torneo_jugadores where equipo_id = p_equipo;
  perform torneo_avisar(v_e.organizador_id, 'Un equipo se bajó', v_e.nombre || ' se bajó de ' || v_e.torneo || '.',
                        jsonb_build_object('torneo_id', v_e.torneo_id, 'slug', v_e.slug, 'que', 'retiro'));
  return jsonb_build_object('ok', true);
end;
$$;

-- El jugador acepta o no estar en la lista. Ya aceptado, se puede bajar mientras la inscripción está abierta
create or replace function responder_lista_torneo(p_equipo bigint, p_acepta boolean) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_j   record;
begin
  if v_uid is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  select j.estado, t.estado as torneo_estado into v_j
    from torneo_jugadores j join torneos t on t.id = j.torneo_id
   where j.equipo_id = p_equipo and j.usuario_id = v_uid
   for update of j;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'sin_invitacion'); end if;

  if p_acepta and v_j.estado = 'invitado' then
    update torneo_jugadores set estado = 'aceptado', respondido = now() where equipo_id = p_equipo and usuario_id = v_uid;
  elsif not p_acepta and (v_j.estado = 'invitado' or (v_j.estado = 'aceptado' and v_j.torneo_estado = 'inscripcion')) then
    update torneo_jugadores set estado = 'rechazado', respondido = now() where equipo_id = p_equipo and usuario_id = v_uid;
  else
    return jsonb_build_object('ok', false, 'motivo', 'no_se_puede');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- El organizador acepta o rechaza a un equipo (también puede sacar a uno ya aceptado), con la inscripción abierta
create or replace function responder_postulacion_torneo(p_equipo bigint, p_acepta boolean, p_motivo text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_e   torneo_equipos%rowtype;
  v_t   torneos%rowtype;
begin
  -- Primero el torneo y después el equipo, en el mismo orden que postular_grupo_torneo
  select t.* into v_t from torneos t join torneo_equipos e on e.torneo_id = t.id
   where e.id = p_equipo and t.organizador_id = v_uid
   for update of t;
  if v_uid is null or not found then raise exception 'no_es_tu_torneo' using errcode = '42501'; end if;
  select e.* into v_e from torneo_equipos e where e.id = p_equipo for update;
  if v_t.estado <> 'inscripcion' or v_e.estado not in ('postulado', 'aceptado') then
    return jsonb_build_object('ok', false, 'motivo', 'no_se_puede');
  end if;

  if p_acepta then
    if v_e.estado = 'aceptado' then return jsonb_build_object('ok', true); end if;
    if (select count(*) from torneo_equipos where torneo_id = v_t.id and estado = 'aceptado') >= v_t.cupo_equipos then
      return jsonb_build_object('ok', false, 'motivo', 'cupo_completo');
    end if;
    update torneo_equipos set estado = 'aceptado', motivo = null, respondido = now() where id = p_equipo;
    perform torneo_avisar(v_e.postulado_por, 'Tu equipo entró al torneo',
                          v_e.nombre || ' fue aceptado en ' || v_t.nombre || '.',
                          jsonb_build_object('torneo_id', v_t.id, 'slug', v_t.slug, 'que', 'aceptado', 'equipo_id', p_equipo));
  else
    update torneo_equipos
       set estado = 'rechazado', motivo = nullif(left(trim(coalesce(p_motivo, '')), 200), ''), respondido = now()
     where id = p_equipo;
    delete from torneo_jugadores where equipo_id = p_equipo;
    perform torneo_avisar(v_e.postulado_por, 'Tu equipo no entró al torneo',
                          v_e.nombre || ' no fue aceptado en ' || v_t.nombre || '.',
                          jsonb_build_object('torneo_id', v_t.id, 'slug', v_t.slug, 'que', 'rechazado', 'equipo_id', p_equipo));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ===================== 7. El fixture y los resultados =====================

-- Guarda el fixture que arma la web (lib/torneos-fixture.ts) con los equipos aceptados y pasa el torneo a en_juego.
-- Se puede rehacer mientras no haya resultados. Cada partido: { ronda, orden, local, visitante, sigue: { ronda,
-- orden, lado } }; en la eliminación, local o visitante van vacíos cuando salen de un partido anterior.
-- Las postulaciones sin responder quedan afuera
create or replace function guardar_fixture_torneo(p_torneo bigint, p_partidos jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_t   torneos%rowtype;
  v_ids bigint[];
  v_n   integer;
begin
  select * into v_t from torneos where id = p_torneo and organizador_id = v_uid for update;
  if v_uid is null or not found then raise exception 'no_es_tu_torneo' using errcode = '42501'; end if;
  if v_t.estado not in ('inscripcion', 'en_juego') then raise exception 'estado_invalido' using errcode = '22023'; end if;
  if exists (select 1 from torneo_partidos where torneo_id = p_torneo and estado = 'jugado') then
    raise exception 'ya_hay_resultados' using errcode = '22023';
  end if;
  select coalesce(array_agg(id), '{}'::bigint[]) into v_ids
    from torneo_equipos where torneo_id = p_torneo and estado = 'aceptado';
  if cardinality(v_ids) < 2 then raise exception 'faltan_equipos' using errcode = '22023'; end if;
  if jsonb_typeof(p_partidos) is distinct from 'array' or jsonb_array_length(p_partidos) not between 1 and 2000 then
    raise exception 'fixture_invalido' using errcode = '22023';
  end if;

  begin
    select count(*) into v_n from jsonb_array_elements(p_partidos) x
     where coalesce(x ->> 'ronda', '') !~ '^[1-9]\d{0,2}$' or coalesce(x ->> 'orden', '') !~ '^[1-9]\d{0,2}$'
        or (x ->> 'local' is not null and (x ->> 'local')::bigint <> all (v_ids))
        or (x ->> 'visitante' is not null and (x ->> 'visitante')::bigint <> all (v_ids))
        or (x ->> 'local') = (x ->> 'visitante')
        or (v_t.formato = 'liga' and (x ->> 'local' is null or x ->> 'visitante' is null));
  exception when others then
    raise exception 'fixture_invalido' using errcode = '22023';
  end;
  if v_n > 0 or (select count(*) from (select distinct x ->> 'ronda', x ->> 'orden'
                                          from jsonb_array_elements(p_partidos) x) s) <> jsonb_array_length(p_partidos) then
    raise exception 'fixture_invalido' using errcode = '22023';
  end if;

  delete from torneo_partidos where torneo_id = p_torneo;
  insert into torneo_partidos (torneo_id, fase, ronda, orden, local_id, visitante_id)
  select p_torneo, v_t.formato, (x ->> 'ronda')::integer, (x ->> 'orden')::integer,
         (x ->> 'local')::bigint, (x ->> 'visitante')::bigint
    from jsonb_array_elements(p_partidos) x;

  update torneo_partidos p set sigue_en = s.id, sigue_como = x.lado
    from (select (y ->> 'ronda')::integer as ronda, (y ->> 'orden')::integer as orden,
                 (y -> 'sigue' ->> 'ronda')::integer as sr, (y -> 'sigue' ->> 'orden')::integer as so,
                 y -> 'sigue' ->> 'lado' as lado
            from jsonb_array_elements(p_partidos) y where jsonb_typeof(y -> 'sigue') = 'object') x
    join torneo_partidos s on s.torneo_id = p_torneo and s.ronda = x.sr and s.orden = x.so
   where p.torneo_id = p_torneo and p.ronda = x.ronda and p.orden = x.orden and x.lado in ('local', 'visitante')
     and v_t.formato = 'eliminacion';

  delete from torneo_jugadores j using torneo_equipos e
   where e.id = j.equipo_id and e.torneo_id = p_torneo and e.estado = 'postulado';
  update torneo_equipos set estado = 'rechazado', motivo = 'La inscripción cerró', respondido = now()
   where torneo_id = p_torneo and estado = 'postulado';
  update torneos set estado = 'en_juego', actualizado = now() where id = p_torneo;
  return jsonb_build_object('ok', true, 'partidos', jsonb_array_length(p_partidos));
end;
$$;

-- Día, hora, sede y cancha de un partido. Que no se pisen dos partidos lo avisa la web: acá no se frena
create or replace function programar_partido_torneo(p_partido bigint, p_fecha date, p_hora time, p_sede bigint,
                                                    p_cancha integer) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_torneo bigint;
begin
  select p.torneo_id into v_torneo
    from torneo_partidos p join torneos t on t.id = p.torneo_id
   where p.id = p_partido and t.organizador_id = auth.uid() and t.estado = 'en_juego';
  if not found then raise exception 'no_es_tu_torneo' using errcode = '42501'; end if;
  if p_sede is not null and not exists (
       select 1 from torneo_sedes s where s.id = p_sede and s.torneo_id = v_torneo
          and (p_cancha is null or p_cancha between 1 and s.canchas)) then
    raise exception 'sede_invalida' using errcode = '22023';
  end if;
  update torneo_partidos
     set fecha = p_fecha, hora = p_hora, sede_id = p_sede, cancha = case when p_sede is null then null else p_cancha end
   where id = p_partido;
end;
$$;

-- Carga (o corrige) el resultado de un partido: lo hacen el organizador y sus colaboradores.
-- p_stats: [{ usuario, goles, amarillas, rojas }] con los que jugaron (aceptados en la lista de uno de los dos
-- equipos); sus goles no pueden pasar los del equipo (el resto son en contra o sin anotar).
-- En la eliminación no hay empate: con el mismo marcador van los penales, y el ganador pasa al partido que sigue
create or replace function cargar_resultado_torneo(p_partido bigint, p_goles_local integer, p_goles_visitante integer,
                                                   p_penales_local integer default null,
                                                   p_penales_visitante integer default null,
                                                   p_stats jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_p        torneo_partidos%rowtype;
  v_sig      torneo_partidos%rowtype;
  v_ganador  bigint;
  v_stats    jsonb := coalesce(p_stats, '[]'::jsonb);
  v_n        integer;
  v_distinto integer;
  v_ajenos   integer;
  v_fuera    integer;
  v_gl       integer;
  v_gv       integer;
begin
  if v_uid is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  select * into v_p from torneo_partidos where id = p_partido for update;
  if not found then raise exception 'sin_partido' using errcode = '22023'; end if;
  if not torneo_puede_cargar(v_p.torneo_id, v_uid) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if (select estado from torneos where id = v_p.torneo_id) <> 'en_juego' then
    raise exception 'torneo_no_en_juego' using errcode = '22023';
  end if;
  if v_p.local_id is null or v_p.visitante_id is null then raise exception 'faltan_equipos' using errcode = '22023'; end if;
  if p_goles_local is null or p_goles_visitante is null
     or p_goles_local not between 0 and 99 or p_goles_visitante not between 0 and 99 then
    raise exception 'resultado_invalido' using errcode = '22023';
  end if;

  if v_p.fase = 'eliminacion' then
    if p_goles_local = p_goles_visitante then
      if p_penales_local is null or p_penales_visitante is null or p_penales_local = p_penales_visitante
         or p_penales_local not between 0 and 99 or p_penales_visitante not between 0 and 99 then
        raise exception 'faltan_penales' using errcode = '22023';
      end if;
      v_ganador := case when p_penales_local > p_penales_visitante then v_p.local_id else v_p.visitante_id end;
    else
      p_penales_local := null;
      p_penales_visitante := null;
      v_ganador := case when p_goles_local > p_goles_visitante then v_p.local_id else v_p.visitante_id end;
    end if;
    if v_p.sigue_en is not null then
      select * into v_sig from torneo_partidos where id = v_p.sigue_en for update;
      -- Si el partido que sigue ya se jugó, no se le cambia un equipo
      if v_sig.estado = 'jugado' and v_ganador is distinct from
           (case when v_p.sigue_como = 'local' then v_sig.local_id else v_sig.visitante_id end) then
        raise exception 'siguiente_ya_jugado' using errcode = '22023';
      end if;
    end if;
  else
    p_penales_local := null;
    p_penales_visitante := null;
    v_ganador := case when p_goles_local > p_goles_visitante then v_p.local_id
                      when p_goles_visitante > p_goles_local then v_p.visitante_id end;
  end if;

  if jsonb_typeof(v_stats) is distinct from 'array' or jsonb_array_length(v_stats) > 80 then
    raise exception 'stats_invalidas' using errcode = '22023';
  end if;
  begin
    select count(*), count(distinct s.usuario), count(*) filter (where j.equipo_id is null),
           count(*) filter (where s.goles not between 0 and 30 or s.amarillas not between 0 and 2
                               or s.rojas not between 0 and 1),
           coalesce(sum(s.goles) filter (where j.equipo_id = v_p.local_id), 0),
           coalesce(sum(s.goles) filter (where j.equipo_id = v_p.visitante_id), 0)
      into v_n, v_distinto, v_ajenos, v_fuera, v_gl, v_gv
      from (select (x ->> 'usuario')::uuid as usuario, coalesce((x ->> 'goles')::integer, 0) as goles,
                   coalesce((x ->> 'amarillas')::integer, 0) as amarillas, coalesce((x ->> 'rojas')::integer, 0) as rojas
              from jsonb_array_elements(v_stats) x) s
      left join torneo_jugadores j on j.usuario_id = s.usuario and j.estado = 'aceptado'
                                  and j.equipo_id in (v_p.local_id, v_p.visitante_id);
  exception when others then
    raise exception 'stats_invalidas' using errcode = '22023';
  end;
  if v_n <> v_distinto or v_ajenos > 0 or v_fuera > 0 or v_gl > p_goles_local or v_gv > p_goles_visitante then
    raise exception 'stats_invalidas' using errcode = '22023';
  end if;

  delete from torneo_estadisticas where partido_id = p_partido;
  insert into torneo_estadisticas (partido_id, torneo_id, equipo_id, usuario_id, goles, amarillas, rojas)
  select p_partido, v_p.torneo_id, j.equipo_id, s.usuario, s.goles, s.amarillas, s.rojas
    from (select (x ->> 'usuario')::uuid as usuario, coalesce((x ->> 'goles')::integer, 0) as goles,
                 coalesce((x ->> 'amarillas')::integer, 0) as amarillas, coalesce((x ->> 'rojas')::integer, 0) as rojas
            from jsonb_array_elements(v_stats) x) s
    join torneo_jugadores j on j.usuario_id = s.usuario and j.estado = 'aceptado'
                           and j.equipo_id in (v_p.local_id, v_p.visitante_id);

  update torneo_partidos
     set estado = 'jugado', goles_local = p_goles_local, goles_visitante = p_goles_visitante,
         penales_local = p_penales_local, penales_visitante = p_penales_visitante, ganador_id = v_ganador,
         cargado_por = v_uid, cargado = now()
   where id = p_partido;
  if v_p.fase = 'eliminacion' and v_p.sigue_en is not null then
    update torneo_partidos
       set local_id = case when v_p.sigue_como = 'local' then v_ganador else local_id end,
           visitante_id = case when v_p.sigue_como = 'visitante' then v_ganador else visitante_id end
     where id = v_p.sigue_en;
  end if;
  return jsonb_build_object('ok', true, 'ganador', v_ganador);
end;
$$;

-- Borra un resultado cargado por error: el partido vuelve a pendiente
create or replace function borrar_resultado_torneo(p_partido bigint) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_p   torneo_partidos%rowtype;
begin
  if v_uid is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  select * into v_p from torneo_partidos where id = p_partido for update;
  if not found or v_p.estado <> 'jugado' then raise exception 'sin_partido' using errcode = '22023'; end if;
  if not torneo_puede_cargar(v_p.torneo_id, v_uid) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if (select estado from torneos where id = v_p.torneo_id) <> 'en_juego' then
    raise exception 'torneo_no_en_juego' using errcode = '22023';
  end if;
  if v_p.sigue_en is not null then
    if exists (select 1 from torneo_partidos where id = v_p.sigue_en and estado = 'jugado') then
      raise exception 'siguiente_ya_jugado' using errcode = '22023';
    end if;
    update torneo_partidos
       set local_id = case when v_p.sigue_como = 'local' then null else local_id end,
           visitante_id = case when v_p.sigue_como = 'visitante' then null else visitante_id end
     where id = v_p.sigue_en;
  end if;
  delete from torneo_estadisticas where partido_id = p_partido;
  update torneo_partidos
     set estado = 'pendiente', goles_local = null, goles_visitante = null, penales_local = null,
         penales_visitante = null, ganador_id = null, cargado_por = null, cargado = null
   where id = p_partido;
  return jsonb_build_object('ok', true);
end;
$$;

-- ===================== 8. El destacado y el afiche =====================

-- Para el servidor (revenuecat-webhook): anota una compra del destacado. Devuelve si era nueva
create or replace function acreditar_destacado_torneo(p_usuario uuid, p_proveedor text, p_id_externo text,
                                                      p_producto text, p_comprado timestamptz, p_sandbox boolean)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if p_usuario is null or coalesce(p_id_externo, '') = ''
     or not exists (select 1 from perfiles where id = p_usuario) then
    return false;
  end if;
  insert into torneo_destacados (usuario_id, proveedor, id_externo, producto, comprado, sandbox)
  values (p_usuario, p_proveedor, p_id_externo, p_producto, coalesce(p_comprado, now()), coalesce(p_sandbox, false))
  on conflict (proveedor, id_externo) do nothing;
  return found;
end;
$$;

-- Para el servidor: la tienda devolvió la plata de una compra. Si ya estaba usada, el torneo deja de estar destacado
create or replace function revertir_destacado_torneo(p_proveedor text, p_id_externo text) returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_d torneo_destacados%rowtype;
begin
  update torneo_destacados set revertido = now()
   where proveedor = p_proveedor and id_externo = p_id_externo and revertido is null
  returning * into v_d;
  if not found then return false; end if;
  if v_d.torneo_id is not null
     and not exists (select 1 from torneo_destacados
                      where torneo_id = v_d.torneo_id and revertido is null and id <> v_d.id) then
    update torneos set destacado_desde = null, flyer_intentos = 0, actualizado = now() where id = v_d.torneo_id;
  end if;
  return true;
end;
$$;

-- El organizador usa un crédito en un torneo: queda destacado y con 3 afiches para generar
create or replace function usar_destacado_torneo(p_torneo bigint) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id  bigint;
begin
  if v_uid is null or not exists (select 1 from torneos where id = p_torneo and organizador_id = v_uid
                                     and estado <> 'cancelado') then
    raise exception 'no_es_tu_torneo' using errcode = '42501';
  end if;
  select id into v_id from torneo_destacados
   where usuario_id = v_uid and torneo_id is null and revertido is null
   order by comprado limit 1
   for update skip locked;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'sin_credito'); end if;
  update torneo_destacados set torneo_id = p_torneo, usado = now() where id = v_id;
  update torneos
     set destacado_desde = coalesce(destacado_desde, now()), flyer_intentos = flyer_intentos + 3, actualizado = now()
   where id = p_torneo;
  return jsonb_build_object('ok', true);
end;
$$;

-- Pide un afiche (gasta uno de los intentos). Lo genera la función generar-flyer con el id que devuelve
create or replace function pedir_flyer_torneo(p_torneo bigint, p_opciones jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_t   torneos%rowtype;
  v_opc jsonb := coalesce(p_opciones, '{}'::jsonb);
  v_id  bigint;
  v_n   integer;
begin
  select * into v_t from torneos where id = p_torneo and organizador_id = v_uid for update;
  if v_uid is null or not found then raise exception 'no_es_tu_torneo' using errcode = '42501'; end if;
  if v_t.destacado_desde is null then return jsonb_build_object('ok', false, 'motivo', 'sin_destacado'); end if;
  if exists (select 1 from torneo_flyers where torneo_id = p_torneo
               and (estado = 'pendiente' or estado = 'generando') and actualizado > now() - interval '15 minutes') then
    return jsonb_build_object('ok', false, 'motivo', 'en_curso');
  end if;
  if jsonb_typeof(v_opc -> 'colores') is distinct from 'array'
     or jsonb_array_length(v_opc -> 'colores') not between 1 and 3
     or exists (select 1 from jsonb_array_elements_text(v_opc -> 'colores') c where not torneo_color_valido(c))
     or coalesce(v_opc ->> 'estilo', '') not in ('clasico', 'moderno', 'barrio') then
    raise exception 'opciones_invalidas' using errcode = '22023';
  end if;

  -- Los que quedaron colgados hace más de 15 minutos (la función se cortó) se cierran y devuelven su intento
  with colgados as (
    update torneo_flyers set estado = 'fallido', error = 'Se cortó', actualizado = now()
     where torneo_id = p_torneo and estado in ('pendiente', 'generando')
    returning 1)
  select count(*) into v_n from colgados;
  v_t.flyer_intentos := v_t.flyer_intentos + v_n;
  if v_t.flyer_intentos <= 0 then return jsonb_build_object('ok', false, 'motivo', 'sin_intentos'); end if;
  update torneos set flyer_intentos = v_t.flyer_intentos - 1, actualizado = now() where id = p_torneo;
  insert into torneo_flyers (torneo_id, pedido_por, opciones)
  values (p_torneo, v_uid, jsonb_build_object('colores', v_opc -> 'colores', 'estilo', v_opc ->> 'estilo'))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'quedan', v_t.flyer_intentos - 1);
end;
$$;

-- Para generar-flyer (solo el servidor): toma el pedido y devuelve lo que hace falta para dibujarlo, o null
create or replace function tomar_flyer_torneo(p_flyer bigint, p_uid uuid) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_f torneo_flyers%rowtype;
begin
  update torneo_flyers f set estado = 'generando', actualizado = now()
   where f.id = p_flyer and f.estado = 'pendiente'
     and exists (select 1 from torneos t where t.id = f.torneo_id and t.organizador_id = p_uid)
  returning * into v_f;
  if not found then return null; end if;
  return (select jsonb_build_object('id', v_f.id, 'torneo', t.id, 'slug', t.slug, 'nombre', t.nombre,
                                    'formato', t.formato, 'modalidad', t.modalidad, 'localidad', t.localidad,
                                    'provincia', t.provincia, 'opciones', v_f.opciones)
            from torneos t where t.id = v_f.torneo_id);
end;
$$;

-- Para generar-flyer (solo el servidor): cierra el pedido. Con imagen, pasa a ser el afiche del torneo; sin imagen,
-- falla y el torneo recupera el intento
create or replace function cerrar_flyer_torneo(p_flyer bigint, p_imagen text, p_error text default null) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_f torneo_flyers%rowtype;
begin
  select * into v_f from torneo_flyers where id = p_flyer and estado = 'generando' for update;
  if not found then return; end if;
  if p_imagen is not null then
    update torneo_flyers set estado = 'listo', imagen_url = p_imagen, actualizado = now() where id = p_flyer;
    update torneos set flyer_url = p_imagen, actualizado = now() where id = v_f.torneo_id;
  else
    update torneo_flyers set estado = 'fallido', error = left(p_error, 500), actualizado = now() where id = p_flyer;
    update torneos set flyer_intentos = flyer_intentos + 1, actualizado = now() where id = v_f.torneo_id;
  end if;
end;
$$;

-- Entre los afiches ya hechos, cuál se muestra
create or replace function elegir_flyer_torneo(p_flyer bigint) returns void
language plpgsql security definer set search_path = public
as $$
begin
  update torneos t set flyer_url = f.imagen_url, actualizado = now()
    from torneo_flyers f
   where f.id = p_flyer and f.estado = 'listo' and t.id = f.torneo_id and t.organizador_id = auth.uid();
  if not found then raise exception 'sin_flyer' using errcode = '22023'; end if;
end;
$$;

-- ===================== 9. Lo que leen las páginas =====================

-- El listado público: primero los que tienen la inscripción abierta, después los que se están jugando y al final
-- los terminados; dentro de cada grupo, primero los destacados con afiche y después del último al primero
create or replace function torneos_publicos() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not torneos_visible_para(auth.uid()) then return null; end if;
  return (select coalesce(jsonb_agg(x.fila order by x.grupo, x.con_flyer desc, x.creado desc), '[]'::jsonb) from (
    select jsonb_build_object(
             'slug', t.slug, 'nombre', t.nombre, 'formato', t.formato, 'modalidad', t.modalidad,
             'provincia', t.provincia, 'localidad', t.localidad, 'fechaInicio', t.fecha_inicio,
             'inscripcionHasta', t.inscripcion_hasta, 'cupo', t.cupo_equipos, 'estado', t.estado,
             'inscripcionAbierta', t.estado = 'inscripcion'
                                   and (t.inscripcion_hasta is null or t.inscripcion_hasta >= torneos_hoy()),
             'equipos', (select count(*) from torneo_equipos e where e.torneo_id = t.id and e.estado = 'aceptado'),
             'flyer', case when t.destacado_desde is not null then t.flyer_url end,
             'campeon', (select e.nombre from torneo_equipos e where e.id = t.campeon_id),
             'creado', t.creado) as fila,
           case t.estado when 'inscripcion' then 0 when 'en_juego' then 1 else 2 end as grupo,
           (t.destacado_desde is not null and t.flyer_url is not null) as con_flyer,
           t.creado
      from torneos t
     where t.estado in ('inscripcion', 'en_juego', 'terminado')
     order by t.creado desc limit 500) x);
end;
$$;

-- La página pública de un torneo (null si no existe o no se ve). «yo» dice qué es quien mira
create or replace function torneo_publico(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_t        torneos%rowtype;
  v_organiza boolean;
  v_equipo   bigint;
begin
  if not torneos_visible_para(v_uid) then return null; end if;
  select * into v_t from torneos where slug = lower(coalesce(p_slug, ''));
  if not found then return null; end if;
  v_organiza := v_uid is not null and torneo_puede_cargar(v_t.id, v_uid);
  if v_t.estado = 'borrador' and not v_organiza then return null; end if;
  if v_uid is not null then
    select j.equipo_id into v_equipo from torneo_jugadores j
     where j.torneo_id = v_t.id and j.usuario_id = v_uid and j.estado <> 'rechazado' limit 1;
  end if;
  return torneo_detalle(v_t.id, false, v_equipo)
      || jsonb_build_object('yo', jsonb_build_object('sesion', v_uid is not null, 'organiza', v_organiza,
                                                     'dueno', v_uid is not null and v_t.organizador_id = v_uid,
                                                     'equipo', v_equipo));
end;
$$;

-- La pantalla «Torneos» del jugador: las listas que esperan su respuesta, los torneos que juega y jugó (con sus
-- números), los equipos de los grupos que administra y los torneos con la inscripción abierta
create or replace function mis_torneos() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not torneos_visible_para(v_uid) then
    return jsonb_build_object('visible', false, 'sesion', v_uid is not null);
  end if;
  return jsonb_build_object(
    'visible', true,
    'esPro', coalesce((select es_pro from perfiles where id = v_uid), false),
    'organiza', (select count(*) from torneos t where t.estado <> 'cancelado'
                    and (t.organizador_id = v_uid
                         or exists (select 1 from torneo_colaboradores c where c.torneo_id = t.id and c.usuario_id = v_uid))),
    'invitaciones', (select coalesce(jsonb_agg(jsonb_build_object(
          'equipo', e.id, 'equipoNombre', e.nombre, 'torneo', t.nombre, 'slug', t.slug,
          'localidad', t.localidad, 'provincia', t.provincia) order by j.creado desc), '[]'::jsonb)
        from torneo_jugadores j join torneo_equipos e on e.id = j.equipo_id join torneos t on t.id = j.torneo_id
       where j.usuario_id = v_uid and j.estado = 'invitado' and e.estado in ('postulado', 'aceptado')
         and t.estado in ('inscripcion', 'en_juego')),
    'torneos', (select coalesce(jsonb_agg(x.fila order by x.grupo, x.creado desc), '[]'::jsonb) from (
        select jsonb_build_object(
                 'slug', t.slug, 'nombre', t.nombre, 'estado', t.estado, 'formato', t.formato,
                 'modalidad', t.modalidad, 'localidad', t.localidad, 'provincia', t.provincia,
                 'flyer', case when t.destacado_desde is not null then t.flyer_url end,
                 'equipo', jsonb_build_object('id', e.id, 'nombre', e.nombre,
                                              'escudo', coalesce(g.foto_url, e.escudo_url), 'estado', e.estado),
                 'campeon', t.campeon_id is not null and t.campeon_id = e.id,
                 'puesto', case when t.formato = 'liga' and t.estado in ('en_juego', 'terminado')
                                then (select tt.puesto from torneo_tabla(t.id) tt where tt.equipo_id = e.id) end,
                 'pj', (select count(*) from torneo_estadisticas s where s.torneo_id = t.id and s.usuario_id = v_uid),
                 'goles', (select coalesce(sum(s.goles), 0) from torneo_estadisticas s
                            where s.torneo_id = t.id and s.usuario_id = v_uid),
                 'amarillas', (select coalesce(sum(s.amarillas), 0) from torneo_estadisticas s
                                where s.torneo_id = t.id and s.usuario_id = v_uid),
                 'rojas', (select coalesce(sum(s.rojas), 0) from torneo_estadisticas s
                            where s.torneo_id = t.id and s.usuario_id = v_uid),
                 'proximo', (select jsonb_build_object('ronda', p.ronda, 'fecha', p.fecha,
                                                       'hora', to_char(p.hora, 'HH24:MI'), 'rival', r.nombre,
                                                       'sede', sd.nombre, 'direccion', sd.direccion, 'cancha', p.cancha)
                               from torneo_partidos p
                               left join torneo_equipos r
                                 on r.id = case when p.local_id = e.id then p.visitante_id else p.local_id end
                               left join torneo_sedes sd on sd.id = p.sede_id
                              where p.torneo_id = t.id and p.estado = 'pendiente'
                                and (p.local_id = e.id or p.visitante_id = e.id)
                              order by p.fecha nulls last, p.hora nulls last, p.ronda, p.orden limit 1)) as fila,
               case t.estado when 'en_juego' then 0 when 'inscripcion' then 1 else 2 end as grupo,
               t.creado
          from torneo_jugadores j
          join torneo_equipos e on e.id = j.equipo_id
          join torneos t on t.id = j.torneo_id
          left join grupos g on g.id = e.grupo_id
         where j.usuario_id = v_uid and j.estado = 'aceptado' and e.estado in ('postulado', 'aceptado')
           and t.estado in ('inscripcion', 'en_juego', 'terminado')) x),
    -- Los grupos que administra, con sus integrantes (para armar la lista) y si cada uno puede jugar uno de mayores
    'grupos', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', g.id, 'nombre', g.nombre, 'foto', g.foto_url,
          'integrantes', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', p.id, 'nombre', torneo_nombre(p.nombre, true), 'foto', p.avatar_url,
                'mayor', torneo_mayor(p.fecha_nacimiento::text)) order by p.nombre), '[]'::jsonb)
              from perfiles p
             where p.id::text in (select gj.usuario_id::text from grupo_jugadores gj
                                   where gj.grupo_id = g.id and gj.estado = 'aceptado' and gj.activo is true
                                  union select g.admin_id::text))) order by g.nombre), '[]'::jsonb)
        from grupos g where g.admin_id::text = v_uid::text and g.activo is distinct from false),
    -- Los equipos que postuló con esos grupos, con la lista y quién aceptó
    'equipos', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', e.id, 'grupo', e.grupo_id, 'nombre', e.nombre, 'estado', e.estado, 'motivo', e.motivo,
          'torneo', jsonb_build_object('id', t.id, 'slug', t.slug, 'nombre', t.nombre, 'estado', t.estado,
                                       'jugadoresMin', t.jugadores_min, 'jugadoresMax', t.jugadores_max,
                                       'admiteMenores', t.admite_menores,
                                       -- Pasada la fecha límite la lista ya no se cambia (postular_grupo_torneo
                                       -- la rechaza): la pantalla lo dice en vez de ofrecer «Cambiar la lista»
                                       'inscripcionAbierta', t.estado = 'inscripcion'
                                           and (t.inscripcion_hasta is null or t.inscripcion_hasta >= torneos_hoy()),
                                       'inscripcionHasta', t.inscripcion_hasta),
          'jugadores', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', j.usuario_id, 'nombre', torneo_nombre(p.nombre, true), 'estado', j.estado) order by p.nombre), '[]'::jsonb)
              from torneo_jugadores j left join perfiles p on p.id = j.usuario_id where j.equipo_id = e.id))
          order by e.creado desc), '[]'::jsonb)
        from torneo_equipos e join torneos t on t.id = e.torneo_id join grupos g on g.id = e.grupo_id
       where g.admin_id::text = v_uid::text and t.estado in ('inscripcion', 'en_juego')
         and e.estado <> 'retirado'),
    'abiertos', (select coalesce(jsonb_agg(x.fila order by x.con_flyer desc, x.creado desc), '[]'::jsonb) from (
        select jsonb_build_object(
                 'id', t.id, 'slug', t.slug, 'nombre', t.nombre, 'formato', t.formato, 'modalidad', t.modalidad,
                 'provincia', t.provincia, 'localidad', t.localidad, 'fechaInicio', t.fecha_inicio,
                 'inscripcionHasta', t.inscripcion_hasta, 'cupo', t.cupo_equipos,
                 'equipos', (select count(*) from torneo_equipos e where e.torneo_id = t.id and e.estado = 'aceptado'),
                 'jugadoresMin', t.jugadores_min, 'jugadoresMax', t.jugadores_max,
                 'admiteMenores', t.admite_menores, 'inscripcion', t.inscripcion_texto,
                 'flyer', case when t.destacado_desde is not null then t.flyer_url end) as fila,
               (t.destacado_desde is not null and t.flyer_url is not null) as con_flyer, t.creado
          from torneos t
         where t.estado = 'inscripcion' and (t.inscripcion_hasta is null or t.inscripcion_hasta >= torneos_hoy())
         order by t.creado desc limit 200) x));
end;
$$;

-- El modo organizador: sus torneos (y los que ayuda a cargar), con lo que tiene para hacer en cada uno
create or replace function torneos_organizador() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not torneos_visible_para(v_uid) then
    return jsonb_build_object('visible', false, 'sesion', v_uid is not null);
  end if;
  return jsonb_build_object(
    'visible', true,
    'esPro', coalesce((select es_pro from perfiles where id = v_uid), false),
    'creditos', (select count(*) from torneo_destacados d
                  where d.usuario_id = v_uid and d.torneo_id is null and d.revertido is null),
    'torneos', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', t.id, 'slug', t.slug, 'nombre', t.nombre, 'estado', t.estado, 'formato', t.formato,
          'modalidad', t.modalidad, 'localidad', t.localidad, 'provincia', t.provincia, 'cupo', t.cupo_equipos,
          'inscripcionAbierta', t.estado = 'inscripcion'
                                and (t.inscripcion_hasta is null or t.inscripcion_hasta >= torneos_hoy()),
          'rol', case when t.organizador_id = v_uid then 'organizador' else 'colaborador' end,
          'destacado', t.destacado_desde is not null, 'flyer', t.flyer_url,
          'equipos', (select count(*) from torneo_equipos e where e.torneo_id = t.id and e.estado = 'aceptado'),
          'postulaciones', (select count(*) from torneo_equipos e where e.torneo_id = t.id and e.estado = 'postulado'),
          'partidos', (select count(*) from torneo_partidos p where p.torneo_id = t.id),
          'jugados', (select count(*) from torneo_partidos p where p.torneo_id = t.id and p.estado = 'jugado'))
          order by case t.estado when 'en_juego' then 0 when 'inscripcion' then 1 when 'borrador' then 2
                                 when 'terminado' then 3 else 4 end, t.creado desc), '[]'::jsonb)
        from torneos t
       where t.organizador_id = v_uid
          or exists (select 1 from torneo_colaboradores c where c.torneo_id = t.id and c.usuario_id = v_uid)));
end;
$$;

-- Un torneo para quien lo maneja: todo el detalle, más los colaboradores, los afiches y los créditos
create or replace function torneo_organizador(p_torneo bigint) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_dueno boolean;
begin
  if v_uid is null or not torneos_visible_para(v_uid) or not torneo_puede_cargar(p_torneo, v_uid) then
    return null;
  end if;
  v_dueno := exists (select 1 from torneos where id = p_torneo and organizador_id = v_uid);
  return torneo_detalle(p_torneo, true, null) || jsonb_build_object(
    'rol', case when v_dueno then 'organizador' else 'colaborador' end,
    'esPro', coalesce((select es_pro from perfiles where id = v_uid), false),
    'creditos', (select count(*) from torneo_destacados d
                  where d.usuario_id = v_uid and d.torneo_id is null and d.revertido is null),
    'colaboradores', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', c.usuario_id, 'nombre', torneo_nombre(p.nombre, true), 'username', p.username) order by c.creado), '[]'::jsonb)
        from torneo_colaboradores c left join perfiles p on p.id = c.usuario_id where c.torneo_id = p_torneo),
    'flyers', case when v_dueno then (select coalesce(jsonb_agg(jsonb_build_object(
          'id', f.id, 'estado', f.estado, 'imagen', f.imagen_url, 'opciones', f.opciones, 'creado', f.creado)
          order by f.creado desc), '[]'::jsonb)
        from torneo_flyers f where f.torneo_id = p_torneo) else '[]'::jsonb end);
end;
$$;

-- ===================== 10. Permisos =====================
-- Supabase les da permiso a anon y authenticated en cada función nueva: se saca y se da solo lo que va

revoke execute on function
  torneos_visible_para(uuid), torneo_jugador(uuid, boolean), torneo_integrante(integer, uuid),
  torneo_puede_cargar(bigint, uuid), torneo_avisar(uuid, text, text, jsonb), torneo_tabla(bigint),
  torneo_detalle(bigint, boolean, bigint),
  estado_torneos(), guardar_torneo(bigint, jsonb), cambiar_estado_torneo(bigint, text),
  guardar_sede_torneo(bigint, bigint, jsonb), borrar_sede_torneo(bigint),
  sumar_colaborador_torneo(bigint, text), quitar_colaborador_torneo(bigint, uuid),
  postular_grupo_torneo(bigint, integer, uuid[]), retirar_equipo_torneo(bigint),
  responder_lista_torneo(bigint, boolean), responder_postulacion_torneo(bigint, boolean, text),
  guardar_fixture_torneo(bigint, jsonb), programar_partido_torneo(bigint, date, time, bigint, integer),
  cargar_resultado_torneo(bigint, integer, integer, integer, integer, jsonb), borrar_resultado_torneo(bigint),
  acreditar_destacado_torneo(uuid, text, text, text, timestamptz, boolean), revertir_destacado_torneo(text, text),
  usar_destacado_torneo(bigint), pedir_flyer_torneo(bigint, jsonb), tomar_flyer_torneo(bigint, uuid),
  cerrar_flyer_torneo(bigint, text, text), elegir_flyer_torneo(bigint),
  torneos_publicos(), torneo_publico(text), mis_torneos(), torneos_organizador(), torneo_organizador(bigint)
from public, anon, authenticated;

grant execute on function estado_torneos(), torneos_publicos(), torneo_publico(text) to anon, authenticated;
grant execute on function
  guardar_torneo(bigint, jsonb), cambiar_estado_torneo(bigint, text),
  guardar_sede_torneo(bigint, bigint, jsonb), borrar_sede_torneo(bigint),
  sumar_colaborador_torneo(bigint, text), quitar_colaborador_torneo(bigint, uuid),
  postular_grupo_torneo(bigint, integer, uuid[]), retirar_equipo_torneo(bigint),
  responder_lista_torneo(bigint, boolean), responder_postulacion_torneo(bigint, boolean, text),
  guardar_fixture_torneo(bigint, jsonb), programar_partido_torneo(bigint, date, time, bigint, integer),
  cargar_resultado_torneo(bigint, integer, integer, integer, integer, jsonb), borrar_resultado_torneo(bigint),
  usar_destacado_torneo(bigint), pedir_flyer_torneo(bigint, jsonb), elegir_flyer_torneo(bigint),
  mis_torneos(), torneos_organizador(), torneo_organizador(bigint)
to authenticated;
grant execute on function
  acreditar_destacado_torneo(uuid, text, text, text, timestamptz, boolean), revertir_destacado_torneo(text, text),
  tomar_flyer_torneo(bigint, uuid), cerrar_flyer_torneo(bigint, text, text)
to service_role;

commit;

-- Control: tiene que dar 11 tablas, 39 funciones, 1 bucket y la llave en «apagada»
select
  (select count(*) from information_schema.tables where table_schema = 'public'
     and (table_name like 'torneo\_%' or table_name like 'torneos%')) as tablas,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like 'torneo%' or p.proname like '%\_torneo' or p.proname like '%\_torneos'))
    as funciones,
  (select count(*) from storage.buckets where id = 'torneos') as bucket,
  (select estado from torneos_config where id) as llave;

-- Para probar con las cuentas del panel y las de torneos_probadores:
--   update torneos_config set estado = 'prueba', actualizado = now();
-- Para sumar cuentas de prueba (por su email):
--   insert into torneos_probadores (usuario_id)
--   select id from auth.users where email in ('una@cuenta.com', 'otra@cuenta.com') on conflict do nothing;
-- Para regalarle un destacado a una cuenta (probar el afiche sin comprar):
--   insert into torneo_destacados (usuario_id, proveedor, id_externo)
--   select id, 'panel', 'regalo-' || now()::text from auth.users where email = 'una@cuenta.com';
-- Para abrirlo a todos (cuando se lance):
--   update torneos_config set estado = 'abierta', actualizado = now();
