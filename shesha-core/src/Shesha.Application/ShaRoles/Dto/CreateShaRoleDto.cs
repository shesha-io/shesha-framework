using Shesha.Domain;
using Shesha.Dto;

namespace Shesha.ShaRoles.Dto
{
    public class CreateShaRoleDto : CreateConfigurationItemRequest
    {
        public RoleTypeIdentifier? RoleTypeId { get; set; }
    }
}
