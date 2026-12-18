using FluentMigrator;
using Shesha.FluentMigrator;

namespace Shesha.Migrations.ConfigurationStudio
{
    [Migration(20261218142199)]
    public class M20261218142199 : OneWayMigration
    {
        public override void Up()
        {
            IfDatabase("SqlServer").Execute.Sql(@"create or alter view frwk.vw_actual_permission_assignments as 
select 
	coalesce(cast(ra.id as varchar(40)), '') + '|' + 
	coalesce(cast(rp.id as varchar(40)), '') + '|' + 
	coalesce(cast(pv.id as varchar(40)), '') as id,
	ra.id as appointment_id,
	rm.name as role_module,
	rci.name as role_name,
	ra.person_id,
	rp.permission,
	psp.id as param_id,
	pv.value_type as param_value_type,
	pv.is_global as param_is_global,
	pv.value as param_value
from 
	frwk.role_appointments ra
	inner join frwk.roles r on r.id = ra.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = 0
	inner join frwk.modules rm on rm.id = rci.module_id
	inner join frwk.role_permissions rp on rp.role_id = r.id
	left join frwk.role_type_scope_params rtsp on rtsp.role_type_id = r.role_type_id and rtsp.is_deleted = 0
    left join frwk.permission_scope_params psp on psp.id = rtsp.parameter_id and psp.is_deleted = 0
	left join frwk.role_appointment_param_values pv on pv.appointment_id = ra.id and pv.parameter_id = rtsp.parameter_id and pv.is_deleted = 0
where
	rci.is_overriden = 0");

            IfDatabase("PostgreSql").Execute.Sql(@"create or replace view frwk.vw_actual_permission_assignments as
select 
	COALESCE(CAST(ra.id AS text), '') || '|' ||
    COALESCE(CAST(rp.id AS text), '') || '|' ||
    COALESCE(CAST(pv.id AS text), '') AS id,
	ra.id as appointment_id,
	rm.name as role_module,
	rci.name as role_name,
	ra.person_id,
	rp.permission,
	psp.id as param_id,
	pv.value_type as param_value_type,
	pv.is_global as param_is_global,
	pv.value as param_value
from 
	frwk.role_appointments ra
	inner join frwk.roles r on r.id = ra.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = false
	inner join frwk.modules rm on rm.id = rci.module_id
	inner join frwk.role_permissions rp on rp.role_id = r.id
	left join frwk.role_type_scope_params rtsp on rtsp.role_type_id = r.role_type_id and rtsp.is_deleted = false
    left join frwk.permission_scope_params psp on psp.id = rtsp.parameter_id and psp.is_deleted = false
	left join frwk.role_appointment_param_values pv on pv.appointment_id = ra.id and pv.parameter_id = rtsp.parameter_id and pv.is_deleted = false
where
	rci.is_overriden = false");
        }
    }
}
