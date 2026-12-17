using Shesha.Domain;
using System;

namespace Shesha.RoleTypes.Dtos
{
    public class PermissionScopeParameterDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; }
        public string NormalizedName { get; set; }
        public string? Description { get; set; }
        public FormIdentifier? EditFormId { get; set; }
    }
}
