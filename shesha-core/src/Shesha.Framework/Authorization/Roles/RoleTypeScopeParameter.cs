using Abp.Domain.Entities.Auditing;
using Shesha.Domain.Attributes;
using System;
using System.ComponentModel.DataAnnotations.Schema;

namespace Shesha.Authorization.Roles
{
    /// <summary>
    /// Role Type Scope Parameter
    /// </summary>
    [SnakeCaseNaming]
    [Table("role_type_scope_params", Schema = "frwk")]
    public class RoleTypeScopeParameter: FullAuditedEntity<Guid>
    {
        public virtual PermissionScopeParameter Parameter { get; set; }
        public virtual RoleTypeConfig RoleType { get; set; }
        public virtual bool IsRequired { get; set; }
    }
}
