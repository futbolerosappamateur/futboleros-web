-- La Gambeta, segunda parte (2/12/2026): lo que cada grupo canjea con sus puntos. Correr después de gambeta.sql.
-- Uno detrás de otro: el escudo (pasa a ser la foto del grupo) → la camiseta (con el escudo en el pecho) → las
-- figuritas de los integrantes con la camiseta (las elige el admin; cada persona acepta la primera vez que se usa su
-- foto) → la foto del equipo, cuando todos tienen la suya. El trapo de la hinchada sale con el escudo.
-- Canjea el admin del grupo. Los puntos se descuentan al pedir; las imágenes las hace con IA la función generar-canje,
-- que las cierra con cerrar_canje_gambeta: si algo falla, o si la persona no acepta su figurita, se devuelven.
-- Sigue la llave de gambeta.sql: apagada, nadie ve nada; en prueba, solo las cuentas del panel.
-- Correr una vez en el SQL Editor.

-- Quién ve La Gambeta de sus grupos: con la llave abierta, cualquier cuenta; en prueba, las del panel. Para ver y para
-- canjear no hace falta el Plan 10 (los puntos los juntan los que juegan, que sí lo tienen)
create or replace function gambeta_visible_para(p_uid uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select case c.estado
             when 'abierta' then p.id is not null
             when 'prueba' then coalesce(p.is_admin, false) or coalesce(p.acceso_panel, false)
             else false
           end
    from gambeta_config c left join perfiles p on p.id = p_uid
    where c.id
  ), false)
$$;

-- 1. El catálogo. Precios y esperas se pueden cambiar acá mismo con un update: volver a correr el archivo no los pisa
create table if not exists gambeta_premios (
  codigo      text primary key,
  nombre      text not null,
  precio      integer not null check (precio >= 0),
  espera_dias integer not null check (espera_dias >= 0),   -- entre un canje y el siguiente del mismo premio, por grupo
  requiere    text references gambeta_premios(codigo),     -- el premio que tiene que tener antes
  orden       integer not null
);
insert into gambeta_premios (codigo, nombre, precio, espera_dias, requiere, orden) values
  ('escudo',      'Escudo del grupo',              100000, 60, null,       1),
  ('camiseta',    'Camiseta del equipo',           200000, 60, 'escudo',   2),
  ('figurita',    'Figurita con la camiseta',       50000, 15, 'camiseta', 3),
  ('foto_equipo', 'Foto del equipo',                    0, 60, 'figurita', 4),
  ('trapo',       'Trapo de la hinchada',           75000, 60, 'escudo',   5)
on conflict (codigo) do nothing;

-- 2. Los canjes
create table if not exists gambeta_canjes (
  id           bigint generated always as identity primary key,
  grupo_id     integer not null references grupos(id) on delete cascade,
  premio       text not null references gambeta_premios(codigo),
  pedido_por   uuid references auth.users(id) on delete set null,
  para_usuario uuid references auth.users(id) on delete set null,   -- en la figurita: de quién es
  opciones     jsonb not null default '{}'::jsonb,                  -- colores, estilo y texto del escudo; diseño de la camiseta
  estado       text not null default 'pendiente'
               check (estado in ('esperando_ok', 'pendiente', 'generando', 'listo', 'fallido', 'rechazado')),
  puntos       integer not null default 0,                          -- lo que se descontó (se devuelve si falla o lo rechazan)
  imagen_url   text,
  error        text,
  creado       timestamptz not null default now(),
  actualizado  timestamptz not null default now(),
  terminado    timestamptz
);
create index if not exists gambeta_canjes_grupo on gambeta_canjes (grupo_id, premio, creado desc);
create index if not exists gambeta_canjes_para on gambeta_canjes (para_usuario) where estado = 'esperando_ok';

-- 3. El permiso de cada integrante para que su grupo haga su figurita con su foto: se pide la primera vez
create table if not exists gambeta_permisos (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  grupo_id   integer not null references grupos(id) on delete cascade,
  acepto     timestamptz not null default now(),
  primary key (usuario_id, grupo_id)
);

