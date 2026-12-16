using Shesha.Authorization.Roles;

namespace Shesha.Roles.Models
{
    /// <summary>
    /// Container for role-specific data needed during role creation
    /// </summary>
    public class RoleCreationData
    {
        /// <summary>
        /// Form input data from the request
        /// </summary>
        public RoleTypeConfig? RoleType { get; set; }
    }
}
