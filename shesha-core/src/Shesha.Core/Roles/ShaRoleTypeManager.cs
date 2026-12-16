using Abp.Dependency;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems;

namespace Shesha.Roles
{
    /// <summary>
    /// Role manager
    /// </summary>
    public class ShaRoleTypeManager : ConfigurationItemManager<RoleTypeConfig>, IShaRoleTypeManager, ITransientDependency
    {
    }
}