alter table gambeta_premios enable row level security;
alter table gambeta_canjes enable row level security;
alter table gambeta_permisos enable row level security;
revoke all on gambeta_premios, gambeta_canjes, gambeta_permisos from anon, authenticated;

-- 4. Las imágenes de los canjes (salvo el escudo, que va con las fotos de los grupos en avatares)
insert into storage.buckets (id, name, public) values ('gambeta', 'gambeta', true) on conflict (id) do nothing;

-- 5. Los colores del editor del escudo (los mismos que muestra la web y que entiende generar-canje)
create or replace function gambeta_color_valido(p_color text) returns boolean
language sql immutable
as $$ select p_color in ('azul_marino', 'azul', 'celeste', 'rojo', 'bordo', 'verde', 'amarillo', 'naranja',
                         'violeta', 'negro', 'blanco', 'gris') $$;

-- 6. Si un grupo puede canjear un premio ahora: null si puede; si no, por qué (para la web y para pedir_canje_gambeta)
create or replace function gambeta_motivo_canje(p_grupo integer, p_premio text, p_para uuid default null) returns text
language plpgsql stable security definer set search_path = public
as $$
declare
  v_premio gambeta_premios%rowtype;
  v_puntos integer;
begin
  select * into v_premio from gambeta_premios where codigo = p_premio;
  if not found then return 'premio_invalido'; end if;

  -- Uno detrás de otro: el anterior tiene que estar hecho
  if v_premio.requiere is not null and not exists (
       select 1 from gambeta_canjes where grupo_id = p_grupo and premio = v_premio.requiere and estado = 'listo') then
    return 'falta_' || v_premio.requiere;
  end if;
  -- La foto del equipo, cuando todos los integrantes tienen su figurita del grupo
  if p_premio = 'foto_equipo' and exists (
       select 1 from (
         select gj.usuario_id::text as uid from grupo_jugadores gj
          where gj.grupo_id = p_grupo and gj.estado = 'aceptado' and gj.activo is true
         union
         select g.admin_id::text from grupos g where g.id = p_grupo and g.admin_id is not null
       ) m
       where not exists (select 1 from gambeta_canjes c where c.grupo_id = p_grupo and c.premio = 'figurita'
                           and c.estado = 'listo' and c.para_usuario::text = m.uid)) then
    return 'faltan_figuritas';
  end if;
  -- Uno a la vez: si ya hay uno de este premio en camino
  if exists (select 1 from gambeta_canjes where grupo_id = p_grupo and premio = p_premio
               and estado in ('esperando_ok', 'pendiente', 'generando')) then
    return 'en_curso';
  end if;
  -- La espera desde el último del mismo premio (los que fallaron o rechazaron no cuentan)
  if exists (select 1 from gambeta_canjes where grupo_id = p_grupo and premio = p_premio
               and estado not in ('fallido', 'rechazado')
               and creado > now() - make_interval(days => v_premio.espera_dias)) then
    return 'espera';
  end if;
  -- La figurita: de un integrante del grupo que pueda ver La Gambeta (en prueba, otra cuenta del panel)
  if p_premio = 'figurita' and p_para is not null
     and (not gambeta_es_integrante(p_para, p_grupo) or not gambeta_visible_para(p_para)) then
    return 'para_invalido';
  end if;
  select coalesce((select puntos from gambeta_grupos where grupo_id = p_grupo), 0) into v_puntos;
  if v_puntos < v_premio.precio then return 'faltan_puntos'; end if;
  return null;
end;
$$;

