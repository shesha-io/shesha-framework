using Abp.Dependency;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems.Distribution;
using Shesha.Roles.Distribution.Dto;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.DynamicEntities.Distribution
{
    /// inheritedDoc
    public class RoleTypeExport : ConfigurableItemExportBase<RoleTypeConfig, DistributedRoleType>, IRoleTypeExport, ITransientDependency
    {
        public string ItemType => RoleTypeConfig.ItemTypeName;

        public RoleTypeExport()
        {
        }

        protected override Task MapCustomPropsAsync(RoleTypeConfig item, DistributedRoleType result)
        {
            result.RequiredPermissions = item.RequiredPermissions?.ToList();
            return Task.CompletedTask;
        }
    }
}