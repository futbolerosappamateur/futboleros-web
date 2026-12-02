-- La Gambeta, el juego diario de Don Fulbio (app/gambeta), para el Plan 10. Primera parte (1/12/2026):
--   1. la llave para prenderlo: apagada / prueba (solo las cuentas del panel) / abierta (el Plan 10);
--   2. las partidas: una vida por día, que se gasta al arrancar (cerrar y volver a entrar no da otra);
--   3. el grupo al que cada jugador le da sus puntos, y los puntos que junta cada grupo;
--   4. el ranking de cada grupo (semana y mes).
-- Los canjes (escudo, camiseta, figuritas, foto del equipo, trapo) vienen en la segunda parte.
-- Arranca apagada: correrlo no cambia nada para nadie hasta que se prenda la llave (paso 1, al final).
-- Todo pasa por estas funciones: las tablas no tienen políticas y desde la app o la web no se leen directo.
-- Correr una vez en el SQL Editor.

-- 1. La llave (una sola fila)
create table if not exists gambeta_config (
  id          boolean primary key default true check (id),
  estado      text not null default 'apagada' check (estado in ('apagada', 'prueba', 'abierta')),
  tope_puntos integer not null default 300000 check (tope_puntos > 0),   -- lo más que junta un grupo sin canjear
  actualizado timestamptz not null default now()
);
insert into gambeta_config (id) values (true) on conflict (id) do nothing;

-- El día del juego: el de la Argentina (el recorrido cambia a la medianoche de acá, como fechaDeHoy de motor.ts)
create or replace function gambeta_hoy() returns date
language sql stable
as $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

-- Quién puede jugar: con la llave abierta, quien tiene el Plan 10; en prueba, solo las cuentas del panel
create or replace function gambeta_puede_jugar(p_uid uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select case c.estado
             when 'abierta' then coalesce(p.es_pro, false)
             when 'prueba' then coalesce(p.is_admin, false) or coalesce(p.acceso_panel, false)
             else false
           end
    from gambeta_config c left join perfiles p on p.id = p_uid
    where c.id
  ), false)
$$;

-- Integrante aceptado y activo de un grupo activo (o su admin)
create or replace function gambeta_es_integrante(p_uid uuid, p_grupo integer) returns boolean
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

-- 2. El grupo que recibe los puntos de cada jugador (uno de los suyos; lo puede cambiar, lo ya dado queda)
create table if not exists gambeta_jugadores (
  usuario_id  uuid primary key references auth.users(id) on delete cascade,
  grupo_id    integer references grupos(id) on delete set null,
  actualizado timestamptz not null default now()
);

-- 3. Las partidas: una por jugador y día. La fila se crea al arrancar, con el grupo de ese momento
create table if not exists gambeta_partidas (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  fecha      date not null,
  grupo_id   integer references grupos(id) on delete set null,
  empezada   timestamptz not null default now(),
  terminada  timestamptz,
  puntos     integer not null default 0,
  metros     integer not null default 0,
  gambetas   integer not null default 0,
  canos      integer not null default 0,
  gol        boolean not null default false,
  primary key (usuario_id, fecha)
);
create index if not exists gambeta_partidas_grupo_fecha on gambeta_partidas (grupo_id, fecha);

-- 4. Los puntos que junta cada grupo para canjear (hasta gambeta_config.tope_puntos)
create table if not exists gambeta_grupos (
  grupo_id    integer primary key references grupos(id) on delete cascade,
  puntos      integer not null default 0 check (puntos >= 0),
  actualizado timestamptz not null default now()
);

alter table gambeta_config enable row level security;
alter table gambeta_jugadores enable row level security;
alter table gambeta_partidas enable row level security;
alter table gambeta_grupos enable row level security;
revoke all on gambeta_config, gambeta_jugadores, gambeta_partidas, gambeta_grupos from anon, authenticated;