-- 7. Lo que muestra la página del grupo: puntos, catálogo con el estado de cada premio, lo último de cada uno, los
--    integrantes con su figurita y lo que le piden a quien mira (aceptar su figurita)
create or replace function canjes_gambeta(p_grupo integer) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not gambeta_visible_para(v_uid) or not gambeta_es_integrante(v_uid, p_grupo) then
    raise exception 'sin_acceso' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'grupo', (select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'foto', g.foto_url,
                                        'esAdmin', g.admin_id::text = v_uid::text) from grupos g where g.id = p_grupo),
    'puntos', coalesce((select puntos from gambeta_grupos where grupo_id = p_grupo), 0),
    'tope', (select tope_puntos from gambeta_config where id),
    'premios', (select coalesce(jsonb_agg(jsonb_build_object(
        'codigo', pr.codigo, 'nombre', pr.nombre, 'precio', pr.precio, 'esperaDias', pr.espera_dias,
        'requiere', pr.requiere,
        'motivo', gambeta_motivo_canje(p_grupo, pr.codigo),
        'ultimo', (select jsonb_build_object('id', c.id, 'estado', c.estado, 'imagen', c.imagen_url, 'creado', c.creado,
                                             'opciones', c.opciones)
                     from gambeta_canjes c where c.grupo_id = p_grupo and c.premio = pr.codigo
                     order by c.creado desc limit 1),
        'listo', (select jsonb_build_object('imagen', c.imagen_url, 'creado', c.creado, 'opciones', c.opciones)
                    from gambeta_canjes c where c.grupo_id = p_grupo and c.premio = pr.codigo and c.estado = 'listo'
                    order by c.creado desc limit 1),
        'desde', (select c.creado + make_interval(days => pr.espera_dias)
                    from gambeta_canjes c where c.grupo_id = p_grupo and c.premio = pr.codigo
                      and c.estado not in ('fallido', 'rechazado')
                    order by c.creado desc limit 1)
      ) order by pr.orden), '[]'::jsonb) from gambeta_premios pr),
    'integrantes', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'nombre', coalesce(p.nombre, ''), 'foto', p.avatar_url,
        'figurita', (select c.imagen_url from gambeta_canjes c where c.grupo_id = p_grupo and c.premio = 'figurita'
                       and c.estado = 'listo' and c.para_usuario = p.id order by c.creado desc limit 1),
        'permiso', exists (select 1 from gambeta_permisos gp where gp.usuario_id = p.id and gp.grupo_id = p_grupo),
        'puedeRecibir', gambeta_visible_para(p.id)
      ) order by p.nombre), '[]'::jsonb)
      from perfiles p
      where p.id::text in (select gj.usuario_id::text from grupo_jugadores gj
                            where gj.grupo_id = p_grupo and gj.estado = 'aceptado' and gj.activo is true
                           union
                           select g.admin_id::text from grupos g where g.id = p_grupo and g.admin_id is not null)),
    'pedidosParaMi', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'creado', c.creado)), '[]'::jsonb)
                        from gambeta_canjes c
                       where c.grupo_id = p_grupo and c.estado = 'esperando_ok' and c.para_usuario = v_uid));
end;
$$;

