using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems.Exceptions;
using Shesha.Domain;

namespace Shesha.Roles.Exceptions
{
    /// <summary>
    /// Role type not found exception
    /// </summary>
    public class RoleTypeNotFoundException : ConfigurationItemNotFoundException
    {
        public RoleTypeNotFoundException(RoleTypeIdentifier id) : this(id.Module, id.Name) 
        { 
        }

        public RoleTypeNotFoundException(string? module, string name) : base(RoleTypeConfig.ItemTypeName, module, name, null)
        {
        }
    }
}
