using Shesha.ConfigurationItems.Models;
using Shesha.Domain;

namespace Shesha.Roles.Models
{
    /// <summary>
    /// Create form input
    /// </summary>
    public class CreateRoleInput : CreateItemInput
    {
        public RoleTypeIdentifier? RoleTypeId { get; set; }
    }
}
