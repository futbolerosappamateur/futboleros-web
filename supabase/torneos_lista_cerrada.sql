-- Torneos (9/12/2026): la pantalla «Torneos» del jugador sabe si la inscripción de cada equipo que anotó ya cerró
-- por la fecha límite. Pasada esa fecha la lista no se puede cambiar ni volver a anotar al equipo
-- (postular_grupo_torneo contesta «inscripción cerrada»), pero la pantalla seguía ofreciendo «Cambiar la lista» y el
-- aviso salía recién al guardar (ronda de pruebas del 8/12/2026). Suma dos datos al torneo de cada equipo:
-- inscripcionAbierta (la misma cuenta que torneo_detalle, torneos_publicos y torneos_organizador) e
-- inscripcionHasta. Correr una vez en el SQL Editor; los permisos de la función no cambian.
-- La web anda igual sin esto: hasta que se corre, mira si el torneo está entre los de inscripción abierta.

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
