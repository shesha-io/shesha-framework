using Shesha.Authorization.Cache;
using Shesha.Domain;
using System.Threading.Tasks;

namespace Shesha.Authorization
{
    public static class PermissionCacheExtensions
    {
        public static async Task ClearPermissionsCacheAsync(this ICustomUserPermissionCacheHolder cacheHolder, Person? person) 
        {
            var user = person?.User;

            if (user != null)
                await cacheHolder.ClearPermissionsCacheForUserAsync(user.Id, user.TenantId);
        }
    }
}
