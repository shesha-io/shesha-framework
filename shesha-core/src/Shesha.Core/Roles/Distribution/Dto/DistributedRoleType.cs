using Shesha.ConfigurationItems.Distribution;
using Shesha.Domain;
using System.Collections.Generic;

namespace Shesha.Roles.Distribution.Dto
{
    /// <summary>
    /// Distributed Role Type
    /// </summary>
    public class DistributedRoleType : DistributedConfigurableItemBase
    {
        public List<string>? RequiredPermissions { get; set; }
        public List<ScopeParam> ScopeParams { get; set; } = new();

        public class ScopeParam 
        {
            public PermissionScopeParameterIdentifier ScopeParameter { get; set; }
            public bool IsRequired { get; set; }
        }
    }
}
