using Abp.Domain.Entities;
using Newtonsoft.Json;
using Shesha.Authorization;
using Shesha.Domain.Attributes;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace Shesha.Domain
{
    [ImMutable]
    [SnakeCaseNaming]
    [Table("vw_role_appointments_with_scope_params", Schema = "frwk")]
    [Entity(CrudActions = Enums.CrudActions.Read, CrudActionsAccess = Enums.CrudActionsAccess.RequiresPermissions, CrudActionsPermissions = [PermissionNames.Role_Manage, PermissionNames.Application_Configure], IsConfigurable = false)]
    public class RoleAppointmentWithParameters: Entity<Guid>
    {
        public virtual ShaRole Role { get; set; }
        public virtual Person Person { get; set; }
        [SaveAsJson]
        public virtual Dictionary<string, AppointmentParamsAggregated> Params { get; set; }
    }

    public class AppointmentParamsAggregated
    {
        [JsonProperty("is_global")]
        [JsonPropertyName("is_global")]
        public bool IsGlobal { get; set; }
        
        [JsonProperty("values")]
        [JsonPropertyName("values")]
        public List<string> Values { get; set; } = new();
    }
}