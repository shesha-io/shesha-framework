using Abp.Domain.Entities;
using Shesha.Domain.Attributes;
using System;
using System.ComponentModel.DataAnnotations.Schema;

namespace Shesha.Domain
{
    [Table("vw_actual_role_appointment_param_values", Schema = "frwk")]
    [SnakeCaseNaming]
    public class ActualRoleAppointmentParamValue: Entity<Guid>
    {
        public virtual ShaRoleAppointedPerson Appointment { get; set; }
        public virtual ShaRoleIdentifier RoleId { get; set; }
        public virtual EntityTypeIdentifier EntityType { get; set; }
        public virtual Person Person { get; set; }
        public virtual bool IsGlobal { get; set; }
        public virtual Guid? Value { get; set; }
        public virtual string ParamName { get; set; }
        public virtual string ParamNormalizedName { get; set; }        
    }
}
