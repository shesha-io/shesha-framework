using Abp.Domain.Entities.Auditing;
using Shesha.Authorization.Roles;
using Shesha.Domain.Attributes;
using Shesha.Domain.Enums;
using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Diagnostics.CodeAnalysis;

namespace Shesha.Domain
{
    /// <summary>
    /// 
    /// </summary>
    [SnakeCaseNaming]
    [Discriminator(DiscriminatorColumn = "value_type")]
    [Table("role_appointment_param_values", Schema = "frwk")]
    [Entity(CrudActions = CrudActions.None, IsConfigurable = false)]
    public class RoleAppointmentParameterValue: FullAuditedEntity<Guid>
    {
        [ReadonlyProperty]
        [MaxLength(50)]
        public virtual string ValueType { get; set; } = string.Empty;
        [NotNull]
        public virtual PermissionScopeParameter Parameter { get; set; }
        [NotNull]
        public virtual ShaRoleAppointedPerson Appointment { get; set; }
    }

    [SnakeCaseNaming]
    [DiscriminatorValue(ValueTypeValue)]
    [Entity(CrudActions = CrudActions.None, IsConfigurable = false)]
    public class RoleAppointmentParameterStaticValue : RoleAppointmentParameterValue 
    {
        public const string ValueTypeValue = "value";

        public virtual Guid Value { get; set; }
    }

    [SnakeCaseNaming]
    [DiscriminatorValue(ValueTypeValue)]
    [Entity(CrudActions = CrudActions.None, IsConfigurable = false)]
    public class RoleAppointmentParameterGlobal : RoleAppointmentParameterValue
    {
        public const string ValueTypeValue = "global";
    }
}