-- 8. Canjear (solo el admin del grupo). Descuenta los puntos y deja el canje listo para generar; la figurita de otra
--    persona que todavía no dio permiso queda esperando que acepte, y le llega un aviso
create or replace function pedir_canje_gambeta(p_grupo integer, p_premio text, p_opciones jsonb default '{}'::jsonb,
                                               p_para uuid default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_precio  integer;
  v_motivo  text;
  v_estado  text := 'pendiente';
  v_id      bigint;
  v_grupo   text;
  v_opc     jsonb := coalesce(p_opciones, '{}'::jsonb);
begin
  if v_uid is null or not gambeta_visible_para(v_uid) then raise exception 'sin_acceso' using errcode = '42501'; end if;
  select nombre into v_grupo from grupos where id = p_grupo and admin_id::text = v_uid::text and activo is distinct from false;
  if not found then raise exception 'solo_el_admin' using errcode = '42501'; end if;

  -- Las opciones de cada premio
  if p_premio = 'escudo' then
    if jsonb_typeof(v_opc -> 'colores') is distinct from 'array'
       or jsonb_array_length(v_opc -> 'colores') not between 1 and 3
       or exists (select 1 from jsonb_array_elements_text(v_opc -> 'colores') c where not gambeta_color_valido(c))
       or coalesce(v_opc ->> 'estilo', '') not in ('clasico', 'retro')
       or coalesce(v_opc ->> 'texto', '') not in ('iniciales', 'nombre') then
      raise exception 'opciones_invalidas' using errcode = '22023';
    end if;
    v_opc := jsonb_build_object('colores', v_opc -> 'colores', 'estilo', v_opc ->> 'estilo', 'texto', v_opc ->> 'texto');
  elsif p_premio = 'camiseta' then
    if coalesce(v_opc ->> 'diseno', '') not in ('lisa', 'bastones', 'banda', 'mitades') then
      raise exception 'opciones_invalidas' using errcode = '22023';
    end if;
    v_opc := jsonb_build_object('diseno', v_opc ->> 'diseno');
  else
    v_opc := '{}'::jsonb;
  end if;
  if p_premio = 'figurita' and p_para is null then raise exception 'falta_para' using errcode = '22023'; end if;
  if p_premio <> 'figurita' then p_para := null; end if;

  -- Los puntos del grupo, trabados hasta terminar (dos canjes al mismo tiempo no gastan dos veces lo mismo)
  perform 1 from gambeta_grupos where grupo_id = p_grupo for update;
  v_motivo := gambeta_motivo_canje(p_grupo, p_premio, p_para);
  if v_motivo is not null then raise exception '%', v_motivo using errcode = '22023'; end if;

  select precio into v_precio from gambeta_premios where codigo = p_premio;
  if v_precio > 0 then
    update gambeta_grupos set puntos = puntos - v_precio, actualizado = now() where grupo_id = p_grupo;
  end if;

  if p_premio = 'figurita' and p_para <> v_uid
     and not exists (select 1 from gambeta_permisos where usuario_id = p_para and grupo_id = p_grupo) then
    v_estado := 'esperando_ok';
  end if;
  if p_premio = 'figurita' and p_para = v_uid then
    insert into gambeta_permisos (usuario_id, grupo_id) values (v_uid, p_grupo) on conflict do nothing;
  end if;

  insert into gambeta_canjes (grupo_id, premio, pedido_por, para_usuario, opciones, estado, puntos)
  values (p_grupo, p_premio, v_uid, p_para, v_opc, v_estado, v_precio)
  returning id into v_id;

  -- El aviso para aceptar la figurita (con push, por el disparador de notificaciones). Si falla, el canje igual queda
  if v_estado = 'esperando_ok' then
    begin
      insert into notificaciones (usuario_id, tipo, titulo, mensaje, datos)
      values (p_para, 'gambeta_figurita', 'Tu figurita del grupo',
              'El admin de ' || coalesce(nullif(trim(v_grupo), ''), 'tu grupo') ||
              ' quiere hacer tu figurita con la camiseta del equipo. ¿Aceptás que use tu foto?',
              jsonb_build_object('grupo_id', p_grupo, 'canje_id', v_id));
    exception when others then
      raise warning 'pedir_canje_gambeta: no se pudo guardar el aviso: %', sqlerrm;
    end;
  end if;

  return jsonb_build_object('id', v_id, 'estado', v_estado);
end;
$$;

-- 9. La persona acepta o no que su grupo haga su figurita con su foto. Si acepta, queda el permiso para las próximas;
--    si no, el canje se cancela y el grupo recupera los puntos
create or replace function responder_figurita_gambeta(p_canje bigint, p_acepta boolean) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_canje gambeta_canjes%rowtype;
begin
  if v_uid is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  select * into v_canje from gambeta_canjes
   where id = p_canje and estado = 'esperando_ok' and para_usuario = v_uid
   for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'sin_pedido'); end if;

  if p_acepta then
    insert into gambeta_permisos (usuario_id, grupo_id) values (v_uid, v_canje.grupo_id) on conflict do nothing;
    update gambeta_canjes set estado = 'pendiente', actualizado = now() where id = p_canje;
    return jsonb_build_object('ok', true, 'estado', 'pendiente');
  end if;
  update gambeta_canjes set estado = 'rechazado', actualizado = now(), terminado = now() where id = p_canje;
  update gambeta_grupos
     set puntos = least(puntos + v_canje.puntos, (select tope_puntos from gambeta_config where id)), actualizado = now()
   where grupo_id = v_canje.grupo_id;
  return jsonb_build_object('ok', true, 'estado', 'rechazado');
