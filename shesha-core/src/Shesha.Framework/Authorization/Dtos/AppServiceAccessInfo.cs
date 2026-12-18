using Shesha.Domain.Enums;
using System.Collections.Generic;

namespace Shesha.Authorization.Dtos
{
    public class AppServiceAccessInfo
    {
        /// <summary>
        /// A list of permissions to authorize. 
        /// </summary>
        public List<string> Permissions { get; set; }

        /// <summary>
        /// Access type
        /// </summary>
        public RefListPermissionedAccess Access { get; set; }

        /// <summary>
        /// If true, indicates that current settings are hardcoded
        /// </summary>
        public bool IsHardCoded { get; set; }
    }
}
