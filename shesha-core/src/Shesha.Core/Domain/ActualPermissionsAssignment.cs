using Abp.Domain.Entities;
using Shesha.Authorization.Roles;
using Shesha.Domain.Attributes;
using System;
using System.ComponentModel.DataAnnotations.Schema;

namespace Shesha.Domain
{
    [ImMutable]
    [SnakeCaseNaming]
    [Table("vw_actual_permission_assignments", Schema = "frwk")]
    [Entity(CrudActions = Enums.CrudActions.None, IsConfigurable = false)]
    public class ActualPermissionsAssignment : Entity<string>
    {
        public virtual ShaRoleAppointedPerson Appointment { get; set; }
        public virtual Person Person { get; set; }
        public virtual string Permission { get; set; }
        public virtual PermissionScopeParameter Param { get; set; }
        public virtual string? ParamValueType { get; set; }
        public virtual bool? ParamIsGlobal { get; set; }
        public virtual Guid? ParamValue { get; set; }
    }
}
