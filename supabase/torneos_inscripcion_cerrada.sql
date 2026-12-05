-- Torneos (5/12/2026): el listado del modo organizador sabe si la inscripción ya cerró por la fecha límite, para
-- decir «Inscripción cerrada» como el listado público y la página del torneo (antes decía «Inscripción abierta»
-- aunque la fecha hubiera pasado). Suma solo el dato inscripcionAbierta a cada torneo, con la misma cuenta que
-- torneo_detalle y torneos_publicos. Correr una vez en el SQL Editor; los permisos de la función no cambian.
-- La web anda igual sin esto: hasta que se corre, la etiqueta del listado queda como antes.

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
