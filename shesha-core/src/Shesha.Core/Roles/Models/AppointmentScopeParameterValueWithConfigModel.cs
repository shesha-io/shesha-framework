using Shesha.Domain;

namespace Shesha.Roles.Models
{
    public class AppointmentScopeParameterValueWithConfigModel : AppointmentScopeParameterValueModel
    {
        public string? Description { get; set; }
        public bool AllowGlobalAppointments { get; set; }
        /// <summary>
        /// Type of entity related to scope
        /// </summary>
        public EntityTypeIdentifier EntityType { get; set; }
        public FormIdentifier EditorFormId { get; set; }
    }
}