-- 5. Lo que necesita la pantalla del juego. Sin sesión o sin acceso dice por qué (y si la llave está abierta, para
--    saber si mostrar «Ingresá» o «Es para el Plan 10», o nada)
create or replace function estado_gambeta() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_abierta boolean := coalesce((select estado = 'abierta' from gambeta_config where id), false);
  v_hoy     date := gambeta_hoy();
  v_partida gambeta_partidas%rowtype;
  v_grupo   integer;
  v_grupos  jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('puede', false, 'motivo', 'sin_sesion', 'abierta', v_abierta);
  end if;
  if not gambeta_puede_jugar(v_uid) then
    return jsonb_build_object('puede', false, 'motivo', 'sin_acceso', 'abierta', v_abierta);
  end if;

  select * into v_partida from gambeta_partidas where usuario_id = v_uid and fecha = v_hoy;
  select grupo_id into v_grupo from gambeta_jugadores where usuario_id = v_uid;
  if v_grupo is not null and not gambeta_es_integrante(v_uid, v_grupo) then v_grupo := null; end if;

  -- Sus grupos: los que administra y en los que está aceptado y activo (como gambeta_es_integrante)
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'nombre', g.nombre, 'puntos', coalesce(gg.puntos, 0))
                            order by g.nombre), '[]'::jsonb)
    into v_grupos
    from grupos g left join gambeta_grupos gg on gg.grupo_id = g.id
   where g.activo is distinct from false
     and (g.admin_id::text = v_uid::text
          or g.id in (select gj.grupo_id from grupo_jugadores gj
                      where gj.usuario_id::text = v_uid::text and gj.estado = 'aceptado' and gj.activo is true));

  return jsonb_build_object(
    'puede', true,
    'abierta', v_abierta,
    'fecha', v_hoy,
    'partida', case when v_partida.usuario_id is null then null else jsonb_build_object(
      'terminada', v_partida.terminada is not null, 'grupo', v_partida.grupo_id, 'puntos', v_partida.puntos,
      'metros', v_partida.metros, 'gambetas', v_partida.gambetas, 'canos', v_partida.canos, 'gol', v_partida.gol) end,
    'grupo', v_grupo,
    'grupos', v_grupos,
    'tope', (select tope_puntos from gambeta_config where id));
end;
$$;

-- 6. Elegir el grupo que recibe los puntos
create or replace function elegir_grupo_gambeta(p_grupo integer) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not gambeta_puede_jugar(v_uid) then raise exception 'sin_acceso' using errcode = '42501'; end if;
  if not gambeta_es_integrante(v_uid, p_grupo) then raise exception 'no_es_del_grupo' using errcode = '42501'; end if;
  insert into gambeta_jugadores (usuario_id, grupo_id, actualizado) values (v_uid, p_grupo, now())
  on conflict (usuario_id) do update set grupo_id = excluded.grupo_id, actualizado = now();
end;
$$;

-- 7. Arrancar la partida del día: gasta la vida. Si ya la gastó, no hay otra
create or replace function empezar_partida_gambeta() returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_hoy   date := gambeta_hoy();
  v_grupo integer;
begin
  if v_uid is null or not gambeta_puede_jugar(v_uid) then raise exception 'sin_acceso' using errcode = '42501'; end if;
  select grupo_id into v_grupo from gambeta_jugadores where usuario_id = v_uid;
  if v_grupo is not null and not gambeta_es_integrante(v_uid, v_grupo) then v_grupo := null; end if;
  insert into gambeta_partidas (usuario_id, fecha, grupo_id) values (v_uid, v_hoy, v_grupo)
  on conflict (usuario_id, fecha) do nothing;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'ya_jugo'); end if;
  return jsonb_build_object('ok', true, 'fecha', v_hoy, 'grupo', v_grupo);
end;
$$;

-- 8. Terminar la partida: revisa que el resultado se pueda hacer y suma los puntos al grupo de la partida.
--    Los números tienen que coincidir con motor.ts: META_METROS 2000, 10 por gambeta, 25 por caño, 100 por gol,
--    40 unidades por metro, velocidad máxima 660 y rivales separados por al menos 0,62 s (más de 4 m)
create or replace function terminar_partida_gambeta(p_metros integer, p_gambetas integer, p_canos integer, p_gol boolean)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_partida gambeta_partidas%rowtype;
  v_puntos  integer;
  v_tope    integer;
  v_total   integer;
begin
  if v_uid is null then raise exception 'sin_sesion' using errcode = '42501'; end if;

  -- La partida sin terminar más reciente: pudo empezar antes de la medianoche. Tres horas alcanzan con pausas
  select * into v_partida from gambeta_partidas
   where usuario_id = v_uid and terminada is null and empezada > now() - interval '3 hours'
   order by empezada desc limit 1
   for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'sin_partida'); end if;

  if p_metros is null or p_gambetas is null or p_canos is null or p_gol is null
     or p_metros < 0 or p_metros > 2000 or p_gambetas < 0 or p_canos < 0
     or (p_gol and p_metros < 2000)
     or p_gambetas + p_canos > p_metros / 4
     -- y no se llega más rápido que corriendo todo el tiempo a la velocidad máxima
     or extract(epoch from now() - v_partida.empezada) < p_metros * 40.0 / 660 * 0.9 then
    raise exception 'resultado_invalido' using errcode = '22023';
  end if;

  v_puntos := p_metros + p_gambetas * 10 + p_canos * 25 + case when p_gol then 100 else 0 end;
  update gambeta_partidas
     set terminada = now(), puntos = v_puntos, metros = p_metros, gambetas = p_gambetas, canos = p_canos, gol = p_gol
   where usuario_id = v_uid and fecha = v_partida.fecha;

  if v_partida.grupo_id is not null and v_puntos > 0 then
    select tope_puntos into v_tope from gambeta_config where id;
    insert into gambeta_grupos (grupo_id, puntos, actualizado)
    values (v_partida.grupo_id, least(v_puntos, v_tope), now())
    on conflict (grupo_id) do update
      set puntos = least(gambeta_grupos.puntos + excluded.puntos, v_tope), actualizado = now()
    returning puntos into v_total;
  end if;

  return jsonb_build_object('ok', true, 'puntos', v_puntos, 'grupo', v_partida.grupo_id, 'puntosGrupo', v_total);
