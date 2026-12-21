using Abp.Domain.Entities.Auditing;
using Shesha.Domain;
using Shesha.Domain.Attributes;
using Shesha.Domain.Enums;
using Shesha.Utilities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Shesha.Authorization.Roles
{
    /// <summary>
    /// Permission Scope Parameter
    /// </summary>
    [SnakeCaseNaming]
    [Table("permission_scope_params", Schema = "frwk")]
    [Entity(CrudActions = CrudActions.All, CrudActionsAccess = CrudActionsAccess.RequiresPermissions, CrudActionsPermissions = [PermissionNames.Application_Configure], IsConfigurable = false)]
    public class PermissionScopeParameter : FullAuditedEntity<Guid>, IHasNormalizedFields
    {
        /// <summary>
        /// Parameter name
        /// </summary>
        [StringLength(200)]
        public virtual string Name { get; set; }

        /// <summary>
        /// Normalized name. Is used for unique checks and bindings
        /// </summary>
        [StringLength(200)]
        public virtual string NormalizedName { get; set; }

        [StringLength(int.MaxValue)]
        public virtual string? Description { get; set; }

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

        public IReadOnlyCollection<string> Normalize()
        {
            NormalizedName = NormalizeName(Name);
            return [nameof(NormalizedName)];
        }

        public static string NormalizeName(string name) 
        {
            return name?.ToCamelCase() ?? "";
        }
    }
}
