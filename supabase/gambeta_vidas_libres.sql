-- La Gambeta (2/12/2026): vidas libres para probar el juego. Con el interruptor prendido y la llave en prueba, las
-- cuentas del panel juegan todas las veces que quieran: el juego abre siempre listo para jugar (con «Jugar de nuevo»
-- al terminar) y cada partida vuelve a empezar la fila del día (se borra la anterior; los puntos que ya le sumó al
-- grupo quedan). El ranking muestra solo la última partida de cada día. Con la llave abierta no vale, aunque el
-- interruptor quede prendido: el Plan 10 siempre tiene una sola vida.
-- Correr una vez en el SQL Editor (después de gambeta.sql). Después:
--   prender:  update gambeta_config set vidas_libres = true;
--   apagar:   update gambeta_config set vidas_libres = false;

alter table gambeta_config add column if not exists vidas_libres boolean not null default false;

-- Vidas libres para esta cuenta: interruptor prendido, llave en prueba y cuenta del panel
create or replace function gambeta_vidas_libres(p_uid uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select c.vidas_libres and c.estado = 'prueba' and (coalesce(p.is_admin, false) or coalesce(p.acceso_panel, false))
    from gambeta_config c left join perfiles p on p.id = p_uid
    where c.id
  ), false)
$$;
revoke execute on function gambeta_vidas_libres(uuid) from public, anon, authenticated;

-- 5. (de gambeta.sql) Lo que necesita la pantalla del juego. Con vidas libres, sin la partida de hoy: el juego abre
--    listo para jugar, y vidasLibres le dice a la web que muestre «Jugar de nuevo»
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
  v_libres  boolean;
begin
  if v_uid is null then
    return jsonb_build_object('puede', false, 'motivo', 'sin_sesion', 'abierta', v_abierta);
  end if;
  if not gambeta_puede_jugar(v_uid) then
    return jsonb_build_object('puede', false, 'motivo', 'sin_acceso', 'abierta', v_abierta);
  end if;

  v_libres := gambeta_vidas_libres(v_uid);
  if not v_libres then
    select * into v_partida from gambeta_partidas where usuario_id = v_uid and fecha = v_hoy;
  end if;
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
    'tope', (select tope_puntos from gambeta_config where id),
    'vidasLibres', v_libres);
end;
$$;

-- 7. (de gambeta.sql) Arrancar la partida del día: gasta la vida. Con vidas libres, antes se borra la de hoy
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
  if gambeta_vidas_libres(v_uid) then
    delete from gambeta_partidas where usuario_id = v_uid and fecha = v_hoy;
  end if;
  insert into gambeta_partidas (usuario_id, fecha, grupo_id) values (v_uid, v_hoy, v_grupo)
  on conflict (usuario_id, fecha) do nothing;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'ya_jugo'); end if;
  return jsonb_build_object('ok', true, 'fecha', v_hoy, 'grupo', v_grupo);
end;
$$;
