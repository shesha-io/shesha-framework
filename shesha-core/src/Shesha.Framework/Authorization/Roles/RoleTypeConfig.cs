using Shesha.Domain;
using Shesha.Domain.Attributes;
using Shesha.Domain.Constants;
using Shesha.Domain.Enums;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace Shesha.Authorization.Roles
{
    /// <summary>
    /// Role Type Config
    /// </summary>
    [Entity(FriendlyName = "Role Type Config",
        IsConfigurable = false,
        CrudActions = CrudActions.All,
        CrudActionsAccess = CrudActionsAccess.RequiresPermissions,
        CrudActionsPermissions = [PermissionNames.Application_Configure, PermissionNames.Role_Manage]
    )]
    [EntityAuthorize(CrudAction.Read, [PermissionNames.Application_Configure, PermissionNames.Role_Manage])]
    [FixedView(ConfigurationItemsViews.Create, SheshaFrameworkModule.ModuleName, "cs-role-type-create")]
    [JoinedProperty("role_types", Schema = "frwk")]
    [Prefix(UsePrefixes = false)]
    [DiscriminatorValue(ItemTypeName)]
    [SnakeCaseNaming]
    public class RoleTypeConfig : ConfigurationItem
    {
        public const string ItemTypeName = "role-type";
        public override string ItemType => ItemTypeName;

        [SaveAsJson]
        [Display(Name = "Required Permissions", Description = "Specific permissions that may be required to be able to assign this role")]
        public virtual List<string>? RequiredPermissions { get; set; }

        public override string ToString()
        {
            return Name;
        }

        public virtual RoleTypeIdentifier GetIdentifier()
        {
            return new RoleTypeIdentifier(Module?.Name, Name);
        }
    }
}
