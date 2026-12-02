-- La Gambeta (2/12/2026): el ranking devuelve también la foto de perfil de cada uno (para el medallón del mejor
-- gambeteador del mes en /gambeta/grupo). Correr una vez en el SQL Editor; los permisos de la función no cambian.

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
