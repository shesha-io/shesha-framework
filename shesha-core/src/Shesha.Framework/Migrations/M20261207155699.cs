using FluentMigrator;
using Shesha.FluentMigrator;

namespace Shesha.Migrations
{
    [Migration(20261207155699)]
    public class M20261207155699 : OneWayMigration
    {
        public override void Up()
        {
            IfDatabase("SqlServer").Execute.Sql(@"create view frwk.vw_actual_role_appointment_param_values as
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
	(case pv.value_type when 'global' then 1 else 0 end) as is_global
from 
	frwk.role_appointments app
	
	inner join frwk.roles r on r.id = app.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = 0
	inner join frwk.modules rm on rm.id = rci.module_id

	inner join frwk.role_types rt on rt.id = r.role_type_id
	inner join frwk.configuration_items rtci on rtci.id = rt.id /*and rtci.is_deleted = 0*/

	inner join frwk.role_type_scope_params rtsp on rtsp.role_type_id = rt.id and rtsp.is_deleted = 0
	inner join frwk.permission_scope_params sp on sp.id = rtsp.parameter_id and sp.is_deleted = 0
	
	inner join frwk.role_appointment_param_values pv on pv.appointment_id = app.id and pv.parameter_id = rtsp.parameter_id and pv.is_deleted = 0
where
	rci.is_overriden = 0
	and app.is_deleted = 0
	and (sp.allow_global_appointments = 1 or pv.value_type <> 'global')");

			IfDatabase("PostgreSql").Execute.Sql(@"create view frwk.vw_actual_role_appointment_param_values as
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
	(case pv.value_type when 'global' then true else false end) as is_global
from 
	frwk.role_appointments app
	inner join frwk.roles r on r.id = app.role_id
	inner join frwk.configuration_items rci on rci.id = r.id and rci.is_deleted = false
	inner join frwk.modules rm on rm.id = rci.module_id
	inner join frwk.role_types rt on rt.id = r.role_type_id
	inner join frwk.configuration_items rtci on rtci.id = rt.id /*and rtci.is_deleted = false*/
	inner join frwk.role_type_scope_params rtsp on rtsp.role_type_id = rt.id and rtsp.is_deleted = false
	inner join frwk.permission_scope_params sp on sp.id = rtsp.parameter_id and sp.is_deleted = false
	inner join frwk.role_appointment_param_values pv on pv.appointment_id = app.id and pv.parameter_id = rtsp.parameter_id and pv.is_deleted = false
where
	rci.is_overriden = false
	and app.is_deleted = false
	and (sp.allow_global_appointments = true or pv.value_type <> 'global')");
        }
    }
}
