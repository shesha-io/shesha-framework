using FluentMigrator;
using Shesha.FluentMigrator;

namespace Shesha.Migrations.ConfigurationStudio
{
    [Migration(20261217121699)]
    public class M20261217121699 : OneWayMigration
    {
        public override void Up()
        {
            IfDatabase("SqlServer").Execute.Sql(@"create or alter view frwk.vw_actual_role_appointment_param_values as
select 
	pv.id,
	app.id as appointment_id,
	rci.name as role_id_name,
	rm.name as role_id_module,
	app.person_id,
	sp.name as param_name,
	sp.entity_type_module,
	sp.entity_type_name,
	pv.value,
	pv.value_type,
	(case pv.value_type when 'global' then 1 else 0 end) as is_global,
    sp.normalized_name as param_normalized_name
from 
	frwk.role_appointments app
	
	inner join frwk.roles r on r.id = app.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = 0
	inner join frwk.modules rm on rm.id = rci.module_id and rm.is_deleted = 0 and rm.is_enabled = 1

	inner join frwk.role_types rt on rt.id = r.role_type_id
	inner join frwk.configuration_items rtci on rtci.id = rt.id and rtci.is_deleted = 0

	inner join frwk.role_type_scope_params rtsp on rtsp.role_type_id = rt.id and rtsp.is_deleted = 0
	inner join frwk.permission_scope_params sp on sp.id = rtsp.parameter_id and sp.is_deleted = 0
	
	inner join frwk.role_appointment_param_values pv on pv.appointment_id = app.id and pv.parameter_id = rtsp.parameter_id and pv.is_deleted = 0
where
	rci.is_overriden = 0
	and app.is_deleted = 0
	and (sp.allow_global_appointments = 1 or pv.value_type <> 'global')");

            IfDatabase("PostgreSql").Execute.Sql(@"create or replace view frwk.vw_actual_role_appointment_param_values as
select 
	pv.id,
	app.id as appointment_id,
	rci.name as role_id_name,
	rm.name as role_id_module,
	app.person_id,
	sp.name as param_name,
	sp.entity_type_module,
	sp.entity_type_name,
	pv.value,
	pv.value_type,
	(case pv.value_type when 'global' then true else false end) as is_global,
    sp.normalized_name as param_normalized_name
from 
	frwk.role_appointments app
	inner join frwk.roles r on r.id = app.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = false
	inner join frwk.modules rm on rm.id = rci.module_id and rm.is_deleted = false and rm.is_enabled = true
	inner join frwk.role_types rt on rt.id = r.role_type_id
	inner join frwk.configuration_items rtci on rtci.id = rt.id and rtci.is_deleted = false
	inner join frwk.role_type_scope_params rtsp on rtsp.role_type_id = rt.id and rtsp.is_deleted = false
	inner join frwk.permission_scope_params sp on sp.id = rtsp.parameter_id and sp.is_deleted = false
	inner join frwk.role_appointment_param_values pv on pv.appointment_id = app.id and pv.parameter_id = rtsp.parameter_id and pv.is_deleted = false
where
	rci.is_overriden = false
	and app.is_deleted = false
	and (sp.allow_global_appointments = true or pv.value_type <> 'global')");

            Execute.Sql("drop view frwk.vw_role_appointments_with_scope_params");

            IfDatabase("SqlServer").Execute.Sql(@"create view frwk.vw_role_appointments_with_scope_params as 
with rapv_agg as (
    select
        appointment_id,
        parameter_id,
        max(case when value_type = 'global' then 1 else 0 end) as is_global,
        json_query(
            '[' + coalesce(
                string_agg(
                    case when value_type = 'value'
                         then '""' + cast(value as varchar(50)) + '""'
                    end,
                    ','
                ) within group (order by value),
                ''
            ) + ']'
        ) as values_list
    from 
		frwk.role_appointment_param_values
	where
		is_deleted = 0
    group by appointment_id, parameter_id
)
select
    app.id,
    app.role_id,
    app.person_id,
    json.params
from frwk.role_appointments app
cross apply (
    select
        ra.id,
        json_query(
            coalesce(
                '{' + string_agg(
                    cast(
                        '""' + string_escape(psp.normalized_name, 'json') + '"":'
                        + '{""is_global"":'
                        + case when a.is_global = 1 then 'true' else 'false' end
                        + ',""values"":'
                        + coalesce(a.values_list, '[]')          -- already JSON, do not escape
                        + '}'
                    as varchar(max)),
                    ','
                ) + '}',
                '{}'
            )
        ) as params
    from 
        frwk.role_appointments ra
        left join frwk.roles                   r    on r.id             = ra.role_id
        left join frwk.role_type_scope_params  rtsp on rtsp.role_type_id = r.role_type_id and rtsp.is_deleted = 0
        left join frwk.permission_scope_params psp  on psp.id           = rtsp.parameter_id
        left join rapv_agg                     a    on a.appointment_id = ra.id
                                                  and a.parameter_id   = psp.id
    where
        r.id = ra.role_id
        and ra.id = app.id
    group by ra.id
) json
where app.is_deleted = 0;");

            IfDatabase("PostgreSql").Execute.Sql(@"create or replace view frwk.vw_role_appointments_with_scope_params as 
with rapv_agg as (
    select
        appointment_id,
        parameter_id,
        bool_or(value_type = 'global')                                        as is_global,
        coalesce(
            jsonb_agg(value order by value) filter (where value_type = 'value'),
            '[]'::jsonb
        )                                                                     as values_list
    from 
		frwk.role_appointment_param_values
	where
		is_deleted = false
    group by appointment_id, parameter_id
)
select
    app.id,
    app.role_id,
    app.person_id,
    j.params
from frwk.role_appointments app
cross join lateral (
    select coalesce(
        jsonb_object_agg(
            psp.normalized_name,
            jsonb_build_object(
                'is_global', coalesce(a.is_global, false),
                'values',    coalesce(a.values_list, '[]'::jsonb)
            )
        ) filter (where psp.id is not null),
        '{}'::jsonb
    ) as params
    from frwk.role_appointments ra
    left join frwk.roles r on r.id = ra.role_id
    left join frwk.role_type_scope_params rtsp on rtsp.role_type_id = r.role_type_id  and rtsp.is_deleted = false
    left join frwk.permission_scope_params psp on psp.id = rtsp.parameter_id and psp.is_deleted = false
    left join rapv_agg a on a.appointment_id = ra.id and a.parameter_id = psp.id
    where r.id = ra.role_id
      and ra.id = app.id
) j
where not app.is_deleted;");
        }
    }
}