end;
$$;

-- 10. Para generar-canje (solo el servidor): toma un canje para hacer su imagen. Sirve si está pendiente, o si quedó
--     «generando» hace más de 15 minutos (la función se cortó a la mitad). Quien lo pide tiene que ser el admin del
--     grupo o, en la figurita, la persona (que acaba de aceptar)
create or replace function tomar_canje_gambeta(p_canje bigint, p_uid uuid) returns gambeta_canjes
language plpgsql security definer set search_path = public
as $$
declare
  v_canje gambeta_canjes%rowtype;
begin
  update gambeta_canjes c set estado = 'generando', actualizado = now()
   where c.id = p_canje
     and (c.estado = 'pendiente' or (c.estado = 'generando' and c.actualizado < now() - interval '15 minutes'))
     and (c.para_usuario = p_uid
          or exists (select 1 from grupos g where g.id = c.grupo_id and g.admin_id::text = p_uid::text))
  returning * into v_canje;
  return v_canje;   -- vacío (id null) si no había nada para tomar
end;
$$;

-- 11. Para generar-canje (solo el servidor): cierra el canje. Con imagen, queda listo (el escudo pasa a ser la foto del
--     grupo); sin imagen, falla y el grupo recupera los puntos
create or replace function cerrar_canje_gambeta(p_canje bigint, p_imagen text, p_error text default null) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_canje gambeta_canjes%rowtype;
begin
  select * into v_canje from gambeta_canjes where id = p_canje and estado = 'generando' for update;
  if not found then return; end if;
  if p_imagen is not null then
    update gambeta_canjes set estado = 'listo', imagen_url = p_imagen, actualizado = now(), terminado = now()
     where id = p_canje;
    if v_canje.premio = 'escudo' then
      update grupos set foto_url = p_imagen where id = v_canje.grupo_id;
    end if;
  else
    update gambeta_canjes set estado = 'fallido', error = left(p_error, 500), actualizado = now(), terminado = now()
     where id = p_canje;
    update gambeta_grupos
       set puntos = least(puntos + v_canje.puntos, (select tope_puntos from gambeta_config where id)), actualizado = now()
     where grupo_id = v_canje.grupo_id;
  end if;
end;
$$;

revoke execute on function gambeta_visible_para(uuid), gambeta_motivo_canje(integer, text, uuid),
  tomar_canje_gambeta(bigint, uuid), cerrar_canje_gambeta(bigint, text, text) from public, anon, authenticated;
grant execute on function tomar_canje_gambeta(bigint, uuid), cerrar_canje_gambeta(bigint, text, text) to service_role;
revoke execute on function canjes_gambeta(integer), pedir_canje_gambeta(integer, text, jsonb, uuid),
  responder_figurita_gambeta(bigint, boolean) from public, anon, authenticated;
grant execute on function canjes_gambeta(integer), pedir_canje_gambeta(integer, text, jsonb, uuid),
  responder_figurita_gambeta(bigint, boolean) to authenticated;

-- Control: tiene que dar 3 tablas, 5 premios, el bucket y 8 funciones
select
  (select count(*) from information_schema.tables where table_schema = 'public'
     and table_name in ('gambeta_premios', 'gambeta_canjes', 'gambeta_permisos')) as tablas,
  (select count(*) from gambeta_premios) as premios,
  (select count(*) from storage.buckets where id = 'gambeta') as bucket,
  (select count(*) from pg_proc where proname in ('gambeta_visible_para', 'gambeta_color_valido', 'gambeta_motivo_canje',
     'canjes_gambeta', 'pedir_canje_gambeta', 'responder_figurita_gambeta', 'tomar_canje_gambeta',
     'cerrar_canje_gambeta')) as funciones;
