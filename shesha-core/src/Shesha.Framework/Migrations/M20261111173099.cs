using FluentMigrator;
using Shesha.FluentMigrator;

namespace Shesha.Migrations
{
    [Migration(20261111173099)]
    public class M20261111173099 : OneWayMigration
    {
        public override void Up()
        {
            Create.Table("role_types").InSchema("frwk")
                .WithIdAsGuid("id")
                .WithColumn("required_permissions").AsStringMax().Nullable();
            AddConfigItemFk("role_types");

            // Shesha.Authorization.Roles.PermissionScopeParameter
            Create.Table("permission_scope_params").InSchema("frwk")
                .WithIdAsGuid("id")
                .WithFullAuditColumns(SnakeCaseDbObjectNames.Instance)
                .WithColumn("entity_type_module").AsString(200).Nullable()
                .WithColumn("entity_type_name").AsString(200).Nullable()
                .WithColumn("allow_global_appointments").AsBoolean().NotNullable().WithDefaultValue(false)
                .WithColumn("edit_form_module").AsString(200).Nullable()
                .WithColumn("edit_form_name").AsString(200).Nullable()
                .WithColumn("name").AsString(200)
                .WithColumn("description").AsStringMax().Nullable();

            // Shesha.Authorization.Roles.RoleTypeScopeParameter
            Create.Table("role_type_scope_params").InSchema("frwk")
                .WithIdAsGuid("id")
                .WithFullAuditColumns(SnakeCaseDbObjectNames.Instance)
                .WithColumn("is_required").AsBoolean()
                .WithColumn("parameter_id").AsGuid().Nullable().Indexed()
                .WithColumn("role_type_id").AsGuid().Nullable().Indexed();

            // Shesha.Domain.RoleAppointmentParameterValue
            Create.Table("role_appointment_param_values").InSchema("frwk")
                .WithIdAsGuid("id")
                .WithFullAuditColumns(SnakeCaseDbObjectNames.Instance)
                .WithColumn("appointment_id").AsGuid().NotNullable().Indexed()
                .WithColumn("parameter_id").AsGuid().NotNullable().Indexed()
                .WithColumn("value").AsGuid().Nullable()
                .WithColumn("value_type").AsString(20).NotNullable()
                .WithColumn("is_global").AsBoolean().NotNullable().WithDefaultValue(false);

            // Shesha.Domain.ScopeParameterDataFilter
            Create.Table("scope_param_data_filters").InSchema("frwk")
                .WithIdAsGuid("id")
                .WithFullAuditColumns(SnakeCaseDbObjectNames.Instance)
                .WithColumn("entity_type_module").AsString(200).Nullable()
                .WithColumn("entity_type_name").AsString(200).Nullable()
                .WithColumn("expression").AsStringMax()
                .WithColumn("parameter_id").AsGuid().Nullable().Indexed();

            // Shesha.Domain.ShaRole
            Alter.Table("roles").InSchema("frwk")
                .AddColumn("role_type_id").AsGuid().Nullable().Indexed();

            Create.ForeignKey("fk_role_type_scope_params_parameter_id").FromTable("role_type_scope_params").InSchema("frwk").ForeignColumn("parameter_id").ToTable("permission_scope_params").InSchema("frwk").PrimaryColumn("id");

            Create.ForeignKey("fk_role_type_scope_params_role_type_id").FromTable("role_type_scope_params").InSchema("frwk").ForeignColumn("role_type_id").ToTable("role_types").InSchema("frwk").PrimaryColumn("id");

            Create.ForeignKey("fk_role_appointment_param_values_appointment_id").FromTable("role_appointment_param_values").InSchema("frwk").ForeignColumn("appointment_id").ToTable("role_appointments").InSchema("frwk").PrimaryColumn("id");

            Create.ForeignKey("fk_role_appointment_param_values_parameter_id").FromTable("role_appointment_param_values").InSchema("frwk").ForeignColumn("parameter_id").ToTable("permission_scope_params").InSchema("frwk").PrimaryColumn("id");

            Create.ForeignKey("fk_scope_param_data_filters_parameter_id").FromTable("scope_param_data_filters").InSchema("frwk").ForeignColumn("parameter_id").ToTable("permission_scope_params").InSchema("frwk").PrimaryColumn("id");

            Create.ForeignKey("fk_configuration_items_role_type_id").FromTable("roles").InSchema("frwk").ForeignColumn("role_type_id").ToTable("role_types").InSchema("frwk").PrimaryColumn("id");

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
                        '""' + string_escape(psp.name, 'json') + '"":'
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
        left join frwk.role_type_scope_params  rtsp on rtsp.role_type_id = r.role_type_id
        left join frwk.permission_scope_params psp  on psp.id           = rtsp.parameter_id
        left join rapv_agg                     a    on a.appointment_id = ra.id
                                                  and a.parameter_id   = psp.id
    where
        r.id = ra.role_id
        and ra.id = app.id
    group by ra.id
) json
where app.is_deleted = 0;");

            IfDatabase("PostgreSql").Execute.Sql(@"create view frwk.vw_role_appointments_with_scope_params as 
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
            psp.name,
            jsonb_build_object(
                'is_global', coalesce(a.is_global, false),
                'values',    coalesce(a.values_list, '[]'::jsonb)
            )
        ) filter (where psp.id is not null),
        '{}'::jsonb
    ) as params
    from frwk.role_appointments ra
    left join frwk.roles                   r    on r.id             = ra.role_id
    left join frwk.role_type_scope_params  rtsp on rtsp.role_type_id = r.role_type_id
    left join frwk.permission_scope_params psp  on psp.id           = rtsp.parameter_id
    left join rapv_agg                     a    on a.appointment_id = ra.id
                                              and a.parameter_id   = psp.id
    where r.id = ra.role_id
      and ra.id = app.id
) j
where not app.is_deleted;");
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
