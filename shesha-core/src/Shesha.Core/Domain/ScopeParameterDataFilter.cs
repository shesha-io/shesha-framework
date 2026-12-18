using Abp.Domain.Entities.Auditing;
using Shesha.Authorization.Roles;
using Shesha.Domain.Attributes;
using System;
using System.ComponentModel.DataAnnotations.Schema;

namespace Shesha.Domain
{
    [SnakeCaseNaming]
    [Table("scope_param_data_filters", Schema = "frwk")]    
    public class ScopeParameterDataFilter : FullAuditedEntity<Guid>
    {
        public virtual PermissionScopeParameter Parameter { get; set; }
        public virtual EntityTypeIdentifier EntityType { get; set; }
        public virtual string Expression { get; set; }
    }
}