end;
$$;

-- 9. Ranking de un grupo: lo que sumó cada integrante para el grupo en la semana (desde el lunes) y en el mes.
--    Solo lo ven sus integrantes. La insignia «Mejor gambeteador del mes» sale del primero del mes anterior (con su
--    foto de perfil, para el medallón)
create or replace function ranking_gambeta(p_grupo integer) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_hoy date := gambeta_hoy();
begin
  if v_uid is null or not gambeta_es_integrante(v_uid, p_grupo) then raise exception 'no_es_del_grupo' using errcode = '42501'; end if;
  return jsonb_build_object(
    'semana', (select coalesce(jsonb_agg(f order by f.puntos desc), '[]'::jsonb) from (
      select pa.usuario_id, coalesce(p.nombre, '') as nombre, p.avatar_url as foto, sum(pa.puntos)::int as puntos
        from gambeta_partidas pa left join perfiles p on p.id = pa.usuario_id
       where pa.grupo_id = p_grupo and pa.fecha >= date_trunc('week', v_hoy)::date and pa.puntos > 0
       group by pa.usuario_id, p.nombre, p.avatar_url) f),
    'mes', (select coalesce(jsonb_agg(f order by f.puntos desc), '[]'::jsonb) from (
      select pa.usuario_id, coalesce(p.nombre, '') as nombre, p.avatar_url as foto, sum(pa.puntos)::int as puntos
        from gambeta_partidas pa left join perfiles p on p.id = pa.usuario_id
       where pa.grupo_id = p_grupo and pa.fecha >= date_trunc('month', v_hoy)::date and pa.puntos > 0
       group by pa.usuario_id, p.nombre, p.avatar_url) f),
    'mesAnterior', (select to_jsonb(f) from (
      select pa.usuario_id, coalesce(p.nombre, '') as nombre, p.avatar_url as foto, sum(pa.puntos)::int as puntos
        from gambeta_partidas pa left join perfiles p on p.id = pa.usuario_id
       where pa.grupo_id = p_grupo
         and pa.fecha >= (date_trunc('month', v_hoy) - interval '1 month')::date
         and pa.fecha < date_trunc('month', v_hoy)::date and pa.puntos > 0
       group by pa.usuario_id, p.nombre, p.avatar_url
       order by sum(pa.puntos) desc limit 1) f));
end;
$$;

revoke execute on function gambeta_puede_jugar(uuid), gambeta_es_integrante(uuid, integer) from public, anon, authenticated;
-- Supabase les da permiso a anon y authenticated en cada función nueva: se saca y se da solo lo que va
revoke execute on function estado_gambeta(), elegir_grupo_gambeta(integer), empezar_partida_gambeta(),
  terminar_partida_gambeta(integer, integer, integer, boolean), ranking_gambeta(integer) from public, anon, authenticated;
grant execute on function estado_gambeta() to anon, authenticated;
grant execute on function elegir_grupo_gambeta(integer), empezar_partida_gambeta(),
  terminar_partida_gambeta(integer, integer, integer, boolean), ranking_gambeta(integer) to authenticated;

-- Control: tiene que dar 4 tablas, 8 funciones y la llave en «apagada»
select
  (select count(*) from information_schema.tables where table_schema = 'public'
     and table_name in ('gambeta_config', 'gambeta_jugadores', 'gambeta_partidas', 'gambeta_grupos')) as tablas,
  (select count(*) from pg_proc where proname in ('gambeta_hoy', 'gambeta_puede_jugar', 'gambeta_es_integrante',
     'estado_gambeta', 'elegir_grupo_gambeta', 'empezar_partida_gambeta', 'terminar_partida_gambeta', 'ranking_gambeta')) as funciones,
  (select estado from gambeta_config where id) as llave;

-- Para probar con las cuentas del panel:     update gambeta_config set estado = 'prueba', actualizado = now();
-- Para abrirlo al Plan 10 (cuando se lance):  update gambeta_config set estado = 'abierta', actualizado = now();
