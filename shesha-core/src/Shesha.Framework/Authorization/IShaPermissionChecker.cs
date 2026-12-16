using Abp.Authorization;
using System;
using System.Threading.Tasks;

namespace Shesha.Authorization
{
    /// <summary>
    /// Shesha permission checker
    /// </summary>
    public interface IShaPermissionChecker : IPermissionChecker
    {
        /// <summary>
        /// Clears permissions cache for the specified user
        /// </summary>
        /// <param name="userId">Id of the user</param>
        /// <param name="tenantId">Tenant Id</param>
        /// <returns></returns>
        Task ClearPermissionsCacheForUserAsync(long userId, int? tenantId);

        /// <summary>
        /// Clears permissions cache
        /// </summary>
        Task ClearPermissionsCacheAsync();

        /// <summary>
        /// Checks if current user is granted for a permission.
        /// </summary>
        /// <param name="permissionName">Permission name</param>
        /// <param name="parameterName">Scope parameter name</param>
        /// <param name="value">Parameter value</param>
        /// <returns></returns>
        Task<bool> IsGrantedAsync(string permissionName, string parameterName, Guid value);

        /// <summary>
        /// Checks if user with specified <paramref name="userId"/> is granted for a permission.
        /// </summary>
        /// <param name="userId"></param>
        /// <param name="permissionName">Permission name</param>
        /// <param name="parameterName">Scope parameter name</param>
        /// <param name="value">Parameter value</param>
        /// <returns></returns>
        Task<bool> IsGrantedAsync(long userId, string permissionName, string parameterName, Guid value);
    }
}
