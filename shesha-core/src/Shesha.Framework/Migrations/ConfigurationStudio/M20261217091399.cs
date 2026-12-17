using FluentMigrator;
using Shesha.FluentMigrator;

namespace Shesha.Migrations.ConfigurationStudio
{
    [Migration(20261217091399)]
    public class M20261217091399 : OneWayMigration
    {
        public override void Up()
        {
            Create.Column("normalized_name").OnTable("permission_scope_params").InSchema("frwk").AsString(200).NotNullable().SetExistingRowsTo("");
            Execute.Sql(@"update frwk.permission_scope_params set normalized_name = name");

            IfDatabase("SqlServer").Execute.Sql(@"create unique index 
	uq_frwk_permission_scope_params_normalized_name
on 
	frwk.permission_scope_params(normalized_name)
where 
	is_deleted = 0");
            IfDatabase("PostgreSql").Execute.Sql(@"create unique index 
	uq_frwk_permission_scope_params_normalized_name
on 
	frwk.permission_scope_params(normalized_name)
where 
	is_deleted = false");
        }
    }
}
