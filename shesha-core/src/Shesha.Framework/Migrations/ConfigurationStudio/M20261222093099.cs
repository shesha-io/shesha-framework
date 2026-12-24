using FluentMigrator;
using Shesha.FluentMigrator;

namespace Shesha.Migrations.ConfigurationStudio
{
    [Migration(20261222093099)]
    public class M20261222093099 : OneWayMigration
    {
        public override void Up()
        {
            IfDatabase("SqlServer").Execute.Sql(@"insert into 
	frwk.configuration_items
	(id, 
	name, 
	description, 
	item_type, 
	suppress, 
	is_code_based, 
	is_codegen_pending, 
	creation_time,
	creator_user_id,
	last_modification_time,
	last_modifier_user_id,
	is_deleted,
	deletion_time,
	deleter_user_id)
select
	id,
	name,
	description,
	'permission-scope-param', -- item_type
	0, -- suppress
	0, -- is_code_based
	0, -- is_codegen_pending
	creation_time,
	creator_user_id,
	last_modification_time,
	last_modifier_user_id,
	is_deleted,
	deletion_time,
	deleter_user_id
from
	frwk.permission_scope_params
where
	not exists (select 1 from frwk.configuration_items where id = frwk.permission_scope_params.id)");
            IfDatabase("PostgreSql").Execute.Sql(@"insert into 
	frwk.configuration_items
	(id, 
	name, 
	description, 
	item_type, 
	suppress, 
	is_code_based, 
	is_codegen_pending, 
	creation_time,
	creator_user_id,
	last_modification_time,
	last_modifier_user_id,
	is_deleted,
	deletion_time,
	deleter_user_id)
select
	id,
	name,
	description,
	'permission-scope-param', -- item_type
	false, -- suppress
	false, -- is_code_based
	false, -- is_codegen_pending
	creation_time,
	creator_user_id,
	last_modification_time,
	last_modifier_user_id,
	is_deleted,
	deletion_time,
	deleter_user_id
from
	frwk.permission_scope_params
where
	not exists (select 1 from frwk.configuration_items where id = frwk.permission_scope_params.id)");

			Execute.Sql("drop view frwk.vw_actual_permission_assignments");
			Execute.Sql("drop view frwk.vw_actual_role_appointment_param_values");
			Execute.Sql("drop view frwk.vw_role_appointments_with_scope_params");

            Delete.ForeignKey("FK_permission_scope_params_creator_user_id_AbpUsers_Id").OnTable("permission_scope_params").InSchema("frwk");
			Delete.ForeignKey("FK_permission_scope_params_deleter_user_id_AbpUsers_Id").OnTable("permission_scope_params").InSchema("frwk");
			Delete.ForeignKey("FK_permission_scope_params_last_modifier_user_id_AbpUsers_Id").OnTable("permission_scope_params").InSchema("frwk");

			IfDatabase("SqlServer").Execute.Sql(@"ALTER TABLE frwk.permission_scope_params DROP CONSTRAINT DF_permission_scope_params_creation_time");
            IfDatabase("SqlServer").Execute.Sql(@"ALTER TABLE frwk.permission_scope_params DROP CONSTRAINT DF_permission_scope_params_is_deleted");
            IfDatabase("SqlServer").Execute.Sql(@"DROP INDEX uq_frwk_permission_scope_params_normalized_name ON frwk.permission_scope_params");

            Delete.Column("creation_time").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("creator_user_id").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("last_modification_time").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("last_modifier_user_id").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("is_deleted").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("deletion_time").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("deleter_user_id").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("name").FromTable("permission_scope_params").InSchema("frwk");
            Delete.Column("description").FromTable("permission_scope_params").InSchema("frwk");

            AddConfigItemFk("permission_scope_params");

            IfDatabase("SqlServer").Execute.Sql(@"create or alter view frwk.vw_role_scope_params as 
select 
	r.id as role_id,
	rtci.id as role_type_id,
	psp.id as parameter_id,
	pspci.name as parameter_name,
	psp.normalized_name	parameter_normalized_name,
	psp.allow_global_appointments,
	psp.entity_type_module,
	psp.entity_type_name
from 
	frwk.roles r
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = 0
	inner join frwk.configuration_items rtci on rtci.id = r.role_type_id and rtci.is_deleted = 0
	inner join frwk.role_type_scope_params rtsp on rtsp.role_type_id = r.role_type_id and rtsp.is_deleted = 0
    inner join frwk.permission_scope_params psp on psp.id = rtsp.parameter_id
	inner join frwk.configuration_items pspci on pspci.id = psp.id and pspci.is_deleted = 0");

            IfDatabase("SqlServer").Execute.Sql(@"create or alter view frwk.vw_role_appointments_with_scope_params as 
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
from 
	frwk.role_appointments app
	outer apply (
		select
			ra.id,
			json_query(
				coalesce(
					'{' + string_agg(
						cast(
							'""' + string_escape(rsp.parameter_normalized_name, 'json') + '"":'
							+ '{""is_global"":'
							+ case when a.is_global = 1 then 'true' else 'false' end
							+ ',""values"":'
							+ coalesce(a.values_list, '[]') -- already JSON, do not escape
							+ '}'
						as varchar(max)),
						','
					) + '}',
					'{}'
				)
			) as params
		from 
			frwk.role_appointments ra
			inner join frwk.vw_role_scope_params rsp on rsp.role_id = ra.role_id
			left join rapv_agg a on a.appointment_id = ra.id and a.parameter_id = rsp.parameter_id
		where
			ra.id = app.id			
		group by ra.id
	) json
where app.is_deleted = 0;");

            IfDatabase("SqlServer").Execute.Sql(@"create or alter view frwk.vw_actual_permission_assignments as 
select 
	coalesce(cast(ra.id as varchar(40)), '') + '|' + 
	coalesce(cast(rp.id as varchar(40)), '') + '|' + 
	coalesce(cast(rsp.parameter_id as varchar(40)), '') + '|' + 
	coalesce(cast(pv.id as varchar(40)), '') as id,
	ra.id as appointment_id,
	rm.name as role_module,
	rci.name as role_name,
	ra.person_id,
	rp.permission,
	rsp.parameter_id as param_id,
	pv.value_type as param_value_type,
	(case pv.value_type when 'global' then 1 else 0 end) as param_is_global,
	pv.value as param_value
from 
	frwk.role_appointments ra
	inner join frwk.roles r on r.id = ra.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = 0
	inner join frwk.modules rm on rm.id = rci.module_id and rm.is_deleted = 0 and rm.is_enabled = 1
	inner join frwk.role_permissions rp on rp.role_id = r.id and rp.is_deleted = 0

	left join frwk.configuration_items rtci on rtci.id = r.role_type_id and rtci.is_deleted = 0
	left join frwk.vw_role_scope_params rsp on rsp.role_id = ra.role_id
	left join frwk.role_appointment_param_values pv on pv.appointment_id = ra.id and pv.parameter_id = rsp.parameter_id and pv.is_deleted = 0
where
	ra.is_deleted = 0
	and rci.is_overriden = 0
	and rp.is_granted = 1
	and (r.role_type_id is null or rtci.id is not null)
	and (rsp.parameter_id is null or rsp.allow_global_appointments = 1 or coalesce(pv.value_type, '') <> 'global')	
");

            IfDatabase("SqlServer").Execute.Sql(@"create or alter view [frwk].[vw_actual_role_appointment_param_values] as
select 
	pv.id,
	app.id as appointment_id,
	rci.name as role_id_name,
	rm.name as role_id_module,
	app.person_id,
	rsp.parameter_name as param_name,
	rsp.entity_type_module,
	rsp.entity_type_name,
	pv.value,
	pv.value_type,
	(case pv.value_type when 'global' then 1 else 0 end) as is_global,
    rsp.parameter_normalized_name as param_normalized_name
from 
	frwk.role_appointments app
	
	inner join frwk.roles r on r.id = app.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = 0
	inner join frwk.modules rm on rm.id = rci.module_id and rm.is_deleted = 0 and rm.is_enabled = 1

	inner join frwk.role_types rt on rt.id = r.role_type_id
	inner join frwk.configuration_items rtci on rtci.id = rt.id and rtci.is_deleted = 0

	inner join frwk.vw_role_scope_params rsp on rsp.role_id = app.role_id
	inner join frwk.role_appointment_param_values pv on pv.appointment_id = app.id and pv.parameter_id = rsp.parameter_id and pv.is_deleted = 0
where
	rci.is_overriden = 0
	and app.is_deleted = 0
	and (rsp.allow_global_appointments = 1 or pv.value_type <> 'global')
");

            IfDatabase("PostgreSql").Execute.Sql(@"create or replace view frwk.vw_role_scope_params as 
select 
	r.id as role_id,
	rtci.id as role_type_id,
	psp.id as parameter_id,
	pspci.name as parameter_name,
	psp.normalized_name	parameter_normalized_name,
	psp.allow_global_appointments,
	psp.entity_type_module,
	psp.entity_type_name
from 
	frwk.roles r
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = false
	inner join frwk.configuration_items rtci on rtci.id = r.role_type_id and rtci.is_deleted = false
	inner join frwk.role_type_scope_params rtsp on rtsp.role_type_id = r.role_type_id and rtsp.is_deleted = false
    inner join frwk.permission_scope_params psp on psp.id = rtsp.parameter_id
	inner join frwk.configuration_items pspci on pspci.id = psp.id and pspci.is_deleted = false");

            IfDatabase("PostgreSql").Execute.Sql(@"CREATE OR REPLACE VIEW frwk.vw_role_appointments_with_scope_params AS
WITH rapv_agg AS (
    SELECT
        appointment_id,
        parameter_id,
        bool_or(value_type = 'global')                                        as is_global,
        JSON_AGG(CAST(value AS varchar(50)) ORDER BY value)
            FILTER (WHERE value_type = 'value') AS values_list
    FROM frwk.role_appointment_param_values
    WHERE is_deleted = false
    GROUP BY appointment_id, parameter_id
)
SELECT
    app.id,
    app.role_id,
    app.person_id,
    COALESCE(j.params, '{}'::json) AS params
FROM frwk.role_appointments app
LEFT JOIN LATERAL (
    SELECT COALESCE(
        JSON_OBJECT_AGG(
            rsp.parameter_normalized_name,
            JSON_BUILD_OBJECT(
                'is_global', COALESCE(a.is_global, false),
                'values',    COALESCE(a.values_list, '[]'::json)
            )
        ),
        '{}'::json
    ) AS params
    FROM frwk.vw_role_scope_params rsp
    LEFT JOIN rapv_agg a
           ON a.appointment_id = app.id
          AND a.parameter_id   = rsp.parameter_id
    WHERE rsp.role_id = app.role_id
) j ON TRUE
WHERE app.is_deleted = false;");

            IfDatabase("PostgreSql").Execute.Sql(@"create or replace view frwk.vw_actual_permission_assignments as 
select 
	COALESCE(CAST(ra.id AS text), '') || '|' ||
    COALESCE(CAST(rp.id AS text), '') || '|' ||
	COALESCE(CAST(rsp.parameter_id AS text), '') || '|' ||
    COALESCE(CAST(pv.id AS text), '') AS id,
	ra.id as appointment_id,
	rm.name as role_module,
	rci.name as role_name,
	ra.person_id,
	rp.permission,
	rsp.parameter_id as param_id,
	pv.value_type as param_value_type,
	(case pv.value_type when 'global' then 1 else 0 end) as param_is_global,
	pv.value as param_value
from 
	frwk.role_appointments ra
	inner join frwk.roles r on r.id = ra.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = false
	inner join frwk.modules rm on rm.id = rci.module_id and rm.is_deleted = false and rm.is_enabled = true
	inner join frwk.role_permissions rp on rp.role_id = r.id and rp.is_deleted = false
	left join frwk.configuration_items rtci on rtci.id = r.role_type_id and rtci.is_deleted = false
	left join frwk.vw_role_scope_params rsp on rsp.role_id = ra.role_id
	left join frwk.role_appointment_param_values pv on pv.appointment_id = ra.id and pv.parameter_id = rsp.parameter_id and pv.is_deleted = false
where
	ra.is_deleted = false
	and rci.is_overriden = false
	and rp.is_granted = true
	and (r.role_type_id is null or rtci.id is not null)
	and (rsp.parameter_id is null or rsp.allow_global_appointments = true or coalesce(pv.value_type, '') <> 'global')
");

            IfDatabase("PostgreSql").Execute.Sql(@"create or replace view frwk.vw_actual_role_appointment_param_values as
select 
	pv.id,
	app.id as appointment_id,
	rci.name as role_id_name,
	rm.name as role_id_module,
	app.person_id,
	rsp.parameter_name as param_name,
	rsp.entity_type_module,
	rsp.entity_type_name,
	pv.value,
	pv.value_type,
	(case pv.value_type when 'global' then true else false end) as is_global,
    rsp.parameter_normalized_name as param_normalized_name
from 
	frwk.role_appointments app
	inner join frwk.roles r on r.id = app.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = false
	inner join frwk.modules rm on rm.id = rci.module_id and rm.is_deleted = false and rm.is_enabled = true
	inner join frwk.role_types rt on rt.id = r.role_type_id
	inner join frwk.configuration_items rtci on rtci.id = rt.id and rtci.is_deleted = false
	inner join frwk.vw_role_scope_params rsp on rsp.role_id = app.role_id
	inner join frwk.role_appointment_param_values pv on pv.appointment_id = app.id and pv.parameter_id = rsp.parameter_id and pv.is_deleted = false
where
	rci.is_overriden = false
	and app.is_deleted = false
	and (rsp.allow_global_appointments = true or pv.value_type <> 'global')");
        }

        private void AddConfigItemFk(string configItemCustomTable)
        {
            Create.ForeignKey($"fk_{configItemCustomTable}_ci_id")
                    .FromTable(configItemCustomTable).InSchema("frwk")
                    .ForeignColumn("id")
                    .ToTable("configuration_items").InSchema("frwk")
                    .PrimaryColumn("id");
        }
    }
}
