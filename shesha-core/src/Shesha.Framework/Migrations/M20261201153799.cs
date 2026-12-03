using FluentMigrator;
using Shesha.FluentMigrator;

namespace Shesha.Migrations
{
    [Migration(20261201153799)]
    public class M20261201153799 : OneWayMigration
    {
        public override void Up()
        {
            Execute.Sql(@"update
	frwk.permissioned_objects
set
	md5 = 'to-update',
	access_lkp = 2 /*inherited*/
where
	(object = 'Shesha.Domain.Address' or parent = 'Shesha.Domain.Address' or 
	object = 'Shesha.Scheduler.Domain.ScheduledJobTrigger' or parent = 'Shesha.Scheduler.Domain.ScheduledJobTrigger')
	and module_id in (
		select 
			id 
		from 
			frwk.modules
		where
			name = 'Shesha'
	)");
        }
    }
}
