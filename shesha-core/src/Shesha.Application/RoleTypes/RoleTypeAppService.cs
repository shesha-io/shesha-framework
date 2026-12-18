using Shesha.Authorization;

namespace Shesha.RoleTypes
{
    [SheshaAuthorize(Domain.Enums.RefListPermissionedAccess.RequiresPermissions, PermissionNames.Application_Configure)]
    public class RoleTypeAppService : SheshaAppServiceBase
    {
    }
}
