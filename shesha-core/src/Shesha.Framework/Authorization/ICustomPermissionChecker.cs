using System;
using System.Threading.Tasks;

namespace Shesha.Authorization
{
    public interface ICustomPermissionChecker
    {
        Task<bool> IsGrantedAsync(long userId, string permissionName);
        Task<bool> IsGrantedAsync(long userId, string permissionName, string parameterName, Guid value);

        bool IsGranted(long userId, string permissionName);
    }
}
