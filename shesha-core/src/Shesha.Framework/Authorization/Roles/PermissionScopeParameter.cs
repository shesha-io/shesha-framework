using Shesha.Domain;
using Shesha.Domain.Attributes;
using Shesha.Domain.Constants;
using Shesha.Domain.Enums;
using Shesha.Utilities;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace Shesha.Authorization.Roles
{
    /// <summary>
    /// Permission Scope Parameter
    /// </summary>
    [EntityAuthorize(CrudAction.Read, [PermissionNames.Role_Manage, PermissionNames.Application_Configure])]
    [FixedView(ConfigurationItemsViews.Create, SheshaFrameworkModule.ModuleName, "cs-permission-scope-parameter-create")]
    [JoinedProperty("permission_scope_params", Schema = "frwk")]
    [Prefix(UsePrefixes = false)]
    [DiscriminatorValue(ItemTypeName)]
    [SnakeCaseNaming]
    public class PermissionScopeParameter : ConfigurationItem, IHasNormalizedFields
    {
        public const string ItemTypeName = "permission-scope-param";
        public override string ItemType => ItemTypeName;

        /// <summary>
        /// Normalized name. Is used for unique checks and bindings
        /// </summary>
        [StringLength(200)]
        public virtual string NormalizedName { get; set; }

        /// <summary>
        /// If true, this scope parameter supports `Is Global` appointments on role level
        /// </summary>
        public virtual bool AllowGlobalAppointments { get; set; }

        /// <summary>
        /// Type of entity related to scope
        /// </summary>
        public virtual EntityTypeIdentifier EntityType { get; set; }

        /// <summary>
        /// Id of the form that is used as parameter editor
        /// </summary>
        public virtual FormIdentifier EditForm { get; set; }

        public static string NormalizeName(string name) 
        {
            return name?.ToCamelCase() ?? "";
        }

        IReadOnlyCollection<string> IHasNormalizedFields.Normalize()
        {
            NormalizedName = NormalizeName(Name);
            return [nameof(NormalizedName)];
        }

        public virtual PermissionScopeParameterIdentifier GetIdentifier()
        {
            return new PermissionScopeParameterIdentifier(Module?.Name, Name);
        }
    }
}
