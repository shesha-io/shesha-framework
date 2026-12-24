using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems.Distribution;
using Shesha.Domain;
using System.Collections.Generic;

namespace Shesha.PermissionScopeParameters.Distribution.Dto
{
    /// <summary>
    /// Distributed <see cref="PermissionScopeParameter"/>
    /// </summary>
    public class DistributedPermissionScopeParameter: DistributedConfigurableItemBase
    {
        /// <summary>
        /// If true, this scope parameter supports `Is Global` appointments on role level
        /// </summary>
        public bool AllowGlobalAppointments { get; set; }

        /// <summary>
        /// Type of entity related to scope
        /// </summary>
        public EntityTypeIdentifier EntityType { get; set; }

        /// <summary>
        /// Id of the form that is used as parameter editor
        /// </summary>
        public FormIdentifier EditForm { get; set; }

        public List<DataFilter> DataFilters { get; set; } = new List<DataFilter>();

        public class DataFilter 
        {
            public EntityTypeIdentifier EntityType { get; set; }
            public string Expression { get; set; }
        }
    }
}
