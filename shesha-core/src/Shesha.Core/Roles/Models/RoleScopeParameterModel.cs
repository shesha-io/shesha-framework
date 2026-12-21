using Shesha.Domain;
using System;

namespace Shesha.Roles.Models
{
    /// <summary>
    /// Scope parameter linked to role
    /// </summary>
    public class RoleScopeParameterModel
    {
        public Guid Id { get; set; }
        public string Name { get; set; }
        public string NormalizedName { get; set; }
        /// <summary>
        /// If true, this scope parameter supports `Is Global` appointments on role level
        /// </summary>
        public bool AllowGlobalAppointments { get; set; }
        public string? Description { get; set; }
        public FormIdentifier? EditFormId { get; set; }
        /// <summary>
        /// Type of entity related to scope
        /// </summary>
        public EntityTypeIdentifier EntityType { get; set; }
    }
}
