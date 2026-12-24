using Shesha.ConfigurationItems.Distribution;
using Shesha.Domain;
using System.Collections.Generic;

namespace Shesha.Roles.Distribution.Dto
{
    /// <summary>
    /// Distributed ShaRole
    /// </summary>
    public class DistributedShaRole : DistributedConfigurableItemBase
    {
        public string NameSpace { get; set; }

        public IList<DistributedShaRolePermission> Permissions { get; set; }

        public bool HardLinkToApplication { get; set; }

        public RoleTypeIdentifier? RoleType { get; set; }
    }
}
