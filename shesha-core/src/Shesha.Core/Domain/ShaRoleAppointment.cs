using Abp.Domain.Entities;
using Abp.Domain.Entities.Auditing;
using Shesha.Domain.Attributes;
using System;
using System.ComponentModel.DataAnnotations.Schema;

namespace Shesha.Domain
{
    [Entity(TypeShortAlias = "Shesha.Core.ShaRoleAppointment")]
    [Discriminator]
    [Table("role_appointments", Schema = "frwk")]
    [SnakeCaseNaming]
    public class ShaRoleAppointment : FullAuditedEntity<Guid>
    {
        public virtual ShaRole Role { get; set; }
    }
}
