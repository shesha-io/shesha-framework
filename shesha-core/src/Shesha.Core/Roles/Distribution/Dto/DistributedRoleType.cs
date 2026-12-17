using Shesha.ConfigurationItems.Distribution;
using System.Collections.Generic;

namespace Shesha.Roles.Distribution.Dto
{
    /// <summary>
    /// Distributed Role Type
    /// </summary>
    public class DistributedRoleType : DistributedConfigurableItemBase
    {
        public List<string>? RequiredPermissions { get; set; }
    }
}
